"""Assignment compliance: fact base audit, research checklist, current-state analysis, graph checks,
required CSV exports, reproducibility check, assignment requirement matrix and submission artefacts."""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import os
from pathlib import Path

import networkx as nx
import numpy as np
import pandas as pd

from . import assumptions as A, baseline as B, calc_registry as CR, evidence as EV, generate as G, service as S

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "outputs"
SUB = ROOT / "docs" / "submission"
AUD = ROOT / "docs" / "audit"

# ============================================================================ fact base
RQ = {
    1: ("Workforce headcount and historical trend", ["F01", "F02", "F03", "F20"]),
    2: ("Geographic workforce distribution", ["F03", "U02", "U05"]),
    3: ("Operating segments and OpCo structure", ["F05", "F06", "F13"]),
    4: ("Latest available EEO-1 information", ["F29", "F04", "U01"]),
    5: ("Median employee compensation proxy", ["F14", "F15"]),
    6: ("Expense and segment trends", ["F07", "F08", "F09", "F10", "F11", "F12"]),
    7: ("Executive statements on headcount, efficiency and AI", ["F16", "F17", "F18", "F19", "F20"]),
    8: ("Titles, officers and actual people managers", ["U04", "D-OFFICERS"]),
    9: ("Workforce reduction and restructuring rules", ["F21", "F22", "F23", "F24", "F25", "F26", "F27", "F28", "U06", "U07"]),
}
CAVEATS = {
    "F04": "Workforce composition from the 10-K; NOT the EEO-1 report (EEO-1 covers US employees of filing establishments only).",
    "F14": "Median employee total compensation (pay-ratio proxy); not average compensation and not manager pay.",
    "F03": "~205,000 at 31 Dec 2025 (10-K) differs from period-end headcount 194,369 at 30 Sep 2026 (F01): different dates.",
    "F20": "Secondary news report; not a primary disclosure.",
    "U04": "Titles (VP, officer) are not people-manager status; no public source links them.",
}


def _class(f):
    return {"VERIFIED": "RESEARCHED", "SECONDARY": "RESEARCHED", "UNRESOLVED": "NOT VALIDATED"}.get(f["status"], "NOT VALIDATED")


def _reliab(f):
    if f["status"] == "UNRESOLVED":
        return "n/a"
    if f["status"] == "SECONDARY":
        return "Medium (secondary)"
    return "High (primary filing / statute)"


def facts_table() -> list[dict]:
    rows = []
    for f in EV.FACTS:
        rqs = [k for k, (_, ids) in RQ.items() if f["fact_id"] in ids]
        rows.append(dict(fact_id=f["fact_id"], research_questions=rqs, topic=f["topic"], claim=f["claim"], value=f["value"], units=f["units"],
                         reporting_period=f["as_of_period"], supporting_location=f["location"], source_title=f["source_title"], publisher=f["publisher"],
                         url=f["url"], publication_date=f["publication_date"], retrieval_date=f["access_date"], status=f["status"],
                         classification=_class(f), reliability=_reliab(f), segment="Firm-wide" if f["topic"] not in ("segments",) else "By segment",
                         caveat=CAVEATS.get(f["fact_id"], ""), notes=f["notes"]))
    return rows


def research_checklist() -> list[dict]:
    by = {f["fact_id"]: f for f in EV.FACTS}
    out = []
    for k, (q, ids) in RQ.items():
        ver = [i for i in ids if i in by and by[i]["status"] in ("VERIFIED", "SECONDARY")]
        unres = [i for i in ids if i in by and by[i]["status"] == "UNRESOLVED"]
        derived = [i for i in ids if i not in by]
        st = "ANSWERED" if ver and not unres else ("PARTIAL" if ver or derived else "NOT VALIDATED")
        out.append(dict(rq=k, question=q, status=st, verified=ver, unresolved=unres, derived=derived,
                        gap="; ".join(by[i]["claim"][:90] for i in unres) if unres else ""))
    return out


# ============================================================================ current state + graph checks
def graph_checks(df: pd.DataFrame) -> dict:
    ids = set(df.employee_id)
    mid = df.manager_id.fillna("")
    roots = df[mid == ""]
    invalid = df[(mid != "") & ~mid.isin(ids)]
    g = nx.DiGraph(list(zip(mid[mid != ""], df.employee_id[mid != ""])))
    cycles = not nx.is_directed_acyclic_graph(g)
    reach = set(nx.descendants(g, roots.employee_id.iloc[0])) | {roots.employee_id.iloc[0]} if len(roots) == 1 else set()
    orphans = len(ids - reach)
    self_loops = int((df.employee_id == mid).sum())
    return dict(employees=len(df), roots=len(roots), invalid_manager_ids=len(invalid), cycles=cycles, orphans=orphans, self_loops=self_loops,
                ok=len(roots) == 1 and not len(invalid) and not cycles and orphans == 0 and self_loops == 0)


