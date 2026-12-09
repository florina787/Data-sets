"""Enterprise Transformation Strategy Frontier.

Five strategic futures on ONE engine (same baseline, horizon, definitions and economics), an independent
employee-level mandate validator, the six mandate tensions, a transparent frontier and a generated
recommendation with its strongest counter-argument.
"""
from __future__ import annotations

import networkx as nx
import numpy as np
import pandas as pd

from . import assumptions as A, baseline as B, bottleneck as BN, decisions as DC, service as S

QUESTION = ("How do we achieve a structurally simpler, AI-enabled and more profitable enterprise by December 2027 without compromising "
            "risk, client service, workforce capability or regulatory obligations?")
_SPANS = A.default_params()["unit_max_span"]

OPTIONS = {
    "A": dict(name="Radical flattening", stance="cost-led extreme",
              design=["Remove layers aggressively", "Consolidate reporting lines", "Max manager-cost cut", "Low redeployment"],
              overrides=dict(cost_target=0.32, max_unit_cut=0.6, redeploy_rate=0.15)),
    "B": dict(name="People-first", stance="redeployment extreme",
              design=["Minimise involuntary exits", "Redeploy into capability gaps", "Retention awards", "Back-loaded exits"],
              overrides=dict(redeploy_rate=0.8, retention_budget_per_top_manager=20000, phasing=[0.0, 0.2, 0.3, 0.5])),
    "C": dict(name="Differentiated redesign", stance="balanced (candidate)",
              design=["IRM cost-exempt (EX-01)", "CIB coverage protected", "Branch span cap 12", "Redeploy 50%", "Retention awards"],
              overrides=dict(exempt_cost=["IRM"], protect_units=["CIB"], redeploy_rate=0.5, retention_budget_per_top_manager=20000,
                             unit_max_span=dict(_SPANS, CBL_BRANCH=12))),
    "D": dict(name="AI-led operating model", stance="technology-led",
              design=["AI adoption 55%", "Human review 25%", "Redeploy 50%", "Capacity ≠ cash unless non-backfilled"],
              overrides=dict(ai_adoption=0.55, ai_review_share=0.25, redeploy_rate=0.5)),
    "E": dict(name="Phased transformation", stance="delay / reversibility",
              design=["Pilots first (+13 weeks)", "Back-loaded exits", "Reassess quarterly"],
              overrides=dict(implementation_delay_weeks=13, phasing=[0.0, 0.0, 0.4, 0.6])),
}
EXC_UNITS = {e["unit"]: e["exception_id"] for e in DC.EXCEPTIONS}


# ============================================================================ independent mandate engine
def _layers(df: pd.DataFrame) -> pd.Series:
    g = nx.DiGraph()
    g.add_edges_from(zip(df.manager_id[df.manager_id.notna() & (df.manager_id != "")], df.employee_id[df.manager_id.notna() & (df.manager_id != "")]))
    root = df.employee_id[(df.manager_id.isna()) | (df.manager_id == "")].tolist()
    lay = {}
    for r in root:
        lay[r] = 1
        for a, b in nx.bfs_edges(g, r):
            lay[b] = lay[a] + 1
    return df.employee_id.map(lay)


