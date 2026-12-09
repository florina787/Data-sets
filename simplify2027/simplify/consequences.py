"""Enterprise Consequence Simulator: decision -> engine rerun -> consequences across eight dimensions,
pros / cons / risks, business-unit matrix, time profile and a consequence graph.

Every number is a difference between two engine runs (baseline vs decision) or a bottleneck rule.
Customer and service effects have no customer data behind them: they are PROXIES and labelled as such.
"""
from __future__ import annotations

import datetime as dt

from . import bottleneck as BN, changes as CH, service as S

DECISIONS = {
    "remove_layer": dict(label="Remove one more layer (max layer 6)", overrides=dict(max_layer=6), dims=["structure", "people", "operations"]),
    "span9": dict(label="Raise average span target to 9", overrides=dict(avg_span_target=9.0), dims=["structure", "operations"]),
    "risk_span6": dict(label="Keep Risk (IRM) spans at 6 or below", overrides=dict(cro_irm_span_cap=True), dims=["risk", "structure"]),
    "redeploy60": dict(label="Redeploy 60% instead of exits", overrides=dict(redeploy_rate=0.6), dims=["people", "finance"]),
    "redeploy40": dict(label="Redeployment reaches only 40%", overrides=dict(redeploy_rate=0.4), dims=["people", "finance"]),
    "ai_automate": dict(label="Increase AI automation (adoption 50%)", overrides=dict(ai_adoption=0.5), dims=["technology", "finance"]),
    "ai_augment": dict(label="AI augmentation over automation (cash conversion 25%)", overrides=dict(ai_capacity_to_cash=0.25), dims=["technology", "finance"]),
    "protect_mid": dict(label="Protect mid-career / top-rated managers (retention $20k)", overrides=dict(retention_budget_per_top_manager=20000), dims=["people", "finance"]),
    "retain_control": dict(label="Retain critical control roles (IRM cost-exempt)", overrides=dict(exempt_cost=["IRM"]), dims=["risk", "finance"]),
    "cost20": dict(label="Manager cost target 20%", overrides=dict(cost_target=0.20), dims=["finance", "structure"]),
    "cost30": dict(label="Manager cost target 30%", overrides=dict(cost_target=0.30), dims=["finance", "structure", "people"]),
    "phase": dict(label="Phase exits over more quarters", overrides=dict(phasing=[0.0, 0.2, 0.3, 0.5]), dims=["finance", "operations"]),
    "consolidate_cib": dict(label="Protect CIB client coverage", overrides=dict(protect_units=["CIB"]), dims=["customer", "finance"]),
}
DIMENSIONS = ["Financial", "Workforce", "Structure", "Customer & revenue (proxy)", "Operations", "Risk & compliance", "Technology & AI", "Leadership"]


def _g(s, path):
    for p in path.split("."):
        s = s[p]
    return s


