"""Transformation Bottleneck Radar: detect, explain, propagate, mitigate and stress-test.

Every bottleneck is computed from an engine run (the scenario summary). Each carries an
`evidence_type`:
  measured  - counted directly on the (synthetic) simulated organisation or a verified fact
  modeled   - output of an engine calculation that depends on assumptions
  assumed   - rests on an Assumed register entry or an expert rule; no data behind it
Severity uses an explicit rule stated on each item. No probabilities are invented: the only
likelihood shown is the share of Monte Carlo runs under *assumed* duration ranges, labelled as such.
"""
from __future__ import annotations

import datetime as dt

import networkx as nx
import numpy as np

from . import decisions as DC, evidence as EV

DIMENSIONS = ["People", "Process", "Technology", "Finance", "Revenue", "Risk", "Governance"]
SEV = {"High": 3, "Med": 2, "Low": 1}
DEADLINE = dt.date(2027, 12, 31)
START = dt.date(2026, 12, 14)


def _m(x):
    return f"${x / 1e9:,.2f}bn" if abs(x) >= 1e9 else f"${x / 1e6:,.0f}m"


def _b(**k):
    k.setdefault("status", "open")
    k.setdefault("units", [])
    k.setdefault("exposure_usd", None)
    return k


# ----------------------------------------------------------------------------- detection
def detect(s: dict) -> list[dict]:
    p, f, pe, u = s["params"], s["finance"], s["people"], {x["unit"]: x for x in s["units"]}
    feas = s["feasibility"]
    out = []
    # People ------------------------------------------------------------------
    extra = s["attrition"]["expected_extra_regretted"]
    cost_per = s["manager_cost"]["future"] / max(s["future"]["managers"], 1)
    out.append(_b(id="BN-P1", dimension="People", title="Top-rated managers leave after the announcement",
                  root_cause=f"Retained top performers leave at {p['top_mult']}x the normal rate for 12 months (case fact sheet), and become the scarcest capacity after spans widen.",
                  metric=f"~{extra:,.0f} extra regretted exits among {s['attrition']['top_rated_kept']:,} kept top-rated managers", evidence=["G-TOP", "PPL-01"],
                  evidence_type="modeled", severity="High" if extra > 250 else "Med", severity_rule="High if > 250 extra regretted exits",
                  time_to_impact_months=4, exposure_usd=extra * cost_per * 0.5, exposure_basis="replacement cost assumed 50% of loaded annual cost",
                  mitigation="MIT-RETAIN", owner="CHRO (proposed)", propagation="knowledge_loss"))
    want = p["redeploy_rate"] * pe["displaced"]
    feas_max = pe["redeploy_info"]["max_feasible"]
    hist = 0.35
    sev = "High" if want > feas_max else ("Med" if p["redeploy_rate"] > hist + 0.1 else "Low")
    out.append(_b(id="BN-P2", dimension="People", title="Redeployment demand vs suitable openings",
                  root_cause=f"Target {p['redeploy_rate']:.0%} of {pe['displaced']:,} displaced managers; history is {hist:.0%} (Given). Matching is constrained to the same country and unit/family.",
                  metric=f"{pe['redeployed']:,} placed; maximum feasible under constraints {feas_max:,}; openings {pe['redeploy_info']['openings']:,}",
                  evidence=["G-REDEP", "PPL-02"], evidence_type="modeled", severity=sev,
                  severity_rule="High if target exceeds LP-feasible matches; Med if target > history + 10 pts", time_to_impact_months=6,
                  exposure_usd=max(0, pe["redeployed"] - hist * pe["displaced"]) * 60000, exposure_basis="each redeployment below target becomes an exit: severance + transition ~ $60k (A-FIN-03/04)",
                  mitigation="MIT-MARKET", owner="CHRO (proposed)", propagation="redeploy_shortfall"))
    cap = p.get("training_capacity_per_month", 400)
    peak = max(1, pe["redeployed"] / 6)  # redeployments concentrate in ~6 months of 2027 exit waves
    out.append(_b(id="BN-P3", dimension="People", title="Reskilling capacity",
                  root_cause="Redeployed managers need reskilling before they are productive in IC or new manager roles.",
                  metric=f"peak demand ~{peak:,.0f} learners/month vs assumed capacity {cap:,}/month", evidence=["A-FIN-05", "A-TRAIN-CAP"],
                  evidence_type="assumed", severity="High" if peak > 1.25 * cap else ("Med" if peak > cap else "Low"),
                  severity_rule="High if peak demand > 125% of capacity; Med if > 100%", time_to_impact_months=5,
                  exposure_usd=max(0, peak - cap) * 6 * p["reskill_per_redeploy"] * 0.5, exposure_basis="unserved learners delay productivity ~ half the reskill cost",
                  mitigation="MIT-TRAIN", owner="Head of Learning (proposed)", propagation="training_gap"))
    sh = s["span_hist"]["future"]
    wide = sum(v for k, v in sh.items() if int(k) >= 15)
    out.append(_b(id="BN-P4", dimension="People", title="Manager overload in wide-span teams",
                  root_cause="Flattening raises spans; very wide spans reduce coaching and review time.",
                  metric=f"{wide:,} managers with 15+ direct reports in the future state; average span {s['future']['avg_span']:.2f}",
                  evidence=["ORG-02", "A-ORG-03"], evidence_type="measured", severity="High" if wide > 1500 else ("Med" if wide > 300 else "Low"),
                  severity_rule="High if > 1,500 managers at 15+; Med if > 300", time_to_impact_months=7,
                  units=[x["unit"] for x in s["units"] if x.get("future_avg_span", 0) >= 0.9 * x["smax"]],
                  mitigation="MIT-SPAN", owner="COO (proposed)", propagation="manager_overload"))
    # Process / Governance ----------------------------------------------------
    sevp = "High" if feas["buffer_weeks"] < 4 else ("Med" if feas["buffer_weeks"] < 8 else "Low")
    out.append(_b(id="BN-G1", dimension="Process", title="Critical-path buffer to 31 Dec 2027",
                  root_cause="Design, legal review, board approval and 60/90-day notices are sequential before the last exit wave.",
                  metric=f"final exits {feas['exits_complete']}; buffer {feas['buffer_weeks']} weeks; critical path {' > '.join(feas['critical_path'])}",
                  evidence=["DQ-02", "F21", "F23", "F26"], evidence_type="modeled", severity=sevp, severity_rule="High if buffer < 4 weeks; Med if < 8",
                  time_to_impact_months=3, mitigation="MIT-PMO", owner="COO (proposed)", propagation="schedule_slip"))
    out.append(_b(id="BN-G2", dimension="Governance", title="Exception requests not yet decided",
                  root_cause="The mandate needs OC approval for every exception; CRO, CIB and Consumer requests are open.",
                  metric=f"{len(DC.EXCEPTIONS)} exception requests open (EX-01..EX-04); the CRO request as stated is infeasible (IRM capacity 9,331 < 15,549)",
                  evidence=["ORG-04", "EX-01", "EX-02"], evidence_type="measured", severity="High", severity_rule="High while any exception blocks unit design",
                  time_to_impact_months=1, mitigation="MIT-EXC", owner="CEO / OC (proposed)", propagation="decision_delay"))
    L = s["legal"]
    out.append(_b(id="BN-G3", dimension="Governance", title="Legal notice and adverse-impact review load",
                  root_cause="OWBPA disclosures (45+7 days) and WARN notices must be prepared per decisional unit; counsel must review screening flags.",
                  metric=f"OWBPA 40+ exits {L['owbpa_40plus_exits']:,}; WARN sites fed/CA/NY {L['sites_federal_warn']}/{L['sites_ca_warn']}/{L['sites_ny_warn']}; India rules unresolved (U06)",
                  evidence=["F23", "F21", "F25", "U06"], evidence_type="measured", severity="Med", severity_rule="Med: volume manageable but on critical path",
                  time_to_impact_months=3, mitigation="MIT-LEGAL", owner="General Counsel (proposed)", propagation="schedule_slip"))
    # Technology ----------------------------------------------------------------
    out.append(_b(id="BN-T1", dimension="Technology", title="HR data readiness for real decisions",
                  root_cause="Reporting lines must be exact before anyone is affected; the Workday-like public extract resolves only 9 of 3,000 supervisor links.",
                  metric="Baseline is synthetic; real HRIS extract, reconciliation to payroll and entity resolution are prerequisites", evidence=["U03", "U04", "U05"],
                  evidence_type="measured", severity="High", severity_rule="High: no decision on people may use the synthetic baseline",
                  time_to_impact_months=2, mitigation="MIT-DATA", owner="Head of People Analytics (proposed)", propagation="data_gap"))
    ai_cash = next(b["value"] for b in s["bridge"] if b["calc_id"] == "FIN-03")
    cash = sum(b["value"] for b in s["bridge"] if b["category"] == "Realised cash")
    out.append(_b(id="BN-T2", dimension="Technology", title="AI savings depend on adoption that has no public evidence",
                  root_cause="Non-backfill savings assume adoption, review share and capacity-to-cash conversion (all Assumed).",
                  metric=f"AI non-backfill {_m(ai_cash)} = {ai_cash / max(cash, 1):.0%} of run-rate cash; adoption {p['ai_adoption']:.0%}, review {p['ai_review_share']:.0%}, delay {p.get('ai_delay_months', 0)} months",
                  evidence=["A-AI-01", "A-AI-02", "A-AI-03", "F18"], evidence_type="assumed", severity="High" if ai_cash / max(cash, 1) > 0.3 else "Med",
                  severity_rule="High if AI > 30% of run-rate cash", time_to_impact_months=6, exposure_usd=ai_cash * 0.5,
                  exposure_basis="half of AI run-rate cash at risk if adoption halves (tornado)", mitigation="MIT-AIGATE", owner="Head of AI (proposed)", propagation="low_adoption"))
    # Finance --------------------------------------------------------------------
    led = DC.savings_ledger(s)
    out.append(_b(id="BN-F1", dimension="Finance", title="Savings already counted in the 2027 plan",
                  root_cause="CFO says savings are in the plan; only incremental savings improve the plan.",
                  metric=f"gross {_m(led['totals']['gross'])}, already in plan {_m(led['totals']['in_plan'])}, incremental {_m(led['totals']['incremental'])}",
                  evidence=["DQ-03"], evidence_type="modeled", severity="Med", severity_rule="Med: affects reporting, not delivery",
                  time_to_impact_months=1, exposure_usd=led["totals"]["in_plan"], exposure_basis="value already committed in plan", mitigation="MIT-LEDGER", owner="CFO (proposed)",
                  propagation="savings_shortfall"))
    cum = [c["cumulative_net"] for c in s["cashflow_monthly"]]
    trough = min(cum)
    out.append(_b(id="BN-F2", dimension="Finance", title="Costs arrive before savings",
                  root_cause="Severance and transition fall in exit months; savings accrue monthly afterwards.",
                  metric=f"cumulative trough {_m(trough)}; sustained payback {f['payback_month']}; one-time cost {_m(f['one_time_cost'])}",
                  evidence=["FIN-05", "FIN-09"], evidence_type="modeled", severity="Med" if trough < -50e6 else "Low", severity_rule="Med if cumulative trough worse than -$50m",
                  time_to_impact_months=5, exposure_usd=-trough, exposure_basis="peak cumulative cash outflow", mitigation="MIT-PHASE", owner="CFO (proposed)", propagation="savings_shortfall"))
    # Revenue ----------------------------------------------------------------------
    fo = [x for x in s["units"] if x["unit"] in ("CIB", "WIM", "CB")]
    cut = sum(x["eliminated"] for x in fo) / max(1, sum(x["M0"] for x in fo))
    rev = sum(EV.SEGMENT_FIN[k]["rev_9m_26"] for k in ("CIB", "WIM", "CB")) / 0.75 * 1e6
    out.append(_b(id="BN-R1", dimension="Revenue", title="Client coverage disruption in front-office units",
                  root_cause="Manager cuts in CIB, WIM and Commercial Banking move client teams to new leaders during the transition.",
                  metric=f"front-office manager roles cut {cut:.0%}; annualised revenue of these segments {_m(rev)} (F08)",
                  evidence=["F08", "A-REV-COV"], evidence_type="assumed", severity="High" if cut > 0.3 else ("Med" if cut > 0.1 else "Low"),
                  severity_rule="High if > 30% of front-office manager roles removed", time_to_impact_months=8,
                  units=[x["unit"] for x in fo if x["eliminated"] > 0], exposure_usd=rev * 0.005 * (cut / 0.10),
                  exposure_basis="ASSUMED elasticity: 0.5% revenue at risk per 10% front-office manager cut (no public evidence)",
                  mitigation="MIT-PROTECT", owner="Segment CEOs (proposed)", propagation="coverage_loss"))
    br = u.get("CBL_BRANCH", {})
    out.append(_b(id="BN-R2", dimension="Revenue", title="Branch and service-centre operations",
                  root_cause="The branch network is the deepest structure (layer 16); flattening re-parents many branch teams.",
                  metric=f"branch managers {br.get('M0', 0):,} -> {br.get('M', 0):,}; future average span {br.get('future_avg_span', 0):.1f}; 4,068 branches (F13)",
                  evidence=["F13", "ORG-01"], evidence_type="measured", severity="Med", severity_rule="Med: service levels must be monitored during re-parenting",
                  time_to_impact_months=6, units=["CBL_BRANCH"], mitigation="MIT-SERVICE", owner="Co-CEO CBL (proposed)", propagation="service_drop"))
    # Risk ---------------------------------------------------------------------------
    irm = u.get("IRM", {})
    out.append(_b(id="BN-K1", dimension="Risk", title="Independent risk oversight capacity",
                  root_cause="IRM manager roles fall unless EX-01 is approved; the CRO's span <= 6 cannot coexist with layer 7.",
                  metric=f"IRM managers {irm.get('M0', 0):,} -> {irm.get('M', 0):,} ({(irm.get('M0', 1) - irm.get('M', 0)) / max(irm.get('M0', 1), 1):.0%} cut); future IRM avg span {irm.get('future_avg_span', 0):.1f}",
                  evidence=["ORG-04", "EX-01", "EX-02"], evidence_type="measured", severity="High" if irm.get("M", 0) < 0.8 * irm.get("M0", 1) else "Low",
                  severity_rule="High if IRM manager roles fall > 20%", time_to_impact_months=4, units=["IRM"],
                  mitigation="MIT-IRM", owner="CRO (proposed)", propagation="control_gap"))
    flags = [x for x in s["fairness"] if x["flag_four_fifths"] or x["flag_significant"]]
    out.append(_b(id="BN-K2", dimension="Risk", title="Adverse-impact screening flags",
                  root_cause="Exits fall on the manager population, which differs in age and gender mix from the workforce.",
                  metric=f"{len(flags)} of {len(s['fairness'])} screens flagged (min impact ratio {min([x['impact_ratio'] for x in s['fairness']]):.3f})",
                  evidence=["FAIR-01", "FAIR-02", "F24"], evidence_type="measured", severity="Med" if flags else "Low",
                  severity_rule="Med if any flag (counsel review required)", time_to_impact_months=3, mitigation="MIT-LEGAL", owner="General Counsel (proposed)",
                  propagation="legal_challenge"))
    for b in out:
        b["mitigation_detail"] = MITIGATIONS[b["mitigation"]]
    return out