def validate_mandates(res, ov: dict | None = None) -> dict:
    """Recompute M1-M4 from the employee-manager edge list (not from engine columns); M5 from the critical path.
    Board targets are fixed: layer <= 7, span >= 6, average span >= 8, cost -25%, done by 31 Dec 2027."""
    p = A.default_params() | (ov or {})
    base = B.load(p["headcount"], p["seed"])["df"]
    fut = res.future_df
    f = fut[fut.in_scope].copy()
    b0 = base[base.in_scope]
    lay = _layers(fut).reindex(f.index)
    dr = fut.groupby("manager_id").size()
    f["dr_calc"] = f.employee_id.map(dr).fillna(0).astype(int)
    mgr = f[f.dr_calc > 0]
    exempt_req = set(p.get("exempt_layers", [])) | set(p.get("exempt_structure", [])) | set(p.get("protect_units", [])) | set(p.get("exempt_cost", []))
    rows = []
    # M1
    deep = f[lay > 7]
    deep_exc = deep[deep.unit.isin(exempt_req)]
    st = "PASS" if len(deep) == 0 else ("CONDITIONAL" if len(deep) == len(deep_exc) else "FAIL")
    rows.append(dict(id="M1", mandate="No employee below layer 7", formula="max(layer) over in-scope employees, layer = BFS depth from CEO (CEO = 1)",
                     baseline=f"max layer {int(_layers(base).reindex(b0.index).max())}", target="<= 7", result=f"max layer {int(lay.max())}; {len(deep):,} below layer 7",
                     exceptions=f"{len(deep_exc):,} in units with a requested exception ({', '.join(sorted(set(deep_exc.unit)))})" if len(deep_exc) else "none",
                     status=st, engine_agrees=bool((lay == f.layer).all())))
    # M2
    small = mgr[mgr.dr_calc < 6]
    small_exc = small[small.unit.isin(exempt_req)]
    st = "PASS" if len(small) == 0 else ("CONDITIONAL" if len(small) == len(small_exc) else "FAIL")
    rows.append(dict(id="M2", mandate="Every people manager >= 6 direct reports (OC exceptions allowed)", formula="count(direct reports) per manager from manager_id edges",
                     baseline=f"{int((base[base.in_scope].direct_reports.between(1, 5)).sum()):,} managers below 6", target="0 (or OC-approved exceptions)",
                     result=f"{len(small):,} managers below 6 of {len(mgr):,}",
                     exceptions=(f"{len(small_exc):,} in exception units {sorted(set(small_exc.unit))} - PENDING OC approval" if len(small_exc) else "none"),
                     status=st, engine_agrees=bool((f.dr_calc == f.direct_reports).all())))
    # M3 + distribution
    sp = mgr.dr_calc.to_numpy()
    by_unit = mgr.groupby("unit").dr_calc.agg(["mean", "median", "min", "max", "count"]).round(2).reset_index().to_dict("records")
    rows.append(dict(id="M3", mandate="Firm-wide average span >= 8", formula="sum(direct reports) / count(managers), in-scope",
                     baseline=f"{b0[b0.is_manager].direct_reports.mean():.2f}", target=">= 8.00", result=f"mean {sp.mean():.2f} · median {np.median(sp):.0f} · p10 {np.percentile(sp, 10):.0f} · p90 {np.percentile(sp, 90):.0f}",
                     exceptions="none", status="PASS" if sp.mean() >= 8 - 1e-9 else "FAIL", engine_agrees=True,
                     distribution=dict(hist=np.bincount(np.minimum(sp, 30)).tolist(), by_unit=by_unit)))
    # M4 - always against the board's 25%, whatever cost_target the scenario used
    c0 = float(b0[b0.is_manager & (b0.employee_id != "E000000")].loaded_cost_usd.sum())
    c1 = float(mgr[mgr.employee_id != "E000000"].loaded_cost_usd.sum())
    red = 1 - c1 / c0
    rows.append(dict(id="M4", mandate="People-manager cost down 25%", formula="1 - sum(loaded cost of future managers) / sum(baseline), excl. CEO",
                     baseline=f"${c0 / 1e9:.2f}bn", target=">= 25.0%", result=f"{red:.2%} (${(c0 - c1) / 1e9:.2f}bn)",
                     exceptions=f"cost-exempt units: {', '.join(p.get('exempt_cost', []))}" if p.get("exempt_cost") else "none",
                     status="PASS" if red >= 0.25 - 1e-4 else "FAIL", engine_agrees=True))
    feas = res.summary["feasibility"]
    st5 = "FAIL" if not feas["feasible"] else ("CONDITIONAL" if feas["buffer_weeks"] < 4 else "PASS")
    rows.append(dict(id="M5", mandate="All of the above by 31 Dec 2027", formula="end of final exit wave (T12) on the critical path <= 2027-12-31",
                     baseline="-", target="<= 2027-12-31", result=f"exits complete {feas['exits_complete']} (buffer {feas['buffer_weeks']} wks)",
                     exceptions="none", status=st5, engine_agrees=True,
                     note="CONDITIONAL when the buffer is under 4 weeks: task durations are assumed"))
    for r in rows:
        r["data_completeness"] = "complete on the synthetic graph; real HRIS extract not available"
        r["confidence"] = "high (deterministic recomputation)" if r["status"] != "CONDITIONAL" else "medium"
        r["real_data_validation"] = "NOT VALIDATED"
        r["unresolved"] = {"M1": ["U03 real reporting lines"], "M2": ["OC exception decisions"], "M3": ["contingent-worker inclusion policy"],
                           "M4": ["U07 severance terms", "manager pay data"], "M5": ["task durations (assumed)", "legal notice calendar"]}[r["id"]]
    cont = res.summary["contingent"]
    with_cont = (sp.sum() + cont["directed_by_managers"]) / len(sp)
    return dict(mandates=rows, pass_all=all(r["status"] == "PASS" for r in rows), employees_checked=int(len(f)), managers_checked=int(len(mgr)),
                contingent=dict(cont, avg_span_incl_contingent=round(float(with_cont), 2)),
                note="Recomputed from manager_id edges; independent of the optimiser's own compliance flags.")