ROWS = [  # dimension, label, path, unit, good direction (+1 up good, -1 down good, 0 neutral), evidence type
    ("Financial", "People-manager cost reduction", "manager_cost.reduction_pct", "pct", 1, "modeled"),
    ("Financial", "Run-rate cash savings", "finance.run_rate_cash_dec2027", "usd", 1, "modeled"),
    ("Financial", "Avoided cost (run-rate)", "finance.run_rate_avoidance_dec2027", "usd", 1, "modeled"),
    ("Financial", "Severance", "finance.severance", "usd", -1, "modeled"),
    ("Financial", "One-time cost", "finance.one_time_cost", "usd", -1, "modeled"),
    ("Financial", "2027 net", "finance.in_year_2027_net", "usd", 1, "modeled"),
    ("Financial", "5-yr NPV", "finance.npv_5yr", "usd", 1, "modeled"),
    ("Financial", "Payback", "finance.payback_month", "month", -1, "modeled"),
    ("Workforce", "Manager roles removed", "people.displaced", "int", 0, "measured"),
    ("Workforce", "Redeployed", "people.redeployed", "int", 1, "measured"),
    ("Workforce", "Involuntary exits", "people.involuntary_exits", "int", -1, "measured"),
    ("Workforce", "Employees with a new manager", "people.reassigned", "int", -1, "measured"),
    ("Workforce", "Extra regretted top-rated exits", "attrition.expected_extra_regretted", "int", -1, "modeled"),
    ("Structure", "People managers", "future.managers", "int", 0, "measured"),
    ("Structure", "Average span", "future.avg_span", "f2", 0, "measured"),
    ("Structure", "Deepest layer", "future.max_layer", "int", -1, "measured"),
    ("Operations", "Managers with 15+ reports", "_wide", "int", -1, "measured"),
    ("Operations", "Schedule buffer (weeks)", "feasibility.buffer_weeks", "f1", 1, "modeled"),
    ("Technology & AI", "AI capacity released (FTE, not cash)", "ai.capacity_fte", "int", 0, "modeled"),
    ("Technology & AI", "AI non-backfill cash", "_aicash", "usd", 1, "assumed"),
    ("Technology & AI", "AI run cost", "ai.cost_year", "usd", -1, "modeled"),
    ("Risk & compliance", "Adverse-impact flags", "_fairflags", "int", -1, "measured"),
    ("Risk & compliance", "OWBPA 40+ exits", "legal.owbpa_40plus_exits", "int", -1, "measured"),
    ("Risk & compliance", "IRM manager cut", "_irmcut", "pct", -1, "measured"),
    ("Customer & revenue (proxy)", "Front-office manager cut (CIB/WIM/CB)", "_focut", "pct", -1, "proxy"),
    ("Customer & revenue (proxy)", "Branch manager cut", "_brcut", "pct", -1, "proxy"),
    ("Leadership", "Mandates met", "_mand", "int", 1, "measured"),
    ("Leadership", "High bottlenecks", "_high", "int", -1, "modeled"),
]


def _derived(s):
    u = {x["unit"]: x for x in s["units"]}
    fo = [u[k] for k in ("CIB", "WIM", "CB") if k in u]
    return {"_wide": sum(v for k, v in s["span_hist"]["future"].items() if int(k) >= 15),
            "_aicash": next(b["value"] for b in s["bridge"] if b["calc_id"] == "FIN-03"),
            "_fairflags": sum(1 for x in s["fairness"] if x["flag_four_fifths"] or x["flag_significant"]),
            "_irmcut": u["IRM"]["eliminated"] / max(u["IRM"]["M0"], 1) if "IRM" in u else 0,
            "_focut": sum(x["eliminated"] for x in fo) / max(1, sum(x["M0"] for x in fo)),
            "_brcut": u["CBL_BRANCH"]["eliminated"] / max(u["CBL_BRANCH"]["M0"], 1) if "CBL_BRANCH" in u else 0,
            "_mand": sum(c["met"] for c in s["compliance"]),
            "_high": sum(b["severity"] == "High" for b in BN.detect(s))}


def _val(s, d, path):
    return d[path] if path.startswith("_") else _g(s, path)