def radar(bns: list[dict]) -> list[dict]:
    rows = []
    for d in DIMENSIONS:
        items = [b for b in bns if b["dimension"] == d]
        worst = max([SEV[b["severity"]] for b in items], default=0)
        rows.append(dict(dimension=d, level=worst, label={0: "none detected", 1: "Low", 2: "Med", 3: "High"}[worst], count=len(items),
                         evidence_mix={t: sum(b["evidence_type"] == t for b in items) for t in ("measured", "modeled", "assumed")},
                         items=[b["id"] for b in items]))
    return rows


def heatmap(s: dict) -> dict:
    """Units x categories. Each cell is a raw indicator value with its definition (not a score)."""
    defs = [("People", "share of unit managers displaced", lambda x: x["eliminated"] / max(x["M0"], 1)),
            ("Process", "exits as share of unit managers", lambda x: x.get("exits", 0) / max(x["M0"], 1)),
            ("Span", "future avg span / unit max span", lambda x: x.get("future_avg_span", 0) / max(x["smax"], 1)),
            ("Finance", "manager cost removed share", lambda x: 1 - x.get("future_mgr_cost", 0) / max(x.get("mgr_cost0", 1), 1)),
            ("Revenue", "front-office unit x displaced share", lambda x: (x["unit"] in ("CIB", "WIM", "CB", "CBL_BRANCH")) * x["eliminated"] / max(x["M0"], 1)),
            ("Risk", "control unit x displaced share", lambda x: (x["unit"] in ("IRM", "LEGAL", "FIN")) * x["eliminated"] / max(x["M0"], 1))]
    units = [x["unit"] for x in s["units"]]
    z = [[round(float(fn(x)), 3) for x in s["units"]] for _, _, fn in defs]
    return dict(units=units, categories=[d[0] for d in defs], definitions={d[0]: d[1] for d in defs}, z=z,
                note="Raw indicators from the scenario (measured on the simulated org); colour = indicator value, not probability.")