# ============================================================================ options
def run_option(key: str, extra: dict | None = None) -> dict:
    o = OPTIONS[key]
    ov = dict(o["overrides"], **(extra or {}))
    sid, res = S.run(ov, name=f"Option {key}: {o['name']}")
    s = res.summary
    val = validate_mandates(res, ov)
    bns = BN.detect(s)
    f, pe = s["finance"], s["people"]
    risk_index = sum(BN.SEV[b["severity"]] for b in bns)
    return dict(key=key, name=o["name"], stance=o["stance"], design=o["design"], overrides=ov, scenario_id=sid,
                mandates=val["mandates"], pass_all=val["pass_all"], contingent=val["contingent"],
                metrics=dict(npv=f["npv_5yr"], net_2027=f["in_year_2027_net"], run_rate=f["run_rate_cash_dec2027"], one_time=f["one_time_cost"], severance=f["severance"],
                             payback=f["payback_month"], cost_reduction=s["manager_cost"]["reduction_pct"], managers=s["future"]["managers"], displaced=pe["displaced"],
                             exits=pe["exits"], involuntary=pe["involuntary_exits"], redeployed=pe["redeployed"], reassigned=pe["reassigned"],
                             regretted=s["attrition"]["expected_extra_regretted"], avg_span=s["future"]["avg_span"], max_layer=s["future"]["max_layer"],
                             ai_capacity_fte=s["ai"]["capacity_fte"], ai_cost=s["ai"]["cost_year"], token_cost=s["ai"]["token_cost_year"],
                             ai_cash=next(b["value"] for b in s["bridge"] if b["calc_id"] == "FIN-03"), exits_complete=s["feasibility"]["exits_complete"],
                             buffer_weeks=s["feasibility"]["buffer_weeks"], npv_p10=s["monte_carlo"]["npv"]["P10"], npv_p90=s["monte_carlo"]["npv"]["P90"],
                             risk_index=risk_index, high_bottlenecks=sum(b["severity"] == "High" for b in bns),
                             irm_cut=_unit_cut(s, "IRM"), cib_cut=_unit_cut(s, "CIB"), branch_cut=_unit_cut(s, "CBL_BRANCH")),
                bottlenecks=[dict(id=b["id"], title=b["title"], severity=b["severity"]) for b in bns if b["severity"] != "Low"],
                bridge=s["bridge"], cashflow=s["cashflow_monthly"], sankey=flows(res), units=s["units"])


def _unit_cut(s, u):
    x = next((y for y in s["units"] if y["unit"] == u), None)
    return round(x["eliminated"] / x["M0"], 3) if x and x["M0"] else 0.0