def simulate(decision: str, base_ov: dict | None = None, extra: dict | None = None) -> dict:
    if decision not in DECISIONS:
        raise KeyError(decision)
    dd = DECISIONS[decision]
    base_ov = base_ov or {}
    ov = dict(base_ov, **dd["overrides"], **(extra or {}))
    _, r0 = S.run(base_ov or None, save=False)
    try:
        sid, r1 = S.run(ov, name=f"Decision: {dd['label']}")
    except Exception as e:  # infeasible designs are reported, not hidden
        return dict(decision=decision, label=dd["label"], status="INFEASIBLE", error=f"{type(e).__name__}: {e}", overrides=ov)
    s0, s1 = r0.summary, r1.summary
    d0, d1 = _derived(s0), _derived(s1)
    rows = []
    for dim, label, path, unit, good, ev in ROWS:
        a, b = _val(s0, d0, path), _val(s1, d1, path)
        if unit == "month":
            ch = (b > a) - (b < a)
        else:
            ch = (b - a) if isinstance(a, (int, float)) else 0
        eff = "neutral" if (not ch or not good) else ("positive" if ch * good > 0 else "negative")
        rows.append(dict(dimension=dim, metric=label, before=a, after=b, change=None if unit == "month" else ch, unit=unit, effect=eff, evidence=ev))
    pros = [r for r in rows if r["effect"] == "positive"]
    cons = [r for r in rows if r["effect"] == "negative"]
    b0, b1 = BN.detect(s0), BN.detect(s1)
    bnd = [x for x in CH._bn_diff(b0, b1) if x["change"] != "same"]
    risks = [dict(id=x["id"], title=x["title"], before=x["before"], after=x["after"], mitigation=x["mitigation"],
                  likelihood="not estimated (no data) - severity rule only", horizon=next(b["time_to_impact_months"] for b in b1 if b["id"] == x["id"]),
                  exposure=next((b["unit"] for b in []), None)) for x in bnd]
    units = []
    u0 = {x["unit"]: x for x in s0["units"]}
    for x in s1["units"]:
        y = u0.get(x["unit"], {})
        units.append(dict(unit=x["unit"], managers_before=y.get("M", 0), managers_after=x["M"], cut_after=x["eliminated"] / max(x["M0"], 1),
                          cut_before=y.get("eliminated", 0) / max(y.get("M0", 1), 1), span_before=y.get("future_avg_span"), span_after=x.get("future_avg_span"),
                          exits_before=y.get("exits", 0), exits_after=x.get("exits", 0), cost_before=y.get("future_mgr_cost"), cost_after=x.get("future_mgr_cost"),
                          protected=x.get("protected") or x["unit"] in ov.get("exempt_cost", []) or x["unit"] in ov.get("protect_units", [])))
    timeline = _timeline(s0, s1)
    graph = BN.propagation(b1)
    return dict(decision=decision, label=dd["label"], status="OK", overrides=ov, scenario_id=sid,
                rows=rows, pros=pros, cons=cons, risks=risks, units=units, timeline=timeline, graph=graph,
                mandates=[dict(id=c["id"], before=a["met"], after=c["met"], value=c["value"]) for a, c in zip(s0["compliance"], s1["compliance"])],
                radar=radar(s0, s1, d0, d1),
                tradeoff=dict(gained=[r["metric"] for r in pros][:4], sacrificed=[r["metric"] for r in cons][:4],
                              who_bears=_who(units)),
                note="Customer effects are proxies (manager cuts in client units); no customer data. Severity is a rule, not a probability.")


def _who(units):
    worse = sorted([u for u in units if u["cut_after"] > u["cut_before"] + 0.01], key=lambda u: u["cut_before"] - u["cut_after"])[:3]
    return [f"{u['unit']} ({u['cut_before']:.0%} → {u['cut_after']:.0%} manager cut)" for u in worse] or ["no unit carries a larger cut"]


def _timeline(s0, s1):
    """Cumulative net by checkpoint, from the monthly cash flows of both runs."""
    marks = [("Immediate", 0), ("30 days", 1), ("90 days", 3), ("6 months", 6), ("12 months", 12), ("31 Dec 2027", 13)]
    c0, c1 = s0["cashflow_monthly"], s1["cashflow_monthly"]
    out = []
    for name, i in marks:
        i = min(i, len(c1) - 1)
        out.append(dict(checkpoint=name, month=c1[i]["month"], cumulative_before=c0[i]["cumulative_net"], cumulative_after=c1[i]["cumulative_net"]))
    return dict(points=out, exits_complete_before=s0["feasibility"]["exits_complete"], exits_complete_after=s1["feasibility"]["exits_complete"],
                monthly_before=[c["cumulative_net"] for c in c0], monthly_after=[c["cumulative_net"] for c in c1], months=[c["month"] for c in c1])