# ----------------------------------------------------------------------------- propagation
EDGES = [  # (from, to, type) type: engine = computed by the engine; assumed = modeled assumption
    ("low_training", "low_adoption", "assumed"), ("low_adoption", "ai_capacity", "engine"), ("ai_capacity", "nonbackfill_cash", "engine"),
    ("nonbackfill_cash", "savings_shortfall", "engine"), ("savings_shortfall", "profit", "engine"),
    ("mgmt_cut", "manager_overload", "engine"), ("manager_overload", "slower_decisions", "assumed"), ("slower_decisions", "service_drop", "assumed"),
    ("service_drop", "coverage_loss", "assumed"), ("coverage_loss", "revenue_risk", "assumed"), ("revenue_risk", "profit", "assumed"),
    ("mgmt_cut", "knowledge_loss", "assumed"), ("knowledge_loss", "service_drop", "assumed"),
    ("redeploy_shortfall", "more_exits", "engine"), ("more_exits", "severance", "engine"), ("severance", "savings_shortfall", "engine"),
    ("more_exits", "legal_challenge", "assumed"), ("legal_challenge", "schedule_slip", "assumed"),
    ("data_gap", "schedule_slip", "assumed"), ("decision_delay", "schedule_slip", "assumed"), ("schedule_slip", "savings_shortfall", "engine"),
    ("schedule_slip", "deadline_miss", "engine"), ("training_gap", "redeploy_shortfall", "assumed"), ("control_gap", "regulatory_risk", "assumed"),
    ("mgmt_cut", "control_gap", "engine"), ("low_adoption", "manual_work", "assumed"), ("manual_work", "manager_overload", "assumed"),
]
NODE_INFO = {
    "low_training": "Insufficient AI and reskilling training", "low_adoption": "AI adoption below plan", "ai_capacity": "AI capacity released (FTE)",
    "nonbackfill_cash": "Cash from not backfilling attrition", "savings_shortfall": "Savings below plan", "profit": "Profit / net benefit",
    "mgmt_cut": "Management roles removed", "manager_overload": "Manager overload (wide spans)", "slower_decisions": "Slower decisions",
    "service_drop": "Service levels fall", "coverage_loss": "Client coverage disruption", "revenue_risk": "Revenue at risk",
    "knowledge_loss": "Experienced-manager knowledge loss", "redeploy_shortfall": "Redeployment below target", "more_exits": "More involuntary exits",
    "severance": "Higher severance", "legal_challenge": "Legal / fairness challenge", "schedule_slip": "Schedule slip",
    "data_gap": "HR data not ready", "decision_delay": "Exception decisions delayed", "deadline_miss": "31 Dec 2027 missed",
    "training_gap": "Reskilling capacity short", "control_gap": "Risk-oversight capacity gap", "regulatory_risk": "Regulatory / control risk",
    "manual_work": "Manual work persists",
}


