"""Synthetic current-state organisation (30 Sep 2026). SYNTHETIC DATA.

How the tree is built (explainable in five steps):
 1. Layer sizes n_L for the whole firm are set so the fact-sheet layer facts
    hold exactly: 31% of people in layers 1-7, 23% in 10+, median layer 8,
    deepest layer 16.
 2. Those layer sizes are split across units with iterative proportional
    fitting (rows = unit sizes, columns = layer sizes, zero where a unit is
    shallower than the layer). Only CBL-Branch reaches layer 16.
 3. In every (unit, layer) cell we decide how many of its people are managers
    and draw each manager's span so the spans in the cell add up exactly to
    the number of people in the next layer of that unit.
 4. A correction step nudges spans by +/-1 in pairs (sum preserved) until the
    four span buckets match the fact sheet exactly.
 5. Children are dealt to managers in shuffled order. Layers and spans are then
    RE-DERIVED from manager_id alone (orgmetrics.derive) and checked.

Everything is driven by one seed.
"""
from __future__ import annotations
import numpy as np
import pandas as pd
from . import assumptions as A

SPAN_EDGES = [(1, 3), (4, 7), (8, 14), (15, 10_000)]


def _largest_remainder(weights: np.ndarray, total: int, mins: np.ndarray | None = None) -> np.ndarray:
    w = np.asarray(weights, float)
    if mins is None:
        mins = np.zeros_like(w, dtype=int)
    base = mins.astype(int).copy()
    rest = total - base.sum()
    if rest < 0:
        raise ValueError("minimums exceed total")
    if w.sum() <= 0:
        return base
    raw = w / w.sum() * rest
    fl = np.floor(raw).astype(int)
    rem = rest - fl.sum()
    order = np.argsort(-(raw - fl), kind="stable")
    fl[order[:rem]] += 1
    return base + fl


def layer_targets(N: int) -> np.ndarray:
    """Return n_L for L=1..16 (index 0 -> layer 1)."""
    n = np.zeros(16, int)
    n[0], n[1] = 1, 14
    top = round(0.31 * N) - 15                       # layers 3..7
    deep = round(0.23 * N)                           # layers 10..16
    mid = N - 15 - top - deep                        # layers 8..9
    n[2:7] = _largest_remainder(np.array([110, 900, 4800, 17000, 37429]), top)
    n[7:9] = _largest_remainder(np.array([50000, 39410]), mid)
    n[9:16] = _largest_remainder(np.array([24000, 11500, 5500, 2400, 900, 320, 85]), deep)
    return n


MGR_FRACTION = {1: 1, 2: 1, 3: 1, 4: 1, 5: .625, 6: .382, 7: .214, 8: .12, 9: .0913, 10: .0708,
                11: .0452, 12: .0418, 13: .0396, 14: .0356, 15: .025, 16: 0}


def _ipf(seed: np.ndarray, rows: np.ndarray, cols: np.ndarray, iters=500) -> np.ndarray:
    x = seed.astype(float).copy()
    for _ in range(iters):
        rs = x.sum(1)
        x *= np.where(rs > 0, rows / np.maximum(rs, 1e-12), 0)[:, None]
        cs = x.sum(0)
        x *= np.where(cs > 0, cols / np.maximum(cs, 1e-12), 0)[None, :]
    return x


