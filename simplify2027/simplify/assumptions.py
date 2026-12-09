"""Assumption register: every model parameter, tagged.

tag:
  Researched - from the public fact base (evidence.FACTS id in `source`)
  Given      - from the case's internal fact sheet (fictional, as of 30 Sep 2026)
  Derived    - calculated from Researched/Given values (formula in `source`)
  Assumed    - my judgement; `source` holds the rationale

`sensitivity` is filled from the tornado analysis (finance.tornado) and is
stated here so the register can be read without running anything.
`editable` parameters appear in the scenario panel. Changing one never
overwrites this register: scenarios store their own overrides.
"""
from __future__ import annotations
import copy

PARAM_VERSION = "2026.12.09-1"


def _a(aid, name, value, tag, source, sensitivity="Low", editable=False, group="org", unit="", lo=None, hi=None):
    return dict(id=aid, name=name, value=value, tag=tag, source=source, sensitivity=sensitivity,
                editable=editable, group=group, unit=unit, min=lo, max=hi)


UNITS = [
    # key, label, OC owner (F05), reportable segment, share of employees, max current depth
    ("CBL_BRANCH", "CBL - Branch, Small & Business Banking", "Kleber R. Santos (Co-CEO CBL)", "CBL", 0.270, 16),
    ("CBL_LENDING", "CBL - Consumer Lending (Card, Home, Auto, Personal)", "Saul Van Beurden (Co-CEO CBL, Head of AI)", "CBL", 0.100, 13),
    ("CB", "Commercial Banking", "Kyle G. Hranicky", "CB", 0.040, 11),
    ("CIB", "Corporate & Investment Banking", "Fernando S. Rivas", "CIB", 0.050, 11),
    ("WIM", "Wealth & Investment Management", "Barry Sommers", "WIM", 0.120, 12),
    ("TECH", "Technology", "Bridget Engle", "Enterprise", 0.140, 13),
    ("OPS", "Operations (COO)", "Scott E. Powell", "Enterprise", 0.130, 14),
    ("IRM", "Independent Risk Management incl. Compliance", "Derek A. Flowers (CRO)", "Enterprise", 0.080, 12),
    ("FIN", "Finance", "Michael P. Santomassimo (CFO)", "Enterprise", 0.025, 11),
    ("HR", "Human Resources", "Bei Ling", "Enterprise", 0.016, 10),
    ("LEGAL", "Legal", "Ellen R. Patterson", "Enterprise", 0.012, 10),
    ("AUDIT", "Internal Audit (out of scope)", "Paul Ricci (Chief Auditor)", "Enterprise", 0.013, 10),
    ("PUBAFF", "Public Affairs", "Jason Rosenberg", "Enterprise", 0.002, 7),
    ("FININC", "Financial Inclusion", "Kristy Fercho", "Enterprise", 0.002, 7),
]
UNIT_KEYS = [u[0] for u in UNITS]
UNIT_LABEL = {u[0]: u[1] for u in UNITS}
UNIT_OWNER = {u[0]: u[2] for u in UNITS}
UNIT_SEGMENT = {u[0]: u[3] for u in UNITS}