def radar(s0, s1, d0, d1):
    """Normalised 0-1 indices per dimension (higher = better), each with its definition and evidence type."""
    def idx(s, d):
        return {"Financial benefit": min(1, max(0, s["finance"]["npv_5yr"] / 8e9)),
                "Workforce (1 - exits share of managers)": 1 - s["people"]["involuntary_exits"] / max(1, s["baseline"]["managers"]),
                "Customer proxy (1 - front-office cut)": 1 - d["_focut"],
                "Operational resilience (buffer / 8 wks)": min(1, s["feasibility"]["buffer_weeks"] / 8),
                "Risk (1 - IRM cut)": 1 - d["_irmcut"],
                "Capability (1 - regretted / 1,000)": 1 - min(1, d0["_wide"] * 0 + s["attrition"]["expected_extra_regretted"] / 1000),
                "Feasibility (mandates / 5)": d["_mand"] / 5}
    return dict(before=idx(s0, d0), after=idx(s1, d1),
                evidence={"Financial benefit": "modeled", "Workforce (1 - exits share of managers)": "measured", "Customer proxy (1 - front-office cut)": "proxy",
                          "Operational resilience (buffer / 8 wks)": "modeled", "Risk (1 - IRM cut)": "measured", "Capability (1 - regretted / 1,000)": "modeled",
                          "Feasibility (mandates / 5)": "measured"})


def catalogue():
    return [dict(key=k, label=v["label"], overrides=v["overrides"]) for k, v in DECISIONS.items()]


def datamap() -> dict:
    """Real counts of every data family the platform touches (structured / semi-structured / unstructured)."""
    import glob, json, os, sqlite3
    import pandas as pd
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    P = lambda *a: os.path.join(root, *a)  # noqa: E731
    fam = []
    def add(family, name, kind, n, unit, why):
        fam.append(dict(family=family, source=name, format=kind, records=int(n), unit=unit, why=why))
    org = glob.glob(P("data/gold/org_current_*.parquet"))
    if org:
        add("Structured", "Synthetic HR roster", "parquet", len(pd.read_parquet(org[0], columns=["employee_id"])), "employees", "who reports to whom")
    con = glob.glob(P("data/gold/contingent_*.parquet"))
    if con:
        add("Structured", "Contingent workers", "parquet", len(pd.read_parquet(con[0], columns=["worker_id"])), "workers", "hidden span")
    for f in sorted(glob.glob(P("data/silver/*.parquet"))):
        add("Structured", "Public dataset: " + os.path.basename(f)[:-8], "parquet", len(pd.read_parquet(f).index), "rows", "calibration")
    db = sqlite3.connect(P("data/app.db"))
    for t, why in [("connector_events", "change events"), ("ingestions", "uploaded documents"), ("versions", "scenario versions"), ("audit", "who did what")]:
        try:
            add("Semi-structured", f"{t} (JSON in SQLite)", "json", db.execute(f"select count(*) from {t}").fetchone()[0], "records", why)
        except Exception:
            pass
    fx = glob.glob(P("data/fixtures/live_change/*"))
    add("Unstructured", "Policy / board documents", "txt, docx, pdf, xlsx, csv", len(fx), "documents", "new information")
    pub = [f for f in glob.glob(P("data/bronze/public/**/*"), recursive=True) if os.path.isfile(f)]
    add("Unstructured", "Public filings & research", "html, pdf, txt", len(pub), "files", "fact base")
    return dict(families=fam, totals={k: sum(x["records"] for x in fam if x["family"] == k) for k in ("Structured", "Semi-structured", "Unstructured")},
                pipeline=["Land (bronze)", "Clean & type (silver)", "Resolve & model (gold)", "Quality checks", "Engine", "Dashboard + copilot"],
                note="All records are synthetic or public. No live bank system is connected.")