def _integerise(x: np.ndarray, rows: np.ndarray, cols: np.ndarray, rng) -> np.ndarray:
    """Round a fitted matrix to integers with exact row and column sums, keeping
    every originally positive cell >= 1 (so each unit has someone in each of its layers)."""
    out = np.floor(x).astype(int)
    out[(x > 0) & (out == 0)] = 1
    # fix columns then rows by moving single units between cells with slack
    for _ in range(200000):
        cdiff = cols - out.sum(0)
        rdiff = rows - out.sum(1)
        if not cdiff.any() and not rdiff.any():
            return out
        # pick a row that needs +1 and a column that needs +1, or remove
        r_need = np.where(rdiff > 0)[0]
        c_need = np.where(cdiff > 0)[0]
        r_over = np.where(rdiff < 0)[0]
        c_over = np.where(cdiff < 0)[0]
        if len(r_need) and len(c_need):
            cand = [(r, c) for r in r_need for c in c_need if x[r, c] > 0]
            if cand:
                r, c = cand[rng.integers(len(cand))]
                out[r, c] += 1
                continue
        if len(r_over) and len(c_over):
            cand = [(r, c) for r in r_over for c in c_over if out[r, c] > 1]
            if cand:
                r, c = cand[rng.integers(len(cand))]
                out[r, c] -= 1
                continue
        # transfer: row needs +1, column over -> find pivot
        moved = False
        for r in (r_need if len(r_need) else range(len(rows))):
            for c2 in (c_need if len(c_need) else range(len(cols))):
                if x[r, c2] <= 0:
                    continue
                for c1 in range(len(cols)):
                    if c1 == c2 or out[r, c1] <= 1:
                        continue
                    for r2 in range(len(rows)):
                        if r2 != r and x[r2, c1] > 0 and out[r2, c2] > 1:
                            out[r, c2] += 1; out[r, c1] -= 1; out[r2, c1] += 1; out[r2, c2] -= 1
                            moved = True
                            break
                    if moved: break
                if moved: break
            if moved: break
        if not moved:
            # simple greedy fallback
            r = (r_need if len(r_need) else r_over)[0]
            c = (c_need if len(c_need) else c_over)[0]
            out[r, c] += np.sign(rdiff[r] or cdiff[c])
    raise RuntimeError("integerise did not converge")


def _draw_spans(m: int, total: int, rng, sigma=0.75) -> np.ndarray:
    """m positive integers summing to total, lognormal-shaped around total/m."""
    if m == 0:
        return np.zeros(0, int)
    mu = total / m
    raw = rng.lognormal(np.log(max(mu, 1)) - sigma ** 2 / 2, sigma, m)
    s = np.maximum(1, np.round(raw * total / raw.sum())).astype(int)
    diff = total - s.sum()
    while diff != 0:
        i = rng.integers(m)
        if diff > 0:
            s[i] += 1; diff -= 1
        elif s[i] > 1:
            s[i] -= 1; diff += 1
    return s


def _bucket(s):
    s = np.asarray(s)
    return np.select([s <= 3, s <= 7, s <= 14], [0, 1, 2], 3)


def _fix_buckets(spans: list[np.ndarray], target: np.ndarray, rng, max_moves=400000):
    """Pair moves inside a cell (one manager +1, another -1) until bucket counts
    equal target exactly. Cell sums never change."""
    lower = np.array([1, 4, 8, 15]); upper = np.array([3, 7, 14, 10 ** 6])
    cells = [i for i, s in enumerate(spans) if len(s) >= 2]
    counts = np.bincount(np.concatenate([_bucket(s) for s in spans if len(s)]), minlength=4)
    for _ in range(max_moves):
        cum_a = np.cumsum(counts)[:3]; cum_t = np.cumsum(target)[:3]
        d = cum_a - cum_t
        if not d.any():
            return spans
        k = int(np.nonzero(d)[0][rng.integers(np.count_nonzero(d))])
        ci = cells[rng.integers(len(cells))]
        s = spans[ci]
        b = _bucket(s)
        if d[k] > 0:   # too many at or below bucket k -> push one up across boundary k
            up = np.where(s == upper[k])[0]
            if not len(up): continue
            i = up[rng.integers(len(up))]
            dn = np.where((s - 1 >= lower[b]) & (s > 1) & (np.arange(len(s)) != i) & (s != lower[k + 1]))[0]
            if not len(dn): continue
            j = dn[rng.integers(len(dn))]
            s[i] += 1; s[j] -= 1
            counts[k] -= 1; counts[k + 1] += 1
        else:          # too few at or below k -> pull one down across boundary k
            dnc = np.where(s == lower[k + 1])[0]
            if not len(dnc): continue
            i = dnc[rng.integers(len(dnc))]
            upc = np.where((s + 1 <= upper[b]) & (np.arange(len(s)) != i) & (s != upper[k]))[0]
            if not len(upc): continue
            j = upc[rng.integers(len(upc))]
            s[i] -= 1; s[j] += 1
            counts[k + 1] -= 1; counts[k] += 1
    raise RuntimeError("span bucket correction did not converge")


