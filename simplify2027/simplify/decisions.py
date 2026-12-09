"""Decision layer: War Room scenarios, stakeholder challenge, exceptions, savings
ledger, decision quality (weights + Pareto), feasibility (critical path) and governance.

Every option that changes the organisation is evaluated by the SAME engine.run()
with a parameter override; nothing here invents a number. Qualitative scores
(strategic alignment, continuity) are rules on engine outputs, stated in `basis`.
Leadership positions are the case's FICTIONAL positions, not Wells Fargo statements.
"""
from __future__ import annotations
import datetime as dt
import networkx as nx
import numpy as np
from . import ai_econ as AI, assumptions as A

TODAY = "2026-12-09"

# --------------------------------------------------------------------------- exceptions
EXCEPTIONS = [
    dict(exception_id="EX-01", unit="IRM", rule="M4 cost target (no cost-driven cuts)", justification="CRO: control functions need close supervision of review-heavy work (case position).",
         evidence="Case leadership table (fictional); F24/F29 not applicable", params=dict(exempt_cost=["IRM"]), approver="Operating Committee", review="2027-06-30", expires="2027-12-31"),
    dict(exception_id="EX-02", unit="IRM", rule="Operational span cap 6 (CRO)", justification="CRO asks spans of 6 or below in IRM.", evidence="Case leadership table (fictional)",
         params=dict(cro_irm_span_cap=True), approver="Operating Committee", review="2027-06-30", expires="2027-12-31"),
    dict(exception_id="EX-03", unit="CIB", rule="M2-M4 (structure unchanged)", justification="CIB growth; coverage relies on senior bankers (many are individual contributors, see D-OFFICERS).",
         evidence="F07/F08: CIB revenue +7.5%, expense +7.8% 9M YoY", params=dict(exempt_structure=["CIB"]), approver="Operating Committee", review="2027-03-31", expires="2027-12-31"),
    dict(exception_id="EX-04", unit="CBL_BRANCH", rule="M1 layer limit", justification="Branch and service-centre chains are the deepest (layer 16).",
         evidence="Fact sheet layers; F13 4,068 branches", params=dict(exempt_layers=["CBL_BRANCH"]), approver="Operating Committee", review="2027-03-31", expires="2027-12-31"),
]


def exception_params(ids: list[str]) -> dict:
    p: dict = {}
    for e in EXCEPTIONS:
        if e["exception_id"] in ids:
            for k, v in e["params"].items():
                if isinstance(v, list):
                    p[k] = sorted(set(p.get(k, [])) | set(v))
                else:
                    p[k] = v
    return p