def propagation(bns: list[dict], resolved: set | None = None) -> dict:
    g = nx.DiGraph()
    for a, b, t in EDGES:
        g.add_edge(a, b, type=t)
    active = {b["propagation"] for b in bns if b["severity"] in ("High", "Med") and b["id"] not in (resolved or set())}
    if any(b["dimension"] == "People" for b in bns):
        active.add("mgmt_cut")
    reach = set(active)
    for n in list(active):
        if n in g:
            reach |= nx.descendants(g, n)
    nodes = [dict(id=n, label=NODE_INFO.get(n, n), root=n in active, affected=n in reach,
                  downstream=sorted(nx.descendants(g, n)), upstream=sorted(nx.ancestors(g, n)),
                  bottlenecks=[b["id"] for b in bns if b["propagation"] == n]) for n in g.nodes]
    edges = [dict(source=a, target=b, type=d["type"], active=a in reach) for a, b, d in g.edges(data=True)]
    return dict(nodes=nodes, edges=edges, legend=dict(engine="relationship computed by the simulation engine",
                                                      assumed="modeled assumption - plausible, not proven for this bank"))


# ----------------------------------------------------------------------------- mitigations
MITIGATIONS = {
    "MIT-RETAIN": dict(action="Retention awards and stay interviews for kept top-rated managers", lever="retention_budget_per_top_manager $20k (A-RET-01: halves the uplift; cost added to programme)",
                       cost="~$20k per top-rated kept manager (assumed)", kpi="top-rated manager attrition (annualised)", escalation="> 1.5x baseline for 2 months",
                       deadline_days=30, feasibility="High", owner="CHRO (proposed)"),
    "MIT-MARKET": dict(action="Internal talent marketplace and human-reviewed role matching before notices", lever="redeploy_rate held; matching LP", cost="programme office time",
                       kpi="matched / displaced", escalation="< 25% matched at Q2 2027", deadline_days=60, feasibility="Med", owner="CHRO (proposed)"),
    "MIT-TRAIN": dict(action="Expand reskilling capacity (external partner seats)", lever="training_capacity_per_month 400 -> 800", cost="~$15k per extra learner (A-FIN-05)",
                      kpi="learners in training vs demand", escalation="backlog > 1 month of capacity", deadline_days=60, feasibility="High", owner="Head of Learning (proposed)"),
    "MIT-SPAN": dict(action="Role-specific span thresholds and team-lead roles (non-manager) for wide teams", lever="unit max spans by complexity (A-ORG-03)",
                     cost="team-lead allowances", kpi="managers with 15+ reports", escalation="> 2% of managers", deadline_days=90, feasibility="Med", owner="COO (proposed)"),
    "MIT-PMO": dict(action="Transformation office with weekly critical-path review; start legal drafting in parallel with design", lever="implementation_delay_weeks reduced by parallel work",
                    cost="included in programme cost (A-FIN-08)", kpi="critical-path slack (weeks)", escalation="slack < 2 weeks", deadline_days=7, feasibility="High", owner="COO (proposed)"),
    "MIT-EXC": dict(action="OC decides all four exception requests by 31 Jan 2027 with expiry dates", lever="exception params", cost="none",
                    kpi="open exceptions", escalation="any open after 31 Jan 2027", deadline_days=30, feasibility="High", owner="CEO / OC (proposed)"),
    "MIT-LEGAL": dict(action="Counsel review of decisional units, adverse-impact screens and notice calendar before board approval", lever="process", cost="external counsel (not modelled)",
                      kpi="unreviewed flags", escalation="any flag unreviewed at notice date", deadline_days=60, feasibility="High", owner="General Counsel (proposed)"),
    "MIT-DATA": dict(action="Rebuild baseline from HRIS read-only extract; reconcile to payroll within 1%", lever="roadmap phase 2", cost="data team 6-8 weeks",
                     kpi="reconciliation gap; unresolved reporting links", escalation="> 1% gap at T1 end", deadline_days=30, feasibility="Med", owner="Head of People Analytics (proposed)"),
    "MIT-AIGATE": dict(action="Phase AI with adoption gates; book non-backfill savings only after measured adoption", lever="ai_adoption 25% -> 15% in plan until evidence",
                       cost="none (less savings booked)", kpi="active users / plan; accepted outputs", escalation="< 70% of plan adoption", deadline_days=90, feasibility="High", owner="Head of AI (proposed)"),
    "MIT-LEDGER": dict(action="Savings attribution ledger signed off by Finance; report incremental only", lever="ledger", cost="none", kpi="incremental vs plan",
                       escalation="ledger not signed by Q1 close", deadline_days=30, feasibility="High", owner="CFO (proposed)"),
    "MIT-PHASE": dict(action="Phase exits to smooth cash and capacity", lever="phasing", cost="slower savings", kpi="cumulative net vs plan",
                      escalation="trough > plan by 20%", deadline_days=60, feasibility="Med", owner="CFO (proposed)"),
    "MIT-PROTECT": dict(action="Protect client-facing manager roles in CIB, WIM and Commercial Banking; transition client handovers", lever="protect_units CIB, WIM, CB",
                        cost="lower savings in those units", kpi="client coverage ratio; revenue per relationship", escalation="coverage < 95% of baseline",
                        deadline_days=30, feasibility="High", owner="Segment CEOs (proposed)"),
    "MIT-SERVICE": dict(action="Service-level monitoring per branch region during re-parenting", lever="process", cost="ops reporting", kpi="branch service levels",
                        escalation="2 consecutive weeks below threshold", deadline_days=60, feasibility="High", owner="Co-CEO CBL (proposed)"),
    "MIT-IRM": dict(action="Approve EX-01 (no cost cuts in IRM) with IRM spans up to 10 and a second IRM head if needed", lever="exempt_cost IRM",
                    cost="lower savings (see scenario)", kpi="IRM coverage of control testing plan", escalation="any control plan item unstaffed", deadline_days=30,
                    feasibility="High", owner="CRO (proposed)"),
}

