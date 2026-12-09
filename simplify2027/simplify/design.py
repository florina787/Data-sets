"""Future-state design: who keeps a manager role, where displaced managers go,
and the rebuilt reporting lines. SYNTHETIC DATA in, SYNTHETIC DATA out.

1. select_keepers   rank manager POSITIONS inside each unit (structural score:
                    small-span roles go first) and then the incumbent (rating,
                    critical skill). Protected characteristics are never inputs.
2. openings         roles that open during the programme window from
                    voluntary attrition (fact sheet rates) and are backfilled.
3. redeploy         min-cost transport between displaced-manager cohorts and
                    openings (unit x job family x country), capped at the
                    redeployment rate. Solved as an LP (HiGHS).
4. build_unit       a new tree per unit: kept managers in levels 2..max_layer-1,
                    ICs dealt to managers (original team first) so every
                    manager gets about the same span and >= min_span.
"""
from __future__ import annotations
import numpy as np
import pandas as pd
from scipy.optimize import linprog

RATING = {"Top": 1.0, "Solid": 0.5, "Below": 0.0}
WINDOW_MONTHS = 15  # 1 Oct 2026 .. 31 Dec 2027


def select_keepers(df: pd.DataFrame, plan: pd.DataFrame, rng) -> pd.Series:
    """Return boolean Series (index = row) True for managers kept in a manager role."""
    keep = pd.Series(False, index=df.index)
    keep[df.layer <= 2] = True
    for u, row in plan.iterrows():
        m = df[(df.unit == u) & df.is_manager & (df.layer > 2)]
        n_keep = int(row.M) - 1
        span_pct = m.direct_reports.rank(pct=True)
        person = 0.6 * m.performance.map(RATING) + 0.25 * m.critical_skill + 0.15 * (1 - (m.layer - 3) / 14)
        score = 0.5 * span_pct + 0.5 * person + rng.random(len(m)) * 1e-6
        keep[score.sort_values(ascending=False).index[:max(n_keep, 0)]] = True
    # out-of-scope unit keeps everyone
    keep[(df.unit == "AUDIT") & df.is_manager] = True
    return keep


def openings(df: pd.DataFrame, keep: pd.Series, p: dict, ai_nonbackfill: pd.Series | None = None) -> pd.DataFrame:
    """Expected openings in the window, by unit, family, country and kind."""
    f = 1 - (1 - p["att_ic"]) ** (WINDOW_MONTHS / 12)
    fm = 1 - (1 - p["att_mgr"]) ** (WINDOW_MONTHS / 12)
    ic = df[~df.is_manager & (df.unit != "CEO")]
    g = ic.groupby(["unit", "job_family", "country"]).agg(n=("employee_id", "size"), cost=("loaded_cost_usd", "mean")).reset_index()
    g["openings"] = g.n * f * p["backfill_share"]
    if ai_nonbackfill is not None:
        g["openings"] = (g.openings - g.set_index(["unit", "job_family"]).index.map(lambda k: ai_nonbackfill.get(k, 0.0)) * g.openings).clip(lower=0)
    g["kind"] = "IC backfill"
    km = df[keep & df.is_manager & (df.layer > 2)]
    gm = km.groupby(["unit", "job_family", "country"]).agg(n=("employee_id", "size"), cost=("loaded_cost_usd", "mean")).reset_index()
    gm["openings"] = gm.n * fm
    gm["kind"] = "Manager vacancy"
    o = pd.concat([g, gm], ignore_index=True)
    o["openings"] = np.floor(o.openings).astype(int)
    return o[o.openings > 0].reset_index(drop=True)


def redeploy(displaced: pd.DataFrame, opens: pd.DataFrame, rate: float) -> tuple[pd.DataFrame, dict]:
    """Cohort-level min-cost matching. Returns (flows, info).
    cost(match) = 0 same unit & family; +1 other unit; +2 other family; manager
    vacancies preferred (-0.5). Countries must match (no relocation assumed)."""
    sup = displaced.groupby(["unit", "job_family", "country"]).size().rename("n").reset_index()
    dem = opens.copy()
    pairs = []
    for i, s in sup.iterrows():
        cand = dem[dem.country == s.country]
        for j, d in cand.iterrows():
            cost = (d.unit != s.unit) * 1.0 + (d.job_family != s.job_family) * 2.0 - (d.kind == "Manager vacancy") * 0.5
            if d.unit != s.unit and d.job_family != s.job_family:
                continue  # neither unit nor family match: not eligible
            pairs.append((i, j, cost))
    cap = int(np.floor(rate * len(displaced)))
    info = dict(displaced=len(displaced), cap_by_rate=cap, openings=int(dem.openings.sum()))
    if not pairs or cap == 0:
        info.update(matched=0, max_feasible=0)
        return pd.DataFrame(columns=["unit", "job_family", "country", "to_unit", "to_family", "kind", "n"]), info
    P = len(pairs)
    c = np.array([10 - pc for _, _, pc in pairs])  # maximise value -> minimise -value
    A, b = [], []
    for i in sup.index:
        row = np.zeros(P); row[[k for k, (a, _, _) in enumerate(pairs) if a == i]] = 1
        A.append(row); b.append(sup.loc[i, "n"])
    for j in dem.index:
        idx = [k for k, (_, bb, _) in enumerate(pairs) if bb == j]
        if idx:
            row = np.zeros(P); row[idx] = 1; A.append(row); b.append(dem.loc[j, "openings"])
    A_ub = np.array(A); b_ub = np.array(b, float)
    r0 = linprog(-c, A_ub=A_ub, b_ub=b_ub, bounds=(0, None), method="highs")
    info["max_feasible"] = int(round(-(-r0.fun) / 10)) if r0.success else 0
    info["max_feasible"] = int(np.floor(r0.x.sum())) if r0.success else 0
    A2 = np.vstack([A_ub, np.ones(P)]); b2 = np.append(b_ub, cap)
    r = linprog(-c, A_ub=A2, b_ub=b2, bounds=(0, None), method="highs")
    x = np.floor(r.x + 1e-6).astype(int) if r.success else np.zeros(P, int)
    rows = []
    for k, (i, j, pc) in enumerate(pairs):
        if x[k] > 0:
            s = sup.loc[i]; d = dem.loc[j]
            rows.append(dict(unit=s.unit, job_family=s.job_family, country=s.country, to_unit=d.unit,
                             to_family=d.job_family, kind=d.kind, n=int(x[k]), opening_cost=float(d.cost)))
    flows = pd.DataFrame(rows)
    info["matched"] = int(flows.n.sum()) if len(flows) else 0
    return flows, info