ASSUMPTIONS = [
    # --- totals -------------------------------------------------------------
    _a("R-HC", "Total employees at 30 Sep 2026", 194369, "Researched", "F01", "High", True, "org", "employees", 150000, 250000),
    _a("R-MED", "Median employee annual total compensation (2025)", 82044, "Researched", "F14", "High", True, "cost", "USD", 50000, 150000),
    _a("R-US", "Share of employees based in the US", 0.76, "Researched", "F03 (as of 31 Dec 2025, applied to Sep 2026)", "Low", False, "geo", "share"),
    _a("R-FEM", "Share of employees who are women (global)", 0.50, "Researched", "F04", "Low", False, "people", "share"),
    _a("R-BR", "Retail branches", 4068, "Researched", "F13", "Low", False, "org", "branches"),
    # --- given (fact sheet) ---------------------------------------------------
    _a("G-MGR", "People managers as share of employees", 0.158, "Given", "Fact sheet: People managers", "High", False, "org", "share"),
    _a("G-SPAN", "Span buckets among managers (1-3 / 4-7 / 8-14 / 15+)", [0.34, 0.37, 0.22, 0.07], "Given", "Fact sheet: Spans of control", "Med", False, "org"),
    _a("G-LAYER", "Median layer 8; deepest 16 (CBL); 23% at layer 10+; 69% below layer 7", dict(median=8, max=16, ge10=0.23, gt7=0.69), "Given", "Fact sheet: Layers", "Med", False, "org"),
    _a("G-OFF", "Employees with VP-or-above title", 0.29, "Given", "Fact sheet: Corporate titles", "Med", False, "org", "share"),
    _a("G-OFFMGR", "Share of officers who manage at least one person", 0.44, "Given", "Fact sheet: Corporate titles", "Med", False, "org", "share"),
    _a("G-NOSUP", "Non-officer supervisors (branch / service-centre leads)", 0.030, "Given", "Fact sheet: Corporate titles", "Low", False, "org", "share"),
    _a("G-IRM", "Independent Risk Management share of employees", 0.08, "Given", "Fact sheet: Control functions", "Med", False, "org", "share"),
    _a("G-CONT", "Contingent workers as share of employee headcount", 0.11, "Given", "Fact sheet: Contingent workers", "Low", False, "org", "share"),
    _a("G-CONT-TO", "Share of contingent workers in Tech & Ops directed by employee managers", 0.40, "Given", "Fact sheet: Contingent workers", "Low", False, "org", "share"),
    _a("G-COMPX", "Manager average total comp / median employee total comp", 2.1, "Given", "Fact sheet: Cost", "High", True, "cost", "x", 1.5, 3.0),
    _a("G-LOAD", "Benefits and overhead load on compensation", 0.30, "Given", "Fact sheet: Cost", "Med", True, "cost", "share", 0.15, 0.45),
    _a("G-MGR-F", "Managers who are women", 0.44, "Given", "Fact sheet: Manager profile", "Low", False, "people", "share"),
    _a("G-AGE", "Median age: managers 46, individual contributors 38", dict(mgr=46, ic=38), "Given", "Fact sheet: Manager profile", "Low", False, "people"),
    _a("G-TEN", "Median tenure: managers 11 years, individual contributors 5 years", dict(mgr=11, ic=5), "Given", "Fact sheet: Manager profile", "Low", False, "people"),
    _a("G-ATT-M", "Voluntary attrition, managers (2025)", 0.07, "Given", "Fact sheet: Attrition", "Med", True, "attrition", "per year", 0.02, 0.20),
    _a("G-ATT-I", "Voluntary attrition, individual contributors (2025)", 0.12, "Given", "Fact sheet: Attrition", "Med", True, "attrition", "per year", 0.04, 0.25),
    _a("G-ATT-X", "Top-rated manager attrition multiplier after restructuring (12 months)", 1.8, "Given", "Fact sheet: Attrition", "Med", True, "attrition", "x", 1.0, 3.0),
    _a("G-REDEP", "Share of eliminated managers redeployed internally (2025)", 0.35, "Given", "Fact sheet: Redeployment", "High", True, "people", "share", 0.0, 0.8),
    _a("G-INTFILL", "Share of open roles filled by internal candidates", 0.22, "Given", "Fact sheet: Redeployment", "Low", False, "people", "share"),
    # --- mandate (constraints) -------------------------------------------------
    _a("M-LAYER", "Maximum layer (CEO = 1)", 7, "Given", "Mandate target 1", "High", True, "mandate", "layer", 5, 12),
    _a("M-MINSPAN", "Minimum direct reports per manager", 6, "Given", "Mandate target 2", "High", True, "mandate", "reports", 1, 10),
    _a("M-AVGSPAN", "Firm-wide average span of control", 8.0, "Given", "Mandate target 3", "High", True, "mandate", "reports", 4, 14),
    _a("M-COST", "People-manager cost reduction", 0.25, "Given", "Mandate target 4", "High", True, "mandate", "share", 0.0, 0.5),
    _a("M-DATE", "Deadline", "2027-12-31", "Given", "Mandate target 5", "Med", False, "mandate"),
    # --- derived ----------------------------------------------------------------
    _a("D-MGRS", "People managers today", "round(R-HC x G-MGR) = 30,710", "Derived", "R-HC x G-MGR", "High", False, "org", "managers"),
    _a("D-SPAN0", "Average span today", "(R-HC - 1) / D-MGRS = 6.33", "Derived", "Total direct reports / managers", "High", False, "org", "reports"),
    _a("D-MGRCOMP", "Manager average total comp", "G-COMPX x R-MED = $172,292", "Derived", "", "High", False, "cost", "USD"),
    _a("D-MGRCOST", "People-manager cost today (loaded)", "D-MGRS x D-MGRCOMP x (1 + G-LOAD) = $6.88bn", "Derived", "", "High", False, "cost", "USD"),
    _a("D-OFFICERS", "Titled officers (VP+)", "round(R-HC x G-OFF) = 56,367", "Derived", "Explains the CFO's '14,000': 25% x 56,367 = 14,092", "Med", False, "org"),
    # --- assumed ----------------------------------------------------------------
    _a("A-ORG-01", "Employee share by unit", {u[0]: u[4] for u in UNITS}, "Assumed",
       "Not disclosed (U03). Shares set from segment expense (F07), branch count (F13) and typical bank enterprise-function sizes; IRM fixed at 8% (Given).",
       "High", True, "org"),
    _a("A-ORG-02", "Maximum current depth by unit", {u[0]: u[5] for u in UNITS}, "Assumed",
       "Only CBL's depth of 16 is given; others set below it in proportion to size and branch/service-centre structure.", "Low", False, "org"),
    _a("A-ORG-03", "Operational maximum span by unit (future state)",
       dict(CBL_BRANCH=15, CBL_LENDING=15, CB=10, CIB=10, WIM=14, TECH=12, OPS=18, IRM=10, FIN=10, HR=12, LEGAL=10, AUDIT=10, PUBAFF=10, FININC=10),
       "Assumed", "Supervision intensity: service centres and branches can run wide; front office and control functions narrower.", "Med", True, "mandate"),
    _a("A-GEO-02", "Non-US mix (share of all employees)", dict(India=0.16, Philippines=0.05, UK=0.015, Other=0.015), "Assumed",
       "U02: careers site names Bengaluru, Hyderabad, Chennai (India) and Manila; split not disclosed.", "Low", False, "geo"),
    _a("A-GEO-03", "US state mix", dict(CA=0.17, NC=0.14, TX=0.12, AZ=0.08, MN=0.08, NY=0.07, FL=0.06, NJ=0.04, Other=0.24), "Assumed",
       "U05: not disclosed. Used only to apply state WARN rules (CA, NY).", "Low", False, "geo"),
    _a("A-PERF", "Performance rating distribution (Top / Solid / Below)", [0.20, 0.70, 0.10], "Assumed", "Needed for the 1.8x top-rated attrition fact; no public source.", "Med", False, "people"),
    _a("A-FIN-01", "Discount rate for NPV", 0.10, "Assumed", "Approximate cost of equity for a large US bank; not researched.", "Low", True, "finance", "per year", 0.04, 0.15),
    _a("A-FIN-02", "Exits phased across 2027 (share completed by quarter Q1..Q4)", [0.0, 0.30, 0.40, 0.30], "Assumed",
       "Critical path (decisions.feasibility): design, legal review and board approval run to late Mar 2027; 60/90-day WARN and 45+7-day OWBPA periods mean no exits before Q2 2027.", "Med", True, "finance"),
    _a("A-FIN-03", "Severance: weeks of base pay = 2 per year of service, min 8, max 52; base pay = 70% of total comp", dict(per_year=2, min=8, max=52, base_share=0.70), "Assumed",
       "U07: plan terms not researched. Conservative bank-style formula.", "Med", True, "finance"),
    _a("A-FIN-04", "Transition cost per exit (outplacement, legal, admin)", 12000, "Assumed", "Typical outplacement + review cost per case.", "Low", True, "finance", "USD", 0, 50000),
    _a("A-FIN-05", "Reskilling cost per redeployed manager", 15000, "Assumed", "Benchmark for a structured re-skilling programme; no public source.", "Low", True, "finance", "USD", 0, 60000),
    _a("A-FIN-06", "Pay protection for redeployed managers", 12, "Assumed", "Months of protected pay before moving to the new role's band.", "Med", True, "finance", "months", 0, 24),
    _a("A-FIN-07", "Redeployed manager pay after protection, as a share of previous pay", 0.75, "Assumed", "Senior IC band vs manager band.", "Med", True, "finance", "share", 0.5, 1.0),
    _a("A-FIN-08", "Programme office and change cost (one-time)", 40_000_000, "Assumed", "Org-design, HR systems, communications, legal review.", "Low", True, "finance", "USD", 0, 200_000_000),
    _a("A-FIN-09", "Share of IC attrition backfilled in the baseline plan", 0.85, "Assumed", "Headcount has fallen ~10% in 7 quarters (F02), so not all leavers are replaced.", "Med", True, "finance", "share", 0.4, 1.0),
    _a("A-AI-01", "AI adoption (share of AI-addressable task time actually transformed by end-2027)", 0.25, "Assumed",
       "F18 shows wide tool access but no measured productivity; start modest.", "Med", True, "ai", "share", 0.0, 0.9),
    _a("A-AI-02", "Share of released IC capacity converted to non-backfill of attrition", 0.50, "Assumed",
       "Only capacity tied to roles that turn over is convertible to cash; the rest is reinvested.", "Med", True, "ai", "share", 0.0, 1.0),
    _a("A-AI-03", "Human review time per AI-assisted task (share of original task time)", 0.20, "Assumed", "Human-in-the-loop review on regulated work.", "Med", True, "ai", "share", 0.0, 1.0),
    _a("A-AI-04", "Local Qwen server: capex, life, power, utilisation, throughput",
       dict(capex=250000, life_years=3, kw=6.0, usd_per_kwh=0.12, utilisation=0.35, tokens_per_sec=2500, ops_per_year=60000),
       "Assumed", "Illustrative 8-GPU server; replace with actual quotes.", "Low", True, "ai"),
    _a("A-CUT", "Maximum share of any one unit's managers removed", 0.40, "Assumed",
       "Execution-risk guardrail so the optimiser spreads cuts instead of emptying the most expensive units.", "Med", True, "mandate", "share", 0.1, 1.0),
    _a("D-CM", "Contribution margin on incremental revenue", 0.37, "Derived", "1 - efficiency ratio 63% (F10); pre-provision, before tax", "Med", True, "finance", "share", 0.1, 0.6),
    _a("A-REINV", "Revenue generated per $1 reinvested in growth (annual)", 1.5, "Assumed", "No public basis; scenario lever only.", "Med", True, "finance", "x", 0.0, 4.0),
    _a("A-SEL", "Manager retention scoring weights (rating, critical skill, seniority)", dict(rating=0.6, critical=0.25, seniority=0.15), "Assumed",
       "Role-based selection; protected characteristics are never inputs (used only to screen outcomes).", "Low", False, "people"),
    _a("A-REV", "Revenue growth scenario (annual, by segment), for scenario charts only", dict(CBL=0.04, CB=0.03, CIB=0.06, WIM=0.08), "Assumed",
       "Roughly in line with 9M 2026 YoY revenue growth (F08); NOT used in the realised-savings bridge.", "Low", True, "finance"),
    _a("A-TRAIN-CAP", "Reskilling capacity (learners starting per month)", 400, "Assumed", "Internal academy capacity; no public source. Stress-test lever.", "Med", True, "people", "per month", 50, 2000),
    _a("A-RET-01", "Retention award per kept top-rated manager, and its effect", 0, "Assumed",
       "Each $20k award halves the post-announcement attrition uplift (top_mult - 1). No public evidence; mitigation lever only.", "Med", True, "people", "USD", 0, 60000),
    _a("A-DELAY", "Implementation delay to design/legal/approval (weeks); AI delay (months); token and severance multipliers", dict(implementation_delay_weeks=0, ai_delay_months=0, token_price_multiplier=1.0, severance_multiplier=1.0),
       "Assumed", "Stress-test levers, default to the base plan (no delay, prices as in A-AI-04 and A-FIN-03).", "Med", True, "mandate"),
]