SIMULATABLE = {  # mitigation -> scenario overrides (merged onto the current scenario)
    "MIT-RETAIN": lambda s: dict(retention_budget_per_top_manager=20000),
    "MIT-TRAIN": lambda s: dict(training_capacity_per_month=800, program_cost=s["params"]["program_cost"] + 400 * 6 * 15000),
    "MIT-AIGATE": lambda s: dict(ai_adoption=min(s["params"]["ai_adoption"], 0.15)),
    "MIT-PROTECT": lambda s: dict(protect_units=sorted(set(s["params"].get("protect_units", [])) | {"CIB", "WIM", "CB"})),
    "MIT-IRM": lambda s: dict(DC.exception_params(["EX-01"])),
    "MIT-PMO": lambda s: dict(implementation_delay_weeks=max(0, s["params"].get("implementation_delay_weeks", 0) - 2)),
}

WHATIF_LIBRARY = {  # natural-language what-ifs from the brief -> overrides
    "increase training capacity": lambda s: dict(training_capacity_per_month=800),
    "retain critical managers": SIMULATABLE["MIT-RETAIN"],
    "reduce ai adoption targets": lambda s: dict(ai_adoption=0.15),
    "phase restructuring over two quarters": lambda s: dict(phasing=[0.0, 0.0, 0.5, 0.5]),
    "protect client-facing roles": SIMULATABLE["MIT-PROTECT"],
    "increase human review": lambda s: dict(ai_review_share=0.35),
    "data readiness delayed by three months": lambda s: dict(implementation_delay_weeks=13),
    "severance costs increase by 15%": lambda s: dict(severance_multiplier=1.15),
    "ai token costs double": lambda s: dict(token_price_multiplier=2.0),
    "redeployment reaches only 40%": lambda s: dict(redeploy_rate=0.40),
}