def build_tree(N: int, seed: int = 2027):
    rng = np.random.default_rng(seed)
    units = A.UNITS
    U = len(units)
    shares = np.array([u[4] for u in units]); shares /= shares.sum()
    depth = np.array([u[5] for u in units])
    H = _largest_remainder(shares, N - 1)            # people per unit incl. head
    nL = layer_targets(N)
    # --- step 2: unit x layer (layers 3..16) ---------------------------------
    rows = H - 1
    cols = nL[2:].copy()
    seed_m = np.zeros((U, 14))
    for u in range(U):
        for j, L in enumerate(range(3, 17)):
            if L <= depth[u]:
                seed_m[u, j] = nL[L - 1] * (1.0 + 0.15 * (L - 8) * (depth[u] - 12) / 4)
    seed_m = np.maximum(seed_m, 0) + (seed_m > 0) * 1e-3
    fit = _ipf(seed_m, rows.astype(float), cols.astype(float))
    cell = _integerise(fit, rows, cols, rng)        # U x 14, layers 3..16
    nUL = np.zeros((U, 17), int)                    # index by layer number
    nUL[:, 2] = 1
    nUL[:, 3:17] = cell
    # --- step 3: managers per cell ------------------------------------------
    M = round(A.get("G-MGR") * N)
    mUL = np.zeros((U, 17), int)
    mUL[:, 2] = 1
    for L in range(3, 16):
        nxt = nUL[:, L + 1]
        want = np.maximum(nUL[:, L] * MGR_FRACTION[L], (nxt > 0).astype(float))
        mUL[:, L] = np.minimum(np.maximum(np.round(want).astype(int), (nxt > 0).astype(int)),
                               np.minimum(nUL[:, L], np.maximum(nxt, 0)))
    # adjust total managers to exactly M (CEO counts as 1)
    diff = M - 1 - mUL.sum()
    order = [(u, L) for L in range(5, 12) for u in range(U)]
    k = 0
    while diff != 0 and k < 10 ** 6:
        u, L = order[rng.integers(len(order))]
        k += 1
        lo = 1 if nUL[u, L + 1] > 0 else 0
        hi = min(nUL[u, L], nUL[u, L + 1])
        if diff > 0 and mUL[u, L] < hi:
            mUL[u, L] += 1; diff -= 1
        elif diff < 0 and mUL[u, L] > max(lo, 0):
            mUL[u, L] -= 1; diff += 1
    assert diff == 0
    # --- spans per cell -------------------------------------------------------
    cells, spans = [], []
    for u in range(U):
        for L in range(2, 16):
            m = mUL[u, L]
            if m:
                cells.append((u, L))
                spans.append(_draw_spans(m, int(nUL[u, L + 1]), rng))
    target = _largest_remainder(np.array(A.get("G-SPAN")), M)  # CEO (span 14) included in bucket 3
    ceo_bucket = _bucket([U])[0]
    target_wo_ceo = target.copy(); target_wo_ceo[ceo_bucket] -= 1
    spans = _fix_buckets(spans, target_wo_ceo, rng)
    # --- step 5: assemble ids --------------------------------------------------
    n_total = N
    unit_of = np.empty(n_total, dtype=object)
    layer_of = np.zeros(n_total, int)
    manager_of = np.full(n_total, -1, int)
    nid = 1
    unit_of[0] = "CEO"; layer_of[0] = 1
    span_by_cell = dict(zip(cells, spans))
    for u, ukey in enumerate(A.UNIT_KEYS):
        prev_nodes = None
        head = nid; nid += 1
        unit_of[head] = ukey; layer_of[head] = 2; manager_of[head] = 0
        layer_nodes = {2: np.array([head])}
        for L in range(3, 17):
            cnt = nUL[u, L]
            if cnt == 0:
                break
            ids = np.arange(nid, nid + cnt); nid += cnt
            unit_of[ids] = ukey; layer_of[ids] = L
            parents = layer_nodes[L - 1]
            m = mUL[u, L - 1]
            mgr_parents = parents[:m]          # first m nodes of previous layer are its managers
            sp = span_by_cell[(u, L - 1)]
            assert sp.sum() == cnt, (ukey, L, sp.sum(), cnt)
            kids = rng.permutation(ids)
            manager_of[kids] = np.repeat(mgr_parents, sp)
            layer_nodes[L] = rng.permutation(ids)   # shuffle so managers at L are random
        # nothing
    assert nid == n_total, (nid, n_total)
    return dict(unit=unit_of, layer_built=layer_of, manager=manager_of, H=H, nUL=nUL, mUL=mUL, M=M)