_BY_ID = {a["id"]: a for a in ASSUMPTIONS}


def get(aid: str):
    return _BY_ID[aid]["value"]


def default_params() -> dict:
    """Flat dict of every scenario input with its default (baseline) value."""
    return {
        "headcount": get("R-HC"),
        "median_comp": get("R-MED"),
        "mgr_comp_multiple": get("G-COMPX"),
        "load": get("G-LOAD"),
        "max_layer": get("M-LAYER"),
        "min_span": get("M-MINSPAN"),
        "avg_span_target": get("M-AVGSPAN"),
        "cost_target": get("M-COST"),
        "redeploy_rate": get("G-REDEP"),
        "att_mgr": get("G-ATT-M"),
        "att_ic": get("G-ATT-I"),
        "top_mult": get("G-ATT-X"),
        "unit_max_span": copy.deepcopy(get("A-ORG-03")),
        "exempt_cost": [],          # units exempt from contributing to the cost target
        "exempt_structure": [],     # units exempt from layer / min-span rules (OC exception)
        "exempt_layers": [],        # units exempt from the layer rule only
        "cro_irm_span_cap": False,  # CRO position: IRM spans <= 6
        "protect_units": [],
        "max_unit_cut": get("A-CUT"),        # units whose manager count may not fall
        "discount_rate": get("A-FIN-01"),
        "phasing": list(get("A-FIN-02")),
        "severance": dict(get("A-FIN-03")),
        "transition_per_exit": get("A-FIN-04"),
        "reskill_per_redeploy": get("A-FIN-05"),
        "pay_protect_months": get("A-FIN-06"),
        "redeploy_pay_share": get("A-FIN-07"),
        "program_cost": get("A-FIN-08"),
        "backfill_share": get("A-FIN-09"),
        "ai_adoption": get("A-AI-01"),
        "ai_capacity_to_cash": get("A-AI-02"),
        "ai_review_share": get("A-AI-03"),
        "ai_model": "claude-haiku-5-5",
        "qwen": dict(get("A-AI-04")),
        "revenue_growth": dict(get("A-REV")),
        "horizon_years": 5,
        "reinvest_share": 0.0,
        "reinvest_revenue_multiple": get("A-REINV"),
        "contribution_margin": get("D-CM"),
        "routing": "routed",
        "ai_platform_per_seat_month": 30.0,
        "seed": 2027,
        "implementation_delay_weeks": 0,
        "ai_delay_months": 0,
        "token_price_multiplier": 1.0,
        "severance_multiplier": 1.0,
        "training_capacity_per_month": 400,   # A-TRAIN-CAP (Assumed): reskilling seats per month
        "retention_budget_per_top_manager": 0,
        "ai_implementation_investment": 0,   # A-AI-INV (Assumed): extra one-time AI implementation spend, USD,  # retention awards for top-rated kept managers (mitigation lever)
    }


def register_rows() -> list[dict]:
    rows = []
    for a in ASSUMPTIONS:
        r = dict(a)
        r["value"] = str(a["value"])
        rows.append(r)
    return rows