def _exposure(bns):
    return sum(b["exposure_usd"] or 0 for b in bns)


def simulate_mitigation(run_fn, base_ov: dict, mit_or_whatif: str) -> dict:
    """run_fn(overrides) -> summary. Re-runs the engine; returns before/after bottlenecks and metrics."""
    s0 = run_fn(base_ov)
    fn = SIMULATABLE.get(mit_or_whatif) or WHATIF_LIBRARY.get(mit_or_whatif)
    if fn is None:
        return dict(error=f"'{mit_or_whatif}' is not simulatable; see MITIGATIONS for process actions")
    ov = dict(base_ov, **fn(s0))
    s1 = run_fn(ov)
    b0, b1 = detect(s0), detect(s1)
    sev = lambda bs: {b["id"]: b["severity"] for b in bs}
    m = lambda s: dict(npv=s["finance"]["npv_5yr"], net_2027=s["finance"]["in_year_2027_net"], exits=s["people"]["exits"],
                       mandates_met=sum(c["met"] for c in s["compliance"]), exits_complete=s["feasibility"]["exits_complete"],
                       buffer_weeks=s["feasibility"]["buffer_weeks"], cost_reduction=s["manager_cost"]["reduction_pct"])
    return dict(lever=mit_or_whatif, overrides=ov, before=m(s0), after=m(s1),
                severity_before=sev(b0), severity_after=sev(b1), exposure_before=_exposure(b0), exposure_after=_exposure(b1),
                changed=[k for k in sev(b1) if sev(b0).get(k) != sev(b1)[k]],
                radar_before=radar(b0), radar_after=radar(b1), mandates_after=s1["compliance"],
                note="Exposure figures carry the basis stated on each bottleneck; several rest on Assumed elasticities.")


