"""Enterprise Transformation Roadmap configuration (config-driven; the UI renders it).

status: IN_PROTOTYPE = implemented and runnable in this repo; DESIGNED = specified, not built;
ROADMAP = future phase. Acceptance criterion: the page must never present roadmap items as built.
"""
PHASES = [
    dict(id="P1", name="Decision prototype (this repo)", window="Dec 2026 - Jan 2027", status="IN_PROTOTYPE",
         scope=["Synthetic org twin calibrated to the case fact sheet", "MILP future-state design", "Finance bridge, Monte Carlo, tornado",
                "War Room S1-S6", "Fact base + assumption register", "Assistant with guardrails"],
         exit_criteria="OC uses it in the 2-hour session; numbers reproducible with seed 2027"),
    dict(id="P2", name="Real data pilot (one unit)", window="Q1 2027", status="DESIGNED",
         scope=["Read-only HR system extract under data-sharing agreement", "Entity resolution with HR data stewards",
                "Re-calibration and reconciliation to finance", "Model risk review of engine"],
         exit_criteria="Pilot unit baseline reconciles to payroll within 1%"),
    dict(id="P3", name="Enterprise rollout", window="Q2 - Q4 2027", status="ROADMAP",
         scope=["All units", "Quarterly re-run cycle", "Workforce + finance + AI dashboards", "AWS deployment (see infra/)"],
         exit_criteria="Quarterly OC pack produced from the platform"),
    dict(id="P4", name="Continuous org design", window="2028+", status="ROADMAP",
         scope=["Skills graph", "Internal mobility marketplace analytics", "AI capacity tracking vs realised savings"],
         exit_criteria="Benefits realisation audited by Finance"),
]

DOMAIN_PACKS = [
    dict(id="people", name="People & Org Design", owner="CHRO / People Analytics", status="IN_PROTOTYPE",
         metrics=["layers", "spans", "manager cost", "redeployment", "fairness screen"]),
    dict(id="finance", name="Finance & Savings", owner="CFO", status="IN_PROTOTYPE", metrics=["bridge", "NPV", "payback", "ledger"]),
    dict(id="risk", name="Risk & Compliance", owner="CRO", status="IN_PROTOTYPE", metrics=["exceptions", "IRM spans", "legal notices"]),
    dict(id="ai", name="AI & Technology", owner="Head of AI", status="IN_PROTOTYPE", metrics=["capacity", "token cost", "build/buy"]),
    dict(id="ops", name="Operations & Delivery", owner="COO", status="IN_PROTOTYPE", metrics=["critical path", "Jira epics (synthetic)"]),
    dict(id="consumer", name="Consumer branches", owner="Co-CEO CBL", status="DESIGNED", metrics=["branch spans", "service levels"]),
    dict(id="cib", name="CIB coverage", owner="CEO CIB", status="DESIGNED", metrics=["coverage ratio", "revenue per banker"]),
]

ROLLOUT = [
    ("R1", "Agree mandate definitions and measurement date", "CEO / OC", "IN_PROTOTYPE"),
    ("R2", "Validate baseline with HR data stewards", "People Analytics", "DESIGNED"),
    ("R3", "Approve assumption register (tags, owners)", "CFO + CHRO", "IN_PROTOTYPE"),
    ("R4", "Unit design sprints using War Room", "OC members", "IN_PROTOTYPE"),
    ("R5", "Exception requests and decision records", "COO", "IN_PROTOTYPE"),
    ("R6", "Legal and adverse-impact review", "General Counsel", "DESIGNED"),
    ("R7", "Board approval", "CEO", "DESIGNED"),
    ("R8", "Notices, redeployment, exits by wave", "Unit leaders + HR", "ROADMAP"),
    ("R9", "Quarterly re-run and benefits tracking", "Finance + People Analytics", "DESIGNED"),
    ("R10", "Post-implementation audit", "Internal Audit (out of mandate scope)", "ROADMAP"),
]

BENEFITS = [
    dict(category="Realised cash", examples="manager exits, pay realignment, AI non-backfill", counted_in_bridge=True),
    dict(category="Cost avoidance", examples="external hires avoided", counted_in_bridge=True, note="shown separately from cash"),
    dict(category="Capacity (not cash)", examples="AI time released", counted_in_bridge=False),
    dict(category="Revenue / contribution (scenario)", examples="reinvestment return", counted_in_bridge=False, note="scenario only; never mixed with savings"),
    dict(category="Risk reduction", examples="exception governance, fewer layers", counted_in_bridge=False),
]


def config() -> dict:
    return dict(phases=PHASES, domain_packs=DOMAIN_PACKS,
                rollout=[dict(step=a, name=b, owner=c, status=d) for a, b, c, d in ROLLOUT], benefits=BENEFITS,
                deadline="2027-12-31",
                legend=dict(IN_PROTOTYPE="implemented and runnable here", DESIGNED="specified, not built", ROADMAP="future phase"))