def current_state() -> dict:
    b = B.load()
    df, cont = b["df"], b["contingent"]
    x = df[df.in_scope]
    m = x[x.is_manager]
    sp = m.direct_reports.to_numpy()
    mc = m[m.employee_id != "E000000"]
    by_unit = x.groupby("unit").apply(lambda u: pd.Series(dict(employees=len(u), managers=int(u.is_manager.sum()),
                                                                avg_span=round(float(u[u.is_manager].direct_reports.mean()), 2) if u.is_manager.any() else 0,
                                                                median_span=float(u[u.is_manager].direct_reports.median()) if u.is_manager.any() else 0,
                                                                max_layer=int(u.layer.max()), below_layer7=int((u.layer > 7).sum()),
                                                                manager_cost_usd=float(u[u.is_manager & (u.employee_id != "E000000")].loaded_cost_usd.sum()))),
                                     include_groups=False).reset_index()
    sup = cont.groupby("supervisor_id").size() if "supervisor_id" in cont.columns else pd.Series(dtype=int)
    return dict(
        scope=f"in-scope employees (Audit excluded per case): {len(x):,} of {len(df):,}",
        employees=len(x), managers=len(m), non_managers=len(x) - len(m), manager_share=len(m) / len(x),
        avg_span=float(sp.mean()), median_span=float(np.median(sp)), share_below6=float((sp < 6).mean()), managers_below6=int((sp < 6).sum()),
        span_denominator="sum(direct reports of in-scope managers) / count(in-scope managers); contingent workers excluded",
        max_layer=int(x.layer.max()), median_layer=float(x.layer.median()), employees_below_layer7=int((x.layer > 7).sum()),
        layer_definition="CEO = layer 1; Operating Committee = layer 2; layer = number of reporting steps from the CEO + 1 along manager_id",
        layer_distribution=x.layer.value_counts().sort_index().to_dict(), span_distribution=pd.Series(sp).value_counts().sort_index().to_dict(),
        manager_cost_usd=float(mc.loaded_cost_usd.sum()), manager_cost_definition="loaded cost = total comp x (1 + 30% load) for in-scope managers, CEO excluded",
        manager_median_comp=float(mc.total_comp_usd.median()),
        contingent=dict(total=len(cont), supervised_by_employees=int(sup.sum()) if len(sup) else None, managers_with_contingent=int(len(sup)) if len(sup) else None),
        by_unit=by_unit.to_dict("records"), graph=graph_checks(df))


# ============================================================================ required CSV exports
REQUIRED = ["synthetic_employees.csv", "synthetic_managers.csv", "reporting_relationships.csv", "business_unit_summary.csv",
            "layer_distribution.csv", "span_distribution.csv"]


def export_required(overrides: dict | None = None) -> dict:
    OUT.mkdir(exist_ok=True)
    b = B.load()
    df = b["df"]
    _, r = S.run(overrides or {}, save=False)
    fut = r.future_df
    cols = ["employee_id", "manager_id", "unit", "job_family", "country", "us_state", "site_id", "corporate_title", "is_officer", "layer", "direct_reports",
            "is_manager", "tenure_years", "performance", "critical_skill", "total_comp_usd", "loaded_cost_usd", "in_scope", "synthetic"]
    emp = df[cols].copy()
    emp["role_classification"] = np.where(emp.is_manager, "people manager", "individual contributor")
    emp.to_csv(OUT / "synthetic_employees.csv", index=False)
    emp[emp.is_manager].to_csv(OUT / "synthetic_managers.csv", index=False)
    rel = pd.concat([df[["employee_id", "manager_id"]].assign(state="current"), fut[["employee_id", "manager_id"]].assign(state="future")])
    rel.to_csv(OUT / "reporting_relationships.csv", index=False)
    cs = pd.DataFrame(current_state()["by_unit"])
    fu = pd.DataFrame(r.summary["units"])[["unit", "M", "eliminated", "exits", "redeployed", "future_avg_span", "future_max_layer", "future_mgr_cost"]]
    cs.merge(fu, on="unit", how="left").to_csv(OUT / "business_unit_summary.csv", index=False)
    ld = r.summary["layer_dist"]
    pd.DataFrame(dict(layer=sorted({int(k) for k in ld["baseline"]} | {int(k) for k in ld["future"]}))).assign(
        current=lambda d: d.layer.map(lambda k: ld["baseline"].get(k, ld["baseline"].get(str(k), 0))),
        future=lambda d: d.layer.map(lambda k: ld["future"].get(k, ld["future"].get(str(k), 0)))).to_csv(OUT / "layer_distribution.csv", index=False)
    sh = r.summary["span_hist"]
    keys = sorted({int(k) for k in sh["baseline"]} | {int(k) for k in sh["future"]})
    pd.DataFrame(dict(direct_reports=keys, current_managers=[sh["baseline"].get(k, sh["baseline"].get(str(k), 0)) for k in keys],
                      future_managers=[sh["future"].get(k, sh["future"].get(str(k), 0)) for k in keys])).to_csv(OUT / "span_distribution.csv", index=False)
    b["contingent"].to_csv(OUT / "contingent_workers.csv", index=False)
    pd.DataFrame(facts_table()).to_csv(OUT / "fact_base.csv", index=False)
    return dict(files={f: (OUT / f).stat().st_size for f in REQUIRED}, scenario=r.summary["scenario_hash"])