# ----------------------------------------------------------------------------- priority
def priorities(bns: list[dict]) -> list[dict]:
    g = nx.DiGraph([(a, b) for a, b, _ in EDGES])
    rows = []
    for b in bns:
        mt = MITIGATIONS[b["mitigation"]]
        dep = len(nx.descendants(g, b["propagation"])) if b["propagation"] in g else 0
        rows.append(dict(bottleneck=b["id"], title=b["title"], root_cause=b["root_cause"], action=mt["action"], owner=mt["owner"],
                         severity=b["severity"], urgency_months=b["time_to_impact_months"], exposure_usd=b["exposure_usd"], downstream_effects=dep,
                         feasibility=mt["feasibility"], deadline=str(START + dt.timedelta(days=mt["deadline_days"])), cost=mt["cost"],
                         expected_benefit=f"reduces {b['dimension'].lower()} bottleneck {b['id']}", kpi=mt["kpi"], escalation=mt["escalation"],
                         evidence_type=b["evidence_type"]))
    rows.sort(key=lambda r: (-SEV[r["severity"]], r["urgency_months"], -(r["exposure_usd"] or 0), -r["downstream_effects"]))
    for i, r in enumerate(rows, 1):
        r["rank"] = i
        d = (dt.date.fromisoformat(r["deadline"]) - START).days
        r["horizon"] = "Immediate" if d <= 7 else "30 days" if d <= 30 else "60 days" if d <= 60 else "90 days" if d <= 90 else "Quarterly"
        r["why_this_rank"] = (f"severity {r['severity']} (rule on item), impact in {r['urgency_months']} months, exposure "
                              f"{_m(r['exposure_usd']) if r['exposure_usd'] else 'not quantified'}, {r['downstream_effects']} downstream effects")
    return rows


# ----------------------------------------------------------------------------- early warning
def early_warning(s: dict) -> list[dict]:
    p, pe = s["params"], s["people"]
    syn = "simulated (synthetic baseline)"
    return [
        dict(area="Management", indicator="Managers with 15+ direct reports", baseline=sum(v for k, v in s["span_hist"]["baseline"].items() if int(k) >= 15),
             target="<= plan", current=sum(v for k, v in s["span_hist"]["future"].items() if int(k) >= 15), threshold="> 2% of managers", trend="rises with flattening",
             source=syn, owner="COO (proposed)", escalation="Review unit span thresholds"),
        dict(area="Redeployment", indicator="Matched / displaced", baseline=0.35, target=p["redeploy_rate"], current=round(pe["redeployed"] / max(pe["displaced"], 1), 3),
             threshold="< 0.25 at Q2 2027", trend="n/a (plan)", source=syn, owner="CHRO (proposed)", escalation="Fall back to option A economics"),
        dict(area="People", indicator="Top-rated manager attrition (annualised)", baseline=p["att_mgr"], target=p["att_mgr"] * 1.3,
             current=p["att_mgr"] * p["top_mult"], threshold=f"> {p['att_mgr'] * 1.5:.3f}", trend="modeled 12-month uplift", source="case fact sheet (Given)",
             owner="CHRO (proposed)", escalation="Extend retention awards"),
        dict(area="Delivery", indicator="Critical-path slack (weeks)", baseline=s["feasibility"]["buffer_weeks"], target=">= 4", current=s["feasibility"]["buffer_weeks"],
             threshold="< 2", trend="n/a", source="DQ-02", owner="COO (proposed)", escalation="Board update; re-sequence waves"),
        dict(area="AI", indicator="Active AI users vs plan", baseline=0, target=f"{p['ai_adoption']:.0%} of eligible", current="not yet measured",
             threshold="< 70% of plan", trend="n/a", source="to be instrumented", owner="Head of AI (proposed)", escalation="Hold non-backfill savings"),
        dict(area="Finance", indicator="Realised vs forecast savings", baseline=0, target="100% of monthly plan", current="not yet measured",
             threshold="< 80% for 2 months", trend="n/a", source="finance actuals (future)", owner="CFO (proposed)", escalation="Re-forecast"),
        dict(area="Data", indicator="Unresolved reporting links in HR extract", baseline="2,991 / 3,000 (public Workday-like sample)", target="0",
             current="synthetic baseline in use", threshold="> 0.5%", trend="n/a", source="connectors.entity_resolution", owner="Head of People Analytics (proposed)",
             escalation="Block decisions on affected units"),
        dict(area="Governance", indicator="Open exception requests", baseline=len(DC.EXCEPTIONS), target=0, current=len(DC.EXCEPTIONS), threshold="any open after 31 Jan 2027",
             trend="n/a", source="exception register", owner="CEO / OC (proposed)", escalation="OC decision"),
    ]


# ----------------------------------------------------------------------------- stress tests
STRESS = {
    "A": ("Management reduction + high attrition + low redeployment", dict(att_mgr=0.12, top_mult=2.2, redeploy_rate=0.20)),
    "B": ("AI adoption delay + rising token costs + poor data quality", dict(ai_delay_months=6, token_price_multiplier=2.0, implementation_delay_weeks=6)),
    "C": ("Critical manager loss + approval delays", dict(top_mult=2.5, implementation_delay_weeks=8)),
    "D": ("Severance increase + delayed savings + revenue disruption", dict(severance_multiplier=1.15, implementation_delay_weeks=6, revenue_growth=dict(CBL=0.0, CB=0.0, CIB=0.0, WIM=0.02))),
    "E": ("Training bottleneck + technology integration delay + deadline pressure", dict(training_capacity_per_month=200, ai_delay_months=3, implementation_delay_weeks=10)),
    "F": ("Reduced client coverage + higher workload", dict(cost_target=0.30, max_unit_cut=0.5)),
}
STRESS_NOT_MODELLED = {"C": "operational demand increase is not modelled (no demand series)", "F": "slower decision-making is a modeled assumption in the propagation graph only"}