# --------------------------------------------------------------------------- war room
WAR_ROOM = [
    dict(id="S1", title="Flatten vs preserve management capacity", owner="CEO with Operating Committee", deadline="2027-01-31",
         situation="Board mandate: 7 layers, min span 6, average span 8, -25% manager cost by 31 Dec 2027 (Given).",
         facts=["F01", "F05", "F14"], kind="engine",
         options=[dict(key="A", name="Consolidate: full mandate, no exceptions", params={}),
                  dict(key="B", name="Preserve: CRO + CIB exceptions", params=exception_params(["EX-01", "EX-02", "EX-03"])),
                  dict(key="C", name="Redesign roles: mandate + 60% redeployment + 12-month pay protection", params=dict(redeploy_rate=0.60)),
                  dict(key="Q", name="Status quo / defer one year", params="status_quo")],
         monitoring=["avg span by unit", "managers < 6 reports", "top-rated manager attrition", "realised vs planned savings"]),
    dict(id="S2", title="AI automation vs augmentation", owner="Head of AI (Co-CEO CBL)", deadline="2027-03-31",
         situation="AI tools are widely available (F18) but measured productivity is not public.", facts=["F18", "F19"], kind="ai",
         options=[dict(key="A", name="Automate eligible repetitive tasks", params=dict(ai_adoption=0.45, ai_review_share=0.10, routing="routed")),
                  dict(key="B", name="Copilots for everyone (augment)", params=dict(ai_adoption=0.70, ai_review_share=0.30, routing="single")),
                  dict(key="C", name="Hybrid: AI executes, humans approve", params=dict(ai_adoption=0.55, ai_review_share=0.20, routing="routed"))],
         monitoring=["accepted AI outputs", "review hours", "token spend vs budget", "quality incidents"]),
    dict(id="S3", title="Reduce roles vs redeploy skills", owner="CHRO", deadline="2027-02-28",
         situation="35% of eliminated managers were redeployed in 2025 (Given); internal candidates fill 22% of roles.", facts=["F14"], kind="engine",
         options=[dict(key="A", name="Remove roles, historic 35% redeployment", params=dict(redeploy_rate=0.35)),
                  dict(key="B", name="Train and redeploy up to 70%", params=dict(redeploy_rate=0.70, reskill_per_redeploy=25000)),
                  dict(key="C", name="Natural attrition + selective hiring (no involuntary exits)", params="attrition_only")],
         monitoring=["redeployment fill rate", "time to productivity", "skills gap closure"]),
    dict(id="S4", title="Cost reduction vs revenue investment", owner="CFO", deadline="2027-01-31",
         situation="WIM and CIB expense and revenue are growing fastest (F07, F08).", facts=["F07", "F08", "F10"], kind="engine",
         options=[dict(key="A", name="Maximise near-term savings (cost target 30%)", params=dict(cost_target=0.30)),
                  dict(key="B", name="Protect revenue-critical units (CIB, WIM)", params=dict(protect_units=["CIB", "WIM"])),
                  dict(key="C", name="Mandate + reinvest 20% of run-rate savings in growth", params=dict(reinvest_share=0.20))],
         monitoring=["revenue growth by segment", "client coverage ratios", "efficiency ratio"]),
    dict(id="S5", title="Build AI vs buy vs hybrid", owner="Head of Technology", deadline="2027-03-31",
         situation="Inference can be bought per token (verified prices) or self-hosted (assumed hardware costs).", facts=["F18"], kind="build_buy",
         options=[dict(key="A", name="Build: self-hosted Qwen", params=dict(ai_model="qwen-local", routing="single")),
                  dict(key="B", name="Buy: managed API (routed Haiku/Sonnet/Opus)", params=dict(routing="routed")),
                  dict(key="C", name="Hybrid: Qwen for simple, API for medium/complex", params=dict(routing="hybrid"))],
         monitoring=["cost per 1k tasks", "latency p95", "data-residency incidents"]),
    dict(id="S6", title="Standardisation vs business-unit exceptions", owner="COO", deadline="2027-01-31",
         situation="CRO, CIB and Consumer leaders each ask for different treatment (case).", facts=["F05", "F13"], kind="engine",
         options=[dict(key="A", name="Common rules, no exceptions", params={}),
                  dict(key="B", name="All requested exceptions", params=exception_params(["EX-01", "EX-02", "EX-03", "EX-04"])),
                  dict(key="C", name="Common framework + controlled exceptions (EX-01, EX-04)", params=exception_params(["EX-01", "EX-04"]))],
         monitoring=["exception count and expiry", "compliance raw vs with exceptions"]),
]


def status_quo_metrics(base_summary: dict) -> dict:
    b = base_summary["baseline"]
    return dict(npv=0.0, net_2027=0.0, run_rate=0.0, mandates_met=0, exits=0, redeployed=0, risk=1,
                avg_span=b["avg_span"], max_layer=b["max_layer"], cost_reduction_pct=0.0, ai_cost=0.0)


def option_metrics(s: dict) -> dict:
    f = s["finance"]
    met = sum(1 for c in s["compliance"] if c["met"])
    high = sum(1 for r in s["risks"] if r["level"] == "High")
    return dict(npv=f["npv_5yr"], net_2027=f["in_year_2027_net"], run_rate=f["run_rate_cash_dec2027"],
                mandates_met=met, exits=s["people"]["involuntary_exits"], redeployed=s["people"]["redeployed"],
                risk=high, avg_span=s["future"]["avg_span"], max_layer=s["future"]["max_layer"],
                cost_reduction_pct=s["manager_cost"]["reduction_pct"], ai_cost=s["ai"]["cost_year"],
                reassigned=s["people"]["reassigned"])