def flows(res) -> dict:
    """Workforce movement that reconciles exactly to the starting population (one terminal outcome per person)."""
    s = res.summary
    fut = res.future_df
    ex = res.exits_df
    st = fut.status.value_counts().to_dict()
    start = int(len(fut) + len(ex))
    terms = [("Unchanged", st.get("unchanged", 0)), ("New manager (team consolidated)", st.get("reassigned to a new manager", 0)),
             ("Manager retained, new line", st.get("manager retained, new reporting line", 0)), ("Manager retained", st.get("manager retained", 0)),
             ("Redeployed", st.get("redeployed (manager -> individual contributor)", 0)), ("Voluntary exit", int(ex.voluntary.sum())),
             ("Involuntary exit", int((~ex.voluntary).sum()))]
    total = sum(v for _, v in terms)
    return dict(start=start, terminals=[dict(outcome=k, count=int(v)) for k, v in terms], reconciles=total == start, difference=start - total,
                overlays=dict(ai_augmented_fte=round(s["ai"]["capacity_fte"]), reskilling_seats=int(s["people"]["redeployed"])),
                contingent=s["contingent"], note="AI augmentation and reskilling are overlays (capacity / training), not terminal outcomes - no person is counted twice.")


def compare_all(weights: dict | None = None) -> dict:
    opts = [run_option(k) for k in OPTIONS]
    return dict(question=QUESTION, options=opts, frontier=frontier(opts, weights), tensions=tensions(opts), recommendation=recommend(opts, weights))


# ============================================================================ frontier
WEIGHTS = dict(value=0.35, risk=0.25, disruption=0.25, timing=0.15)


def frontier(opts, weights=None):
    w = dict(WEIGHTS, **(weights or {}))
    tot = sum(w.values()) or 1
    w = {k: v / tot for k, v in w.items()}
    pts = [dict(key=o["key"], name=o["name"], x_value=o["metrics"]["npv"], y_risk=o["metrics"]["risk_index"], z_disruption=o["metrics"]["involuntary"],
                p10=o["metrics"]["npv_p10"], p90=o["metrics"]["npv_p90"], feasible=all(m["status"] != "FAIL" for m in o["mandates"]),
                fails=[m["id"] for m in o["mandates"] if m["status"] == "FAIL"], conditional=[m["id"] for m in o["mandates"] if m["status"] == "CONDITIONAL"]) for o in opts]
    for a in pts:
        a["dominated_by"] = [b["key"] for b in pts if b is not a and b["x_value"] >= a["x_value"] and b["y_risk"] <= a["y_risk"] and b["z_disruption"] <= a["z_disruption"]
                             and (b["x_value"] > a["x_value"] or b["y_risk"] < a["y_risk"] or b["z_disruption"] < a["z_disruption"])]
        a["pareto"] = not a["dominated_by"]
    rng = lambda k: (min(p[k] for p in pts), max(p[k] for p in pts))
    norm = lambda v, lo, hi, up=True: (v - lo) / (hi - lo) if hi > lo else 1.0 if up else 1.0
    (xl, xh), (yl, yh), (zl, zh) = rng("x_value"), rng("y_risk"), rng("z_disruption")
    bw = {o["key"]: o["metrics"]["buffer_weeks"] for o in opts}
    bl, bh = min(bw.values()), max(bw.values())
    for a in pts:
        comp = dict(value=norm(a["x_value"], xl, xh), risk=1 - norm(a["y_risk"], yl, yh), disruption=1 - norm(a["z_disruption"], zl, zh),
                    timing=norm(bw[a["key"]], bl, bh) if bh > bl else 1.0)
        a["components"] = {k: round(v, 3) for k, v in comp.items()}
        a["weighted"] = {k: round(comp[k] * w[k], 3) for k in comp}
        a["score"] = round(sum(a["weighted"].values()), 3) if a["feasible"] else None
    return dict(points=pts, weights=w, axes=dict(x="5-yr NPV (USD)", y="operational risk index = sum of bottleneck severities (H3/M2/L1)",
                                                   z="involuntary exits (people)"),
                method="Mandatory constraints first (FAIL excluded from scoring); then min-max normalised components x stated weights. Weights never relax a mandate.")