def stress_test(run_fn, key: str, base_ov: dict | None = None) -> dict:
    name, ov = STRESS[key]
    s0, s1 = run_fn(base_ov or {}), run_fn(dict(base_ov or {}, **ov))
    b0, b1 = detect(s0), detect(s1)
    new = [b for b in b1 if SEV[b["severity"]] > SEV.get(next((x["severity"] for x in b0 if x["id"] == b["id"]), "Low"), 1)]
    first = sorted(new or b1, key=lambda b: b["time_to_impact_months"])[0]
    d = lambda k: s1[k[0]][k[1]] - s0[k[0]][k[1]]
    return dict(key=key, name=name, overrides=ov, not_modelled=STRESS_NOT_MODELLED.get(key),
                what_happens_first=f"{first['title']} (~month {first['time_to_impact_months']})",
                worsened=[dict(id=b["id"], title=b["title"], severity=b["severity"]) for b in new],
                financial=dict(npv_delta=d(("finance", "npv_5yr")), net_2027_delta=d(("finance", "in_year_2027_net")), one_time_delta=d(("finance", "one_time_cost"))),
                workforce=dict(exits_delta=d(("people", "exits")), redeployed_delta=d(("people", "redeployed"))),
                revenue=dict(revenue_scenario_2027_delta_musd=sum(r["y2027"] for r in s1["revenue"]) - sum(r["y2027"] for r in s0["revenue"])),
                timeline=dict(exits_complete=s1["feasibility"]["exits_complete"], buffer_weeks=s1["feasibility"]["buffer_weeks"]),
                mandates=[dict(id=c["id"], met=c["met"]) for c in s1["compliance"]],
                critical_actions=[MITIGATIONS[b["mitigation"]]["action"] for b in (new or b1)[:3]])


# ----------------------------------------------------------------------------- Monte Carlo completion
def completion_forecast(delay_weeks: int = 0, n: int = 2000, seed: int = 7) -> dict:
    """Triangular duration ranges per task (ASSUMED: -10% / mode / +50%); share of runs finishing exits after the deadline."""
    rng = np.random.default_rng(seed)
    tasks = {t[0]: t for t in DC.TASKS}
    g = nx.DiGraph()
    for tid, _, d, deps, _ in DC.TASKS:
        g.add_node(tid)
        for x in deps:
            g.add_edge(x, tid)
    order = list(nx.topological_sort(g))
    finish = []
    for _ in range(n):
        es = {}
        dur = {k: rng.triangular(0.9 * v[2], v[2], 1.5 * v[2]) + (delay_weeks if k in ("T2", "T4") else 0) for k, v in tasks.items()}
        for k in order:
            es[k] = max([es[p] + dur[p] for p in g.predecessors(k)], default=0)
        finish.append(es["T12"] + dur["T12"])
    finish = np.array(finish)
    dates = [START + dt.timedelta(weeks=float(w)) for w in np.percentile(finish, [10, 50, 90])]
    late = float((finish > (DEADLINE - START).days / 7).mean())
    hist, edges = np.histogram(finish, bins=30)
    return dict(P10=str(dates[0]), P50=str(dates[1]), P90=str(dates[2]), share_after_deadline=round(late, 3), n=n, seed=seed,
                histogram=dict(weeks=[round(float(e), 1) for e in edges[:-1]], counts=hist.tolist(),
                               dates=[str(START + dt.timedelta(weeks=float(e))) for e in edges[:-1]]), deadline=str(DEADLINE),
                caveat="Share of simulated schedules under ASSUMED duration ranges (-10% to +50%); not an estimated probability.")


def ai_funnel(s: dict) -> list[dict]:
    p = s["params"]
    eligible = s["ai"]["users"] / max(p["ai_adoption"], 1e-9)
    trained = eligible * 0.8
    active = eligible * p["ai_adoption"]
    ok = active * (1 - p["ai_review_share"])
    cashed = ok * p["ai_capacity_to_cash"]
    return [dict(stage="Eligible employees (in-scope ICs)", value=eligible, basis="simulated org"),
            dict(stage="Trained", value=trained, basis="ASSUMED 80% of eligible in 2027"),
            dict(stage="Active users", value=active, basis=f"A-AI-01 adoption {p['ai_adoption']:.0%}"),
            dict(stage="Users with accepted outputs", value=ok, basis=f"1 - review share {p['ai_review_share']:.0%}"),
            dict(stage="Value converted to cash (user-equivalent)", value=cashed, basis=f"capacity-to-cash {p['ai_capacity_to_cash']:.0%}")]


def report(s: dict) -> dict:
    bns = detect(s)
    return dict(bottlenecks=bns, radar=radar(bns), heatmap=heatmap(s), propagation=propagation(bns), priorities=priorities(bns),
                early_warning=early_warning(s), completion=completion_forecast(int(s["params"].get("implementation_delay_weeks", 0))),
                ai_funnel=ai_funnel(s), total_exposure_usd=_exposure(bns), scenario_hash=s["scenario_hash"],
                legend=dict(measured="counted on the simulated org or verified fact", modeled="engine output under assumptions", assumed="rests on an Assumed entry or expert rule"))