def attrition_only(base_summary: dict, p: dict) -> dict:
    """No involuntary exits: eliminated roles close only as holders leave voluntarily."""
    disp = base_summary["people"]["displaced"]
    rate = p["att_mgr"]
    months_needed = np.log(1 - min(0.999, (disp - base_summary["people"]["redeployed"]) / max(disp, 1))) / np.log(1 - rate) * 12 if disp else 0
    within = disp * (1 - (1 - rate) ** (15 / 12))
    return dict(months_to_close_all_roles=float(months_needed), roles_closed_by_dec2027=float(within),
                share_by_dec2027=float(within / max(disp, 1)), note="Displaced managers stay in role until they leave voluntarily at 7%/yr; savings accrue only as they leave.")


# --------------------------------------------------------------------------- stakeholders
STAKEHOLDERS = {
    "CFO": "Hit -25% manager cost, protect the 2027 plan, no double counting.",
    "CHRO": "Redesign roles rather than exit; keep top mid-career managers; survive legal review.",
    "CRO": "IRM exempt from cost target; IRM spans <= 6; still meet the layer target.",
    "COO": "Operational continuity and realistic sequencing.",
    "CIB": "Exemption; more senior bankers, not fewer.",
    "Consumer": "Branch and service-centre structures do not fit uniform targets.",
    "CEO": "Enterprise outcome by the deadline with a defensible process.",
}


def stakeholder_view(opt_name: str, s: dict | None, m: dict) -> list[dict]:
    """Rules over engine outputs. Each entry: stance, reason, evidence (metric names)."""
    out = []
    if s is None:
        for k in STAKEHOLDERS:
            out.append(dict(stakeholder=k, stance="Object" if k in ("CFO", "CEO") else "Neutral",
                            reason="Mandate not delivered; board target missed." if k in ("CFO", "CEO") else "No change to their organisation.", evidence=[]))
        return out
    comp = {c["id"]: c for c in s["compliance"]}
    units = {u["unit"]: u for u in s["units"]}
    cfo_ok = comp["M4"]["met"]
    out.append(dict(stakeholder="CFO", stance="Support" if cfo_ok else "Object",
                    reason=f"Manager cost {comp['M4']['value']}; 2027 in-year net ${m['net_2027']/1e6:,.0f}m; the CFO's '14,000 roles' is 25% of VP+ officers, not of managers (25% of managers = {round(0.25*s['baseline']['managers']):,}).",
                    evidence=["M4", "FIN-01", "D-OFFICERS"]))
    lost_top = s["attrition"]["expected_extra_regretted"]
    out.append(dict(stakeholder="CHRO", stance="Support" if s["people"]["redeployed"] >= 0.5 * s["people"]["displaced"] else "Object",
                    reason=f"{s['people']['redeployed']:,} of {s['people']['displaced']:,} displaced managers redeployed; {s['people']['involuntary_exits']:,} involuntary exits; ~{lost_top:,.0f} extra top-rated departures expected.",
                    evidence=["people", "attrition"]))
    irm = units.get("IRM", {})
    cro_ok = irm.get("eliminated", 1) <= 0.05 * irm.get("M0", 1)
    out.append(dict(stakeholder="CRO", stance="Support" if cro_ok else "Object",
                    reason=f"IRM managers {irm.get('M0',0):,} -> {irm.get('M',0):,}; IRM future average span {irm.get('future_avg_span',0):.1f}. Note: spans <=6 AND layer 7 is infeasible for IRM (6-wide tree reaches 9,331 people).",
                    evidence=["IRM unit row", "layer_capacity"]))
    out.append(dict(stakeholder="COO", stance="Concern" if s["people"]["reassigned"] > 40000 else "Support",
                    reason=f"{s['people']['reassigned']:,} employees get a new manager; {s['legal']['owbpa_40plus_exits']:,} OWBPA disclosures; notices must issue by Oct 2027.",
                    evidence=["people.reassigned", "legal"]))
    cib = units.get("CIB", {})
    out.append(dict(stakeholder="CIB", stance="Support" if cib.get("eliminated", 1) == 0 else "Object",
                    reason=f"CIB managers {cib.get('M0',0):,} -> {cib.get('M',0):,}. Coverage bankers who are individual contributors are not cut by this programme.",
                    evidence=["CIB unit row", "F08"]))
    br = units.get("CBL_BRANCH", {})
    out.append(dict(stakeholder="Consumer", stance="Concern",
                    reason=f"Branch unit max layer {br.get('max_layer0',0)} -> {br.get('future_max_layer',0)}; branch managers' average span {br.get('future_avg_span',0):.1f} across 4,068 branches (F13).",
                    evidence=["CBL_BRANCH unit row", "F13"]))
    return out