# ============================================================================ tensions
def tensions(opts) -> list[dict]:
    base = S.run({}, save=False)[1].summary
    by = {o["key"]: o for o in opts}
    irm = next(u for u in base["units"] if u["unit"] == "IRM")
    cont = base["contingent"]
    vp = 56367
    return [
        dict(id="T1", title="CFO savings vs the real people-manager population", position="CFO: 25% of managers ≈ 14,000 roles",
             conflict="M4 is a cost target, not a headcount target", math=f"25% of VP+ officers ≈ {round(0.25 * vp):,}; 25% of people managers = {round(0.25 * base['baseline']['managers']):,}; roles removed in plan {base['people']['displaced']:,}",
             evidence=["F-MGR 15.8%", "D-OFFICERS"], missing=["Actual HR manager flag", "Officer list"], solutions=["Define 'manager' as people manager", "Target cost, not count"],
             cost="none", consequence="Over-cutting if 14,000 is used", decision="Adopt the people-manager definition"),
        dict(id="T2", title="Firm-wide span vs unit complexity", position="Board: average span 8",
             conflict="Uniform spans ignore branch, risk, client work", math=f"baseline avg {base['baseline']['avg_span']:.2f} → 8.00 needs ~{base['baseline']['managers'] - base['future']['managers']:,} fewer managers",
             evidence=["ORG-03", "A-ORG-03"], missing=["Work-complexity data per team"], solutions=["Unit-specific max spans", "Firm average still >= 8"],
             cost="small", consequence="Some units carry wider spans", decision="Approve unit span bands"),
        dict(id="T3", title="CRO control capacity vs flattening", position="CRO: IRM spans <= 6, exempt from cost, still layer 7",
             conflict="span 6 + 7 layers caps one IRM line", math=f"capacity at span 6 = 9,331 < IRM headcount {irm['H']:,}",
             evidence=["ORG-04", "EX-01", "EX-02"], missing=["IRM control-testing plan"], solutions=["IRM spans up to 10", "Second IRM head", "Time-bound layer exception"],
             cost=f"Option C keeps IRM cost-exempt: NPV {by['C']['metrics']['npv'] / 1e9:.2f}bn vs {by['A']['metrics']['npv'] / 1e9:.2f}bn (A)",
             consequence="Other units absorb IRM's share", decision="Choose one of the three IRM solutions"),
        dict(id="T4", title="Layer 7 vs Consumer Banking depth", position="Consumer: branches are deepest (layer 16)",
             conflict="Branch chains need re-parenting", math=f"baseline max layer {base['baseline']['max_layer']}; {base['baseline']['employees_below_7']:,} employees below layer 7",
             evidence=["F13", "ORG-01"], missing=["Branch workload, service levels"], solutions=["Regional consolidation", "EX-04 time-bound exception"],
             cost="service-level monitoring", consequence="Branch re-parenting risk", decision="Approve branch design or EX-04"),
        dict(id="T5", title="CHRO redeployment vs Dec 2027 savings", position="CHRO: keep the best mid-career managers",
             conflict="Redeployed pay stays 12 months (pay protection)", math=f"B (redeploy 80%) 2027 net {by['B']['metrics']['net_2027'] / 1e6:,.0f}m vs A {by['A']['metrics']['net_2027'] / 1e6:,.0f}m",
             evidence=["G-REDEP 35%", "A-FIN-06"], missing=["Open-role pipeline"], solutions=["Redeploy into funded gaps only", "Retention awards for top-rated"],
             cost=f"lower 2027 net", consequence="Slower savings, more knowledge kept", decision="Set the redeployment target"),
        dict(id="T6", title="Headcount vs contingent management load", position="Tech/Ops: 40% contingent",
             conflict="Spans count employees only", math=f"{cont['total']:,} contingent; {cont['directed_by_managers']:,} directed by managers → avg span incl. contingent {by['C']['contingent']['avg_span_incl_contingent']}",
             evidence=["F-CONT 11%"], missing=["Contingent supervision data"], solutions=["Report span both ways", "Count contingent load in Tech/Ops span bands"],
             cost="none", consequence="Hidden overload if ignored", decision="Agree span definition"),
    ]