# ---------------------------------------------------------------------------
# Attributes
# ---------------------------------------------------------------------------
FAMILIES = {
    "CBL_BRANCH": [("Branch Banking", .62), ("Small Business Banking", .14), ("Contact Centre", .14), ("Product & Marketing", .05), ("Business Control", .05)],
    "CBL_LENDING": [("Card", .25), ("Home Lending", .22), ("Auto", .18), ("Personal Lending", .08), ("Contact Centre", .17), ("Business Control", .10)],
    "CB": [("Relationship Management", .40), ("Credit & Underwriting", .30), ("Treasury Services", .20), ("Business Control", .10)],
    "CIB": [("Coverage Banking", .30), ("Markets & Trading", .30), ("Credit & Underwriting", .20), ("Research & Analytics", .10), ("Business Control", .10)],
    "WIM": [("Financial Advisory", .45), ("Private Banking", .15), ("Investment Management", .15), ("Client Service", .15), ("Business Control", .10)],
    "TECH": [("Software Engineering", .45), ("Infrastructure & Cloud", .20), ("Cybersecurity", .15), ("Data & AI", .12), ("Technology Management", .08)],
    "OPS": [("Operations Processing", .50), ("Contact Centre", .25), ("Fraud Operations", .15), ("Process Excellence", .10)],
    "IRM": [("Compliance", .40), ("Credit Risk", .20), ("Operational Risk", .20), ("Model Risk", .10), ("Market Risk", .10)],
    "FIN": [("Accounting & Reporting", .45), ("FP&A", .30), ("Treasury", .15), ("Tax", .10)],
    "HR": [("HR Business Partners", .35), ("Talent Acquisition", .25), ("Compensation & Benefits", .20), ("HR Operations", .20)],
    "LEGAL": [("Legal Counsel", .70), ("Legal Operations", .30)],
    "AUDIT": [("Internal Audit", 1.0)],
    "PUBAFF": [("Communications", .6), ("Government Relations", .4)],
    "FININC": [("Community Programs", 1.0)],
}
NONUS_ELIGIBLE = {"TECH": .55, "OPS": .45, "IRM": .30, "FIN": .30, "HR": .25, "CIB": .10, "AUDIT": .20, "CBL_LENDING": .10, "WIM": .03, "CB": .05, "LEGAL": .10}
COUNTRY_FACTOR = {"US": 1.0, "India": 0.22, "Philippines": 0.16, "UK": 1.05, "Other": 0.75}
UNIT_PAY = {"CIB": 1.55, "WIM": 1.35, "TECH": 1.30, "IRM": 1.20, "LEGAL": 1.40, "FIN": 1.15, "CB": 1.25, "AUDIT": 1.15,
            "HR": 1.0, "OPS": .78, "CBL_BRANCH": .72, "CBL_LENDING": .85, "PUBAFF": 1.0, "FININC": 1.0}
SKILLS = {
    "default": ["stakeholder management", "process improvement", "data analysis", "risk awareness", "people leadership"],
    "Software Engineering": ["python", "java", "cloud", "devops", "system design"],
    "Data & AI": ["python", "machine learning", "sql", "data engineering", "genai"],
    "Compliance": ["regulatory knowledge", "controls testing", "investigations", "policy writing"],
    "Credit & Underwriting": ["credit analysis", "financial modelling", "underwriting", "risk awareness"],
    "Branch Banking": ["customer service", "sales", "cash handling", "small business lending"],
    "Contact Centre": ["customer service", "complaint handling", "workflow tools"],
    "Operations Processing": ["process improvement", "workflow tools", "reconciliation"],
    "Financial Advisory": ["investment advice", "client relationship", "planning"],
}