# --------------------------------------------------------------------------- decision quality
CRITERIA = [
    ("financial", "5-yr NPV of net benefit ($)", "npv", +1),
    ("near_term", "2027 in-year net ($)", "net_2027", +1),
    ("mandate", "Board mandates met (0-5)", "mandates_met", +1),
    ("workforce", "Involuntary exits (fewer is better)", "exits", -1),
    ("risk", "High-severity risk flags (fewer is better)", "risk", -1),
    ("disruption", "Employees reassigned (fewer is better)", "reassigned", -1),
]
DEFAULT_WEIGHTS = dict(financial=0.25, near_term=0.10, mandate=0.25, workforce=0.15, risk=0.15, disruption=0.10)


def rank(options: list[dict], weights: dict | None = None) -> dict:
    """Min-max normalise each criterion across the options, weight, sum. Weights are shown."""
    w = dict(DEFAULT_WEIGHTS, **(weights or {}))
    tot = sum(w.values()) or 1
    scored = []
    for o in options:
        o = dict(o); o["scores"] = {}
        scored.append(o)
    for key, label, metric, sign in CRITERIA:
        vals = np.array([o["metrics"].get(metric, 0) or 0 for o in scored], float)
        lo, hi = vals.min(), vals.max()
        for o, v in zip(scored, vals):
            norm = 0.5 if hi == lo else (v - lo) / (hi - lo)
            o["scores"][key] = norm if sign > 0 else 1 - norm
    for o in scored:
        o["total"] = sum(w[k] * o["scores"][k] for k in w) / tot
    # Pareto: o dominated if another is >= on all criteria and > on one
    for o in scored:
        o["dominated_by"] = [x["key"] for x in scored if x is not o and all(x["scores"][k] >= o["scores"][k] for k in w)
                             and any(x["scores"][k] > o["scores"][k] for k in w)]
        o["pareto"] = not o["dominated_by"]
    order = sorted(scored, key=lambda o: -o["total"])
    return dict(weights=w, criteria=[dict(key=k, label=l, metric=m, direction="higher" if s > 0 else "lower") for k, l, m, s in CRITERIA],
                ranking=[dict(key=o["key"], name=o["name"], total=round(o["total"], 4), scores={k: round(v, 3) for k, v in o["scores"].items()},
                              pareto=o["pareto"], dominated_by=o["dominated_by"]) for o in order],
                method="min-max normalised per criterion across the options shown; weighted sum; weights editable; Pareto computed on normalised scores")