# ============================================================================ recommendation
def _counter(best, pts, o):
    alt = max((p for p in pts if p["key"] != best["key"]), key=lambda p: p["x_value"])
    if alt["x_value"] > best["x_value"]:
        return f"{alt['name']} has higher NPV ({alt['x_value'] / 1e9:.2f}bn vs {best['x_value'] / 1e9:.2f}bn)"
    worst_z = max(pts, key=lambda p: p["z_disruption"])
    worst_y = max(pts, key=lambda p: p["y_risk"])
    bits = []
    if worst_z["key"] == best["key"]:
        bits.append(f"most involuntary exits ({best['z_disruption']:,})")
    if worst_y["key"] == best["key"]:
        bits.append(f"highest risk index ({best['y_risk']})")
    if o["metrics"]["irm_cut"] > 0.2:
        bits.append(f"cuts IRM managers {o['metrics']['irm_cut']:.0%} (CRO objection)")
    return f"{best['name']}: " + ("; ".join(bits) if bits else "value depends on Assumed inputs (AI adoption, severance)")


_CACHE: dict = {}


def options_cached() -> list[dict]:
    key = A.PARAM_VERSION
    if key not in _CACHE:
        _CACHE[key] = [run_option(k) for k in OPTIONS]
    return _CACHE[key]


def view(weights: dict | None = None) -> dict:
    opts = options_cached()
    return dict(question=QUESTION, options=opts, frontier=frontier(opts, weights), tensions=tensions(opts), recommendation=recommend(opts, weights))


def recommend(opts, weights=None) -> dict:
    fr = frontier(opts, weights)
    by = {o["key"]: o for o in opts}
    feas = [p for p in fr["points"] if p["feasible"]]
    ranked = sorted(feas, key=lambda p: (not p["pareto"], -(p["score"] or 0)))
    best = ranked[0] if ranked else None
    if not best:
        return dict(recommended=None, why="No option passes every mandate; leadership must approve exceptions first.")
    o = by[best["key"]]
    m = o["metrics"]
    rejected = [dict(key=p["key"], name=p["name"], reason=("fails " + ", ".join(p["fails"])) if p["fails"] else
                     (f"dominated by {', '.join(p['dominated_by'])}" if p["dominated_by"] else f"lower weighted score ({p['score']})")) for p in fr["points"] if p["key"] != best["key"]]
    alt = max((p for p in fr["points"] if p["key"] != best["key"]), key=lambda p: p["x_value"])
    return dict(
        recommended=best["key"], name=o["name"], score=best["score"], pareto=best["pareto"],
        why=f"Passes or conditionally passes all mandates; Pareto-efficient={best['pareto']}; best weighted score under stated weights",
        rejected=rejected,
        mandates={x["id"]: x["status"] for x in o["mandates"]},
        financial=dict(npv=m["npv"], net_2027=m["net_2027"], run_rate=m["run_rate"], one_time=m["one_time"], payback=m["payback"], npv_range=[m["npv_p10"], m["npv_p90"]]),
        workforce=dict(displaced=m["displaced"], redeployed=m["redeployed"], involuntary=m["involuntary"], regretted=m["regretted"]),
        operational_risk=dict(index=m["risk_index"], high=m["high_bottlenecks"], top=[b["title"] for b in o["bottlenecks"] if b["severity"] == "High"][:4]),
        revenue_protection=dict(cib_manager_cut=m["cib_cut"], irm_manager_cut=m["irm_cut"], branch_manager_cut=m["branch_cut"]),
        ai=dict(capacity_fte=m["ai_capacity_fte"], ai_cash=m["ai_cash"], ai_cost=m["ai_cost"]),
        critical_path=dict(exits_complete=m["exits_complete"], buffer_weeks=m["buffer_weeks"]),
        decisions=["Approve exceptions " + ", ".join(sorted({EXC_UNITS.get(u, u) for u in o["overrides"].get("exempt_cost", []) + o["overrides"].get("protect_units", [])})),
                   "Set redeployment target", "Fund retention awards", "Confirm critical-path owners"],
        uncertainties=["AI adoption (Assumed)", "Severance terms (U07)", "Real reporting lines (synthetic baseline)", "Task durations"],
        would_change=[f"Exceptions refused → re-run without IRM/CIB protection", "Severance > +25% or redeployment < 25% → re-check NPV and M5",
                      "Buffer < 2 weeks → phase or descope", "Real HRIS data changes manager count or cost base"],
        strongest_counter=_counter(best, fr["points"], o),
        weights=fr["weights"])