def assign_redeployed(displaced: pd.DataFrame, flows: pd.DataFrame) -> pd.DataFrame:
    """Pick individuals for each flow (highest-rated first, deterministic)."""
    d = displaced.copy()
    d["score"] = d.performance.map(RATING) + d.critical_skill * 0.5 - d.employee_id.str[1:].astype(int) * 1e-9
    d["to_unit"] = ""; d["to_family"] = ""; d["to_kind"] = ""; d["opening_cost"] = np.nan
    for _, f in flows.iterrows():
        pool = d[(d.unit == f.unit) & (d.job_family == f.job_family) & (d.country == f.country) & (d.to_unit == "")]
        pick = pool.sort_values("score", ascending=False).index[:int(f.n)]
        d.loc[pick, ["to_unit", "to_family", "to_kind", "opening_cost"]] = [f.to_unit, f.to_family, f.kind, f.opening_cost]
    return d


def build_unit(unit_df: pd.DataFrame, head_id: str, kept_ids: list[str], ics: pd.DataFrame,
               max_layer: int, min_span: int) -> dict[str, str]:
    """Return {employee_id: new_manager_id} for everyone in the unit except the head."""
    K = len(kept_ids)
    I = len(ics)
    levels = max(max_layer - 2, 1)              # manager levels 2..max_layer-1
    b = 1
    while sum(b ** k for k in range(levels)) < K:
        b += 1
    # if the optimiser left very few managers, keep the hierarchy shallow but wide
    order = [head_id] + [k for k in kept_ids if k != head_id]
    parent_of: dict[str, str] = {}
    mgr_children = {m: 0 for m in order}
    frontier = [head_id]; nxt = []; pos = 1
    while pos < len(order):
        for p_ in frontier:
            for _ in range(b):
                if pos >= len(order):
                    break
                parent_of[order[pos]] = p_; mgr_children[p_] += 1; nxt.append(order[pos]); pos += 1
        frontier, nxt = nxt, []
        if not frontier:
            break
    # IC quotas: equalise total span
    total_reports = (K - 1) + I
    t = total_reports / max(K, 1)
    quota = {m: max(0, int(round(t)) - mgr_children[m]) for m in order}
    # leaf managers must reach min_span where possible
    for m in order:
        if mgr_children[m] == 0:
            quota[m] = max(quota[m], min_span)
    floor = {m: max(0, min_span - mgr_children[m]) for m in order}   # nobody below min_span
    for m in order:
        quota[m] = max(quota[m], floor[m])
    diff = I - sum(quota.values())
    ms = sorted(order, key=lambda m: (mgr_children[m], m))
    k = 0
    while diff != 0 and ms and k < 50 * len(ms):
        m = ms[k % len(ms)]
        if diff > 0:
            quota[m] += 1; diff -= 1
        elif quota[m] > floor[m]:
            quota[m] -= 1; diff += 1
        k += 1
    # if ICs are too few to give everyone min_span, the shortfall stays visible in compliance
    # deal ICs: original manager first, then same family
    remaining = dict(quota)
    ic_ids = ics.employee_id.tolist(); ic_orig = ics.orig_manager.tolist()
    newmgr = {}
    left = []
    for e, om in zip(ic_ids, ic_orig):
        if om in remaining and remaining[om] > 0:
            newmgr[e] = om; remaining[om] -= 1
        else:
            left.append(e)
    fam = dict(zip(ics.employee_id, ics.job_family))
    left.sort(key=lambda e: fam[e])
    slots = [m for m in order for _ in range(remaining[m])]
    for e, m in zip(left, slots):
        newmgr[e] = m
    if len(left) > len(slots):           # safety: overflow to the widest-capacity managers
        for e in left[len(slots):]:
            newmgr[e] = order[-1]
    out = dict(parent_of)
    out.update(newmgr)
    return out