# --------------------------------------------------------------------------- savings ledger
def savings_ledger(s: dict, planned_roles: int = 14000, planned_cost_per_role: float | None = None) -> dict:
    """CFO: 'savings are already in the 2027 plan'. The plan figure is an INPUT (the case
    gives only the CFO's role count); we separate gross, already-planned and incremental."""
    br = {b["calc_id"]: b for b in s["bridge"]}
    mgr_cost = s["manager_cost"]["baseline"] / max(s["baseline"]["managers"] - 1, 1)
    per = planned_cost_per_role or mgr_cost
    plan_annual = planned_roles * per
    exits_run = br["FIN-01"]["value"]
    rows = [
        dict(saving_id="SV-01", initiative="Manager roles removed (exits)", population="managers (exits)", gross=exits_run,
             in_plan=min(exits_run, plan_annual), category="Realised cash", realisation="2027 Q1-Q4 by exit wave", confidence="Medium", owner="CFO / OC", evidence="FIN-01, exits CSV"),
        dict(saving_id="SV-02", initiative="Redeployed pay realignment", population="managers (redeployed)", gross=br["FIN-02"]["value"],
             in_plan=0.0, category="Realised cash", realisation="after pay protection", confidence="Medium", owner="CHRO", evidence="FIN-02"),
        dict(saving_id="SV-03", initiative="AI: attrition not backfilled", population="individual contributors", gross=br["FIN-03"]["value"],
             in_plan=0.0, category="Realised cash", realisation="ramps through 2027", confidence="Low", owner="Head of AI", evidence="FIN-03, AI-03"),
        dict(saving_id="SV-04", initiative="External hires avoided by redeployment", population="openings", gross=br["FIN-04"]["value"],
             in_plan=0.0, category="Cost avoidance (vs plan)", realisation="as moves complete", confidence="Medium", owner="CHRO", evidence="FIN-04"),
    ]
    for r in rows:
        r["incremental"] = r["gross"] - r["in_plan"]
    gross = sum(r["gross"] for r in rows)
    return dict(rows=rows, plan_assumption=dict(planned_roles=planned_roles, cost_per_role=per, plan_annual=plan_annual),
                gap_vs_plan=exits_run - plan_annual, totals=dict(gross=gross, in_plan=sum(r["in_plan"] for r in rows),
                incremental=sum(r["incremental"] for r in rows)),
                no_double_count="SV-01/02 cover managers only, SV-03 covers individual contributors only, SV-04 is avoidance on openings that SV-03 did not consume (openings are allocated to AI non-backfill first).",
                capacity_not_cash_fte=s["ai"]["capacity_fte"] - s["people"]["ai_nonbackfill_fte"])


# --------------------------------------------------------------------------- feasibility
TASKS = [  # id, name, duration (weeks), depends, owner
    ("T1", "Baseline validation and data sign-off", 3, [], "Head of People Analytics"),
    ("T2", "Unit-level org design (MILP plan + leaders)", 6, ["T1"], "OC members"),
    ("T3", "Exception requests and OC approval", 3, ["T2"], "COO"),
    ("T4", "Adverse-impact and legal review (OWBPA decisional units)", 4, ["T2"], "General Counsel"),
    ("T5", "Board approval of design", 2, ["T3", "T4"], "CEO"),
    ("T6", "Redeployment matching and offers", 10, ["T5"], "CHRO"),
    ("T7", "WARN / consultation notices wave 1", 13, ["T5"], "HR + Legal"),
    ("T8", "Exits waves 1-2 (Q2-Q3 2027)", 12, ["T7"], "Unit leaders"),
    ("T9", "Reskilling cohorts", 16, ["T6"], "HR Learning"),
    ("T10", "HR system and reporting-line changes", 6, ["T5"], "Technology"),
    ("T11", "AI tooling rollout to target families", 26, ["T1"], "Head of AI"),
    ("T12", "Exits final wave (Q4 2027)", 11, ["T8"], "Unit leaders"),
    ("T13", "Benefits realisation review and audit", 4, ["T12", "T9", "T10"], "CFO"),
]