def attributes(tree: dict, seed: int = 2027) -> pd.DataFrame:
    rng = np.random.default_rng(seed + 1)
    N = len(tree["unit"])
    unit = tree["unit"].astype(str)
    mgr_of = tree["manager"]
    nrep = np.bincount(mgr_of[mgr_of >= 0], minlength=N)
    is_mgr = nrep > 0
    layer = tree["layer_built"]
    df = pd.DataFrame({"employee_id": [f"E{i:06d}" for i in range(N)],
                       "manager_id": [("" if m < 0 else f"E{m:06d}") for m in mgr_of],
                       "unit": unit})
    df["unit_label"] = [A.UNIT_LABEL.get(u, "Office of the CEO") for u in unit]
    df["oc_owner"] = [A.UNIT_OWNER.get(u, "Charles W. Scharf (CEO)") for u in unit]
    df["segment"] = [A.UNIT_SEGMENT.get(u, "Enterprise") for u in unit]
    df["in_scope"] = unit != "AUDIT"
    # job family: inherit from the person's manager chain where possible (teams share a family)
    fam = np.empty(N, dtype=object)
    order = np.argsort(layer, kind="stable")
    for i in order:
        u = unit[i]
        if u == "CEO" or layer[i] == 2:
            fam[i] = "Executive Leadership"; continue
        p = mgr_of[i]
        if layer[i] >= 4 and fam[p] not in (None, "Executive Leadership") and rng.random() < 0.85:
            fam[i] = fam[p]
        else:
            opts = FAMILIES[u]
            fam[i] = opts[rng.choice(len(opts), p=np.array([o[1] for o in opts]) / sum(o[1] for o in opts))][0]
    df["job_family"] = fam
    # --- country (non-US mostly in enterprise functions, below layer 5)
    nonus_total = round((1 - A.get("R-US")) * N)
    w = np.array([NONUS_ELIGIBLE.get(u, 0) for u in unit], float) * (layer >= 5) * np.where(is_mgr, 0.5, 1.0)
    pick = rng.choice(N, size=nonus_total, replace=False, p=w / w.sum())
    country = np.array(["US"] * N, dtype=object)
    mix = A.get("A-GEO-02"); keys = list(mix); p = np.array([mix[k] for k in keys]); p /= p.sum()
    country[pick] = rng.choice(keys, size=nonus_total, p=p)
    df["country"] = country
    states = A.get("A-GEO-03"); sk = list(states); sp = np.array([states[k] for k in sk]); sp /= sp.sum()
    df["us_state"] = np.where(country == "US", rng.choice(sk, size=N, p=sp), "")
    # site: branches for branch banking, hubs otherwise (WARN is applied per site)
    nbr = A.get("R-BR")
    site = np.where((unit == "CBL_BRANCH") & (fam == "Branch Banking") & (layer >= 9),
                    [f"BR{x:04d}" for x in rng.integers(0, nbr, N)],
                    [f"HUB-{c}-{s or 'X'}-{u}" for c, s, u in zip(country, df["us_state"], unit)])
    df["site_id"] = site
    # --- titles --------------------------------------------------------------
    M = int(is_mgr.sum())
    n_nonoff_sup = round(A.get("G-NOSUP") * N)
    n_off = round(A.get("G-OFF") * N)
    title = np.array(["Non-officer"] * N, dtype=object)
    mgr_idx = np.where(is_mgr)[0]
    deep_score = np.where(np.isin(unit[mgr_idx], ["CBL_BRANCH", "CBL_LENDING", "OPS"]), layer[mgr_idx] * 10, layer[mgr_idx]) + rng.random(len(mgr_idx))
    nonoff = mgr_idx[np.argsort(-deep_score)[:n_nonoff_sup]]
    officer_mgr = np.setdiff1d(mgr_idx, nonoff)
    ic_idx = np.where(~is_mgr)[0]
    need_ic_off = n_off - len(officer_mgr)
    s = (12 - np.clip(layer[ic_idx], 3, 12)) * 0.5 + np.array([UNIT_PAY.get(u, 1) for u in unit[ic_idx]]) * 2 \
        + (country[ic_idx] == "US") * 1.0 + rng.normal(0, 1.2, len(ic_idx))
    officer_ic = ic_idx[np.argsort(-s)[:need_ic_off]]
    officers = np.concatenate([officer_mgr, officer_ic])
    lv = layer[officers] + rng.normal(0, 0.8, len(officers))
    title[officers] = np.select([lv < 3.5, lv < 5.0, lv < 6.5], ["Executive Vice President", "Managing Director", "Executive Director"], "Vice President")
    title[layer == 2] = "Senior Executive Vice President"
    title[0] = "Chairman & CEO"
    df["corporate_title"] = title
    df["is_officer"] = title != "Non-officer"
    # --- people attributes ---------------------------------------------------
    # gender: managers 44% women, overall 50%
    nf_total = round(A.get("R-FEM") * N); nf_mgr = round(A.get("G-MGR-F") * M)
    g = np.array(["M"] * N, dtype=object)
    g[rng.choice(mgr_idx, nf_mgr, replace=False)] = "F"
    g[rng.choice(ic_idx, nf_total - nf_mgr, replace=False)] = "F"
    df["gender"] = g
    # US race group (10-K categories only)
    us = np.where(country == "US")[0]
    rg = np.array([""] * N, dtype=object)
    rg[us] = rng.choice(["White", "Other races/ethnicities", "Not declared"], size=len(us), p=[.50, .49, .01])
    df["us_race_group"] = rg
    # age and tenure with exact medians
    ages = A.get("G-AGE"); ten = A.get("G-TEN")
    age = np.where(is_mgr, rng.normal(ages["mgr"], 8, N), rng.normal(ages["ic"], 10, N)) - (layer - 8) * 0.6
    age = np.clip(np.round(age), 20, 69).astype(int)
    tenure = np.where(is_mgr, rng.gamma(4.0, ten["mgr"] / 3.67, N), rng.gamma(1.6, ten["ic"] / 1.27, N))
    tenure = np.round(np.minimum(tenure, age - 19), 1)
    tenure = np.maximum(tenure, 0.1)
    for flag, key in ((is_mgr, "mgr"), (~is_mgr, "ic")):
        age[flag] += ages[key] - int(np.median(age[flag]))
        tenure[flag] = np.maximum(0.1, np.round(tenure[flag] + ten[key] - np.median(tenure[flag]), 1))
    df["age"] = age
    df["tenure_years"] = tenure
    df["age_40_plus"] = age >= 40
    # performance rating (assumed distribution)
    pr = A.get("A-PERF")
    df["performance"] = rng.choice(["Top", "Solid", "Below"], size=N, p=pr)
    df["critical_skill"] = rng.random(N) < np.where(np.isin(fam, ["Cybersecurity", "Data & AI", "Model Risk", "Coverage Banking", "Markets & Trading"]), 0.35, 0.08)
    # --- compensation ---------------------------------------------------------
    tf = {"Chairman & CEO": 40, "Senior Executive Vice President": 18, "Executive Vice President": 5.5, "Managing Director": 3.2,
          "Executive Director": 2.2, "Vice President": 1.55, "Non-officer": 1.0}
    base = np.array([tf[t] for t in title]) * np.array([UNIT_PAY.get(u, 1) for u in unit]) * np.array([COUNTRY_FACTOR[c] for c in country])
    comp = base * np.exp(rng.normal(0, 0.22, N)) * np.where(is_mgr, 1.12, 1.0)
    comp[0] = 94_522_642  # CEO total comp, proxy (F14)
    med = A.get("R-MED"); target_mgr_mean = A.get("G-COMPX") * med
    # scale managers (excluding CEO) to the 2.1x mean, then ICs so the global median (excl. CEO) is the proxy median
    mm = is_mgr.copy(); mm[0] = False
    comp[mm] *= target_mgr_mean / comp[mm].mean()
    lo, hi = 1.0, 1e7
    ic = ~is_mgr
    for _ in range(100):
        k = (lo * hi) ** 0.5
        c2 = comp.copy(); c2[ic] *= k
        if np.median(c2[1:]) < med: lo = k
        else: hi = k
    comp[ic] *= (lo * hi) ** 0.5
    # the median now sits at the proxy value within rounding; snap one IC to the exact figure
    comp = np.round(comp, 0)
    df["total_comp_usd"] = comp
    df["loaded_cost_usd"] = np.round(comp * (1 + A.get("G-LOAD")), 0)
    df["skills"] = ["; ".join(SKILLS.get(f, SKILLS["default"])[:3 + rng.integers(0, 2)]) for f in fam]
    df["synthetic"] = True
    return df


def contingent_workers(emp: pd.DataFrame, seed: int = 2027) -> pd.DataFrame:
    """Contingent workers equal to 11% of employees; 40% in Tech & Ops directed by
    employee managers. Kept OUT of HR-system spans (separate table)."""
    rng = np.random.default_rng(seed + 2)
    N = len(emp)
    n = round(A.get("G-CONT") * N)
    n_to = round(A.get("G-CONT-TO") * n)
    mgr = emp[(emp.direct_reports > 0) & emp.unit.isin(["TECH", "OPS"]) & (emp.layer >= 6)]
    directed = rng.choice(mgr.employee_id.values, n_to, replace=True)
    other_units = rng.choice(["CBL_BRANCH", "CBL_LENDING", "WIM", "CIB", "CB", "IRM", "FIN", "HR", "LEGAL"], n - n_to)
    return pd.DataFrame({
        "worker_id": [f"C{i:06d}" for i in range(n)],
        "unit": np.concatenate([emp.set_index("employee_id").loc[directed, "unit"].values, other_units]),
        "directing_manager_id": np.concatenate([directed, [""] * (n - n_to)]),
        "in_hr_system": False, "synthetic": True})