# ============================================================================ reproducibility
def _h(obj) -> str:
    return hashlib.sha256(json.dumps(obj, sort_keys=True, default=str).encode()).hexdigest()[:16]


def repeat_run(headcount: int | None = None, seed: int = 2027) -> dict:
    """Regenerate the full org twice from scratch with the same seed and compare record-level hashes."""
    headcount = headcount or A.get("R-HC")
    hs = []
    for _ in range(2):
        t = G.build_tree(headcount, seed)
        d = G.attributes(t, seed)
        hs.append(hashlib.sha256(pd.util.hash_pandas_object(d[["employee_id", "manager_id", "unit", "total_comp_usd"]], index=False).values.tobytes()).hexdigest()[:16])
    t3 = G.build_tree(headcount, seed + 1)
    d3 = G.attributes(t3, seed + 1)
    h3 = hashlib.sha256(pd.util.hash_pandas_object(d3[["employee_id", "manager_id", "unit", "total_comp_usd"]], index=False).values.tobytes()).hexdigest()[:16]
    return dict(headcount=headcount, seed=seed, run1=hs[0], run2=hs[1], identical=hs[0] == hs[1], other_seed=h3, differs_with_other_seed=h3 != hs[0])


def scenario_repeat(overrides: dict | None = None) -> dict:
    from . import engine as E
    a = E.run(overrides, monte_carlo=True)
    b = E.run(overrides, monte_carlo=True)
    keys = lambda s: dict(fin=s["finance"], people={k: v for k, v in s["people"].items() if k != "redeploy_info"}, comp=s["compliance"], mc=s["monte_carlo"]["npv"])
    return dict(identical=_h(keys(a.summary)) == _h(keys(b.summary)), hash=_h(keys(a.summary)),
                future_graph_identical=a.future_df[["employee_id", "manager_id"]].equals(b.future_df[["employee_id", "manager_id"]]))


# ============================================================================ assumption register (submission format)
MANDATE_OF = {"org": "M1, M2, M3", "mandate": "M1-M5", "cost": "M4", "finance": "M4, M5", "ai": "M4", "people": "M4, M5"}
CLASS = {"Given": "GIVEN", "Researched": "RESEARCHED", "Derived": "DERIVED", "Assumed": "ASSUMED", "Policy": "ASSUMED"}


def assumption_register() -> list[dict]:
    uses = {}
    for c in CR.CALCS:
        for i in c["inputs"]:
            uses.setdefault(i.split(" ")[0], []).append(c["id"])
    out = []
    for a in A.ASSUMPTIONS:
        out.append(dict(assumption_id=a["id"], description=a["name"], classification=CLASS.get(a["tag"], a["tag"].upper()), value=json.dumps(a["value"]) if isinstance(a["value"], (dict, list)) else a["value"],
                        unit=a.get("unit", ""), source_or_rationale=a["source"], owner="People Analytics Lead (proposed)", affected_calculations=", ".join(uses.get(a["id"], [])),
                        related_mandates=MANDATE_OF.get(a.get("group", ""), ""), sensitivity=a.get("sensitivity", ""), confidence={"Given": "High", "Researched": "High", "Derived": "Medium"}.get(a["tag"], "Low"),
                        validation_status="Verified against source" if a["tag"] in ("Researched", "Given") else ("Derived from verified facts" if a["tag"] == "Derived" else "NOT VALIDATED - assumption"),
                        min=a.get("lo"), max=a.get("hi"), version=A.PARAM_VERSION, change_history="initial register; scenario changes are stored as versions, never edits"))
    return out


def write_register():
    SUB.mkdir(parents=True, exist_ok=True)
    df = pd.DataFrame(assumption_register())
    df.to_csv(SUB / "ASSUMPTION_REGISTER.csv", index=False)
    return len(df)