def feasibility(delay_weeks: int = 0, start: str = "2026-12-14") -> dict:
    g = nx.DiGraph()
    for tid, name, d, deps, owner in TASKS:
        g.add_node(tid, name=name, dur=d + (delay_weeks if tid in ("T2", "T4") else 0), owner=owner)
        for x in deps:
            g.add_edge(x, tid)
    es = {}
    for n in nx.topological_sort(g):
        es[n] = max([es[p] + g.nodes[p]["dur"] for p in g.predecessors(n)], default=0)
    end = max(es[n] + g.nodes[n]["dur"] for n in g)
    ls = {}
    for n in reversed(list(nx.topological_sort(g))):
        ls[n] = min([ls[s] for s in g.successors(n)], default=end) - g.nodes[n]["dur"]
    s0 = dt.date.fromisoformat(start)
    crit = [n for n in nx.topological_sort(g) if es[n] == ls[n]]
    finish = s0 + dt.timedelta(weeks=end)
    exits_done = s0 + dt.timedelta(weeks=es["T12"] + g.nodes["T12"]["dur"])   # the mandate is about the organisation, not the audit
    deadline = dt.date(2027, 12, 31)
    tasks = [dict(id=n, name=g.nodes[n]["name"], owner=g.nodes[n]["owner"], start=str(s0 + dt.timedelta(weeks=es[n])),
                  end=str(s0 + dt.timedelta(weeks=es[n] + g.nodes[n]["dur"])), weeks=g.nodes[n]["dur"],
                  depends=list(g.predecessors(n)), critical=n in crit, slack_weeks=ls[n] - es[n]) for n in g]
    return dict(tasks=tasks, critical_path=crit, finish=str(finish), exits_complete=str(exits_done), deadline=str(deadline),
                feasible=exits_done <= deadline, buffer_weeks=round((deadline - exits_done).days / 7, 1),
                rule="Feasible if the final exit wave (T12) completes by 31 Dec 2027; T13 audit may follow.")


# --------------------------------------------------------------------------- governance
def governance(s: dict) -> dict:
    f = s["finance"]
    kpis = [
        dict(kpi="People-manager cost reduction", target=f">= {s['params']['cost_target']:.0%}", plan=f"{s['manager_cost']['reduction_pct']:.1%}", trigger="< 20% at Q3 2027"),
        dict(kpi="Average span (in scope)", target=f">= {s['params']['avg_span_target']}", plan=f"{s['future']['avg_span']:.2f}", trigger="< 7.5 at any quarter-end"),
        dict(kpi="Managers below minimum span", target="0 (excl. approved exceptions)", plan=f"{s['future']['managers_below_6']}", trigger="> 1% of managers"),
        dict(kpi="Realised cash savings, run-rate", target=f"${f['run_rate_cash_dec2027']/1e9:.2f}bn by Dec 2027", plan="per cash-flow schedule", trigger="< 80% of plan for 2 quarters"),
        dict(kpi="Top-rated manager attrition", target=f"<= {s['params']['att_mgr']*s['params']['top_mult']:.1%} annualised", plan="survival curve", trigger="> 1.8x baseline"),
        dict(kpi="Adverse-impact screen", target="no unreviewed flags", plan=f"{sum(1 for x in s['fairness'] if x['flag_four_fifths'] or x['flag_significant'])} flags", trigger="any new flag"),
        dict(kpi="Redeployment rate", target=f">= {s['params']['redeploy_rate']:.0%}", plan=f"{s['people']['redeployed']/max(s['people']['displaced'],1):.0%}", trigger="< 25%"),
    ]
    roles = [dict(role="Decision owner", who="CEO"), dict(role="Accountable executive", who="COO"), dict(role="Finance partner", who="CFO"),
             dict(role="People partner", who="CHRO"), dict(role="Risk sign-off", who="CRO (independent)"), dict(role="Legal review", who="General Counsel"),
             dict(role="Implementation owner", who="Unit OC members"), dict(role="Analytics", who="Head of People Analytics")]
    quarters = ["2027-03-31", "2027-06-30", "2027-09-30", "2027-12-31", "2028-03-31"]
    cycle = ["Refresh approved data (HR system, finance)", "Validate data quality and reconcile definitions", "Update evidence registry and fact base",
             "Review assumptions (register diff)", "Re-run baseline and scenarios (fixed seed)", "Compare forecast vs actual savings and workforce",
             "Risk, fairness and legal review", "OC approval", "Publish decision report"]
    return dict(kpis=kpis, roles=roles, review_dates=quarters, quarterly_cycle=cycle)
