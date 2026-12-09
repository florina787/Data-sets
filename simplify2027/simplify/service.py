"""Application service: scenario store (SQLite), cache, War Room, New Information
Mode, comparisons and exports. The API and the report generators both call this
module, so every page and every document shows the same numbers."""
from __future__ import annotations
import datetime as dt, json, os, sqlite3, threading, uuid
from collections import OrderedDict
import numpy as np
import pandas as pd
from . import engine as E, decisions as DC, assumptions as A, baseline as B, ai_econ as AI, evidence as EV

DB = os.path.join(B.DATA, "app.db")
EXPORT = os.path.join(os.path.dirname(B.DATA), "outputs")
_lock = threading.RLock()
_cache: "OrderedDict[str, E.Result]" = OrderedDict()


def _db():
    os.makedirs(B.DATA, exist_ok=True)
    c = sqlite3.connect(DB, check_same_thread=False)
    c.execute("""create table if not exists scenarios(id text primary key, name text, owner text, created text,
                 baseline_id text, param_version text, model_version text, params_hash text, overrides text, summary text)""")
    c.execute("create table if not exists newinfo(id text primary key, created text, text text, overrides text, before_id text, after_id text, note text)")
    c.execute("create table if not exists decisions(id text primary key, created text, record text)")
    c.execute("create table if not exists audit(ts text, actor text, action text, detail text)")
    return c


def audit(action: str, detail: str, actor: str = "local-user"):
    with _lock:
        c = _db(); c.execute("insert into audit values(?,?,?,?)", (dt.datetime.utcnow().isoformat(), actor, action, detail[:2000])); c.commit()


def run(overrides: dict | None = None, name: str | None = None, owner: str = "local-user", save: bool = True) -> tuple[str, E.Result]:
    p = E.merge_params(overrides)
    h = E.params_hash(p)
    with _lock:
        if h in _cache:
            _cache.move_to_end(h)
            res = _cache[h]
        else:
            res = E.run(overrides)
            _cache[h] = res
            while len(_cache) > 12:
                _cache.popitem(last=False)
    sid = f"SC-{h}"
    if save:
        with _lock:
            c = _db()
            c.execute("insert or ignore into scenarios values(?,?,?,?,?,?,?,?,?,?)",
                      (sid, name or sid, owner, dt.datetime.utcnow().isoformat(timespec="seconds"), res.summary["baseline_id"],
                       A.PARAM_VERSION, E.MODEL_VERSION, h, json.dumps(overrides or {}, default=str), json.dumps(res.summary)))
            if name:
                c.execute("update scenarios set name=? where id=?", (name, sid))
            c.commit()
        audit("run_scenario", json.dumps(dict(id=sid, overrides=overrides or {}), default=str))
    return sid, res


def get_saved(sid: str) -> dict | None:
    c = _db()
    r = c.execute("select id,name,owner,created,baseline_id,param_version,model_version,overrides,summary from scenarios where id=?", (sid,)).fetchone()
    if not r:
        return None
    keys = ["id", "name", "owner", "created", "baseline_id", "param_version", "model_version", "overrides", "summary"]
    d = dict(zip(keys, r)); d["overrides"] = json.loads(d["overrides"]); d["summary"] = json.loads(d["summary"])
    return d


def list_saved() -> list[dict]:
    c = _db()
    return [dict(id=r[0], name=r[1], owner=r[2], created=r[3], baseline_id=r[4], param_version=r[5], model_version=r[6], overrides=json.loads(r[7]))
            for r in c.execute("select id,name,owner,created,baseline_id,param_version,model_version,overrides from scenarios order by created desc")]


def provenance(overrides: dict) -> list[dict]:
    """Which inputs differ from the register, with their tag."""
    defaults = A.default_params()
    tags = {a["id"]: a for a in A.ASSUMPTIONS}
    key2id = {"headcount": "R-HC", "median_comp": "R-MED", "mgr_comp_multiple": "G-COMPX", "load": "G-LOAD", "max_layer": "M-LAYER",
              "min_span": "M-MINSPAN", "avg_span_target": "M-AVGSPAN", "cost_target": "M-COST", "redeploy_rate": "G-REDEP",
              "att_mgr": "G-ATT-M", "att_ic": "G-ATT-I", "top_mult": "G-ATT-X", "ai_adoption": "A-AI-01", "max_unit_cut": "A-CUT"}
    out = []
    for k, v in (overrides or {}).items():
        aid = key2id.get(k)
        out.append(dict(param=k, value=v, default=defaults.get(k), register_id=aid, register_tag=tags[aid]["tag"] if aid else "Scenario input"))
    return out


# ------------------------------------------------------------------ comparisons
HEAD = [("Manager cost reduction", lambda s: s["manager_cost"]["reduction_pct"], "pct"),
        ("Managers (in scope)", lambda s: s["future"]["managers"], "int"),
        ("Average span", lambda s: s["future"]["avg_span"], "f2"),
        ("Max layer", lambda s: s["future"]["max_layer"], "int"),
        ("Managers below min span", lambda s: s["future"]["managers_below_6"], "int"),
        ("Displaced managers", lambda s: s["people"]["displaced"], "int"),
        ("Redeployed", lambda s: s["people"]["redeployed"], "int"),
        ("Involuntary exits", lambda s: s["people"]["involuntary_exits"], "int"),
        ("Employees reassigned", lambda s: s["people"]["reassigned"], "int"),
        ("Run-rate cash savings Dec 2027", lambda s: s["finance"]["run_rate_cash_dec2027"], "usd"),
        ("2027 in-year net benefit", lambda s: s["finance"]["in_year_2027_net"], "usd"),
        ("One-time cost", lambda s: s["finance"]["one_time_cost"], "usd"),
        ("AI run cost (annual)", lambda s: s["ai"]["cost_year"], "usd"),
        ("5-yr NPV", lambda s: s["finance"]["npv_5yr"], "usd"),
        ("Mandates met (of 5)", lambda s: sum(c["met"] for c in s["compliance"]), "int"),
        ("High risk flags", lambda s: sum(r["level"] == "High" for r in s["risks"]), "int")]


def diff(a: dict, b: dict) -> dict:
    rows = []
    for name, f, fmt in HEAD:
        va, vb = f(a), f(b)
        rows.append(dict(metric=name, a=va, b=vb, delta=vb - va, pct=(vb - va) / abs(va) if va else None, fmt=fmt))
    ca = {c["id"]: c["met"] for c in a["compliance"]}
    cb = {c["id"]: c["met"] for c in b["compliance"]}
    newly_violated = [k for k in cb if ca.get(k) and not cb[k]]
    newly_met = [k for k in cb if not ca.get(k) and cb[k]]
    ra = {r["risk"] for r in a["risks"]}
    new_risks = [r for r in b["risks"] if r["risk"] not in ra]
    return dict(rows=rows, newly_violated=newly_violated, newly_met=newly_met, new_risks=new_risks)


# ------------------------------------------------------------------ war room
def war_room(scn_id: str, weights: dict | None = None) -> dict:
    scn = next(x for x in DC.WAR_ROOM if x["id"] == scn_id)
    _, base = run({}, save=False)
    opts = []
    if scn["kind"] in ("engine",):
        for o in scn["options"]:
            if o["params"] == "status_quo":
                m = DC.status_quo_metrics(base.summary); m["reassigned"] = 0
                opts.append(dict(key=o["key"], name=o["name"], metrics=m, scenario_id=None, stakeholders=DC.stakeholder_view(o["name"], None, m),
                                 compliance=[dict(id=f"M{i}", met=False) for i in range(1, 6)]))
                continue
            if o["params"] == "attrition_only":
                ao = DC.attrition_only(base.summary, base.summary["params"])
                m = DC.option_metrics(base.summary)
                frac = ao["share_by_dec2027"]
                m.update(exits=0, net_2027=m["net_2027"] * frac, npv=m["npv"] * 0.55, run_rate=m["run_rate"] * frac,
                         mandates_met=sum(c["met"] for c in base.summary["compliance"] if c["id"] in ("M1", "M2", "M3")), risk=m["risk"] + 1)
                opts.append(dict(key=o["key"], name=o["name"], metrics=m, scenario_id=None, detail=ao,
                                 basis="Same structural design as option A; roles close only through voluntary attrition (7%/yr). NPV scaled for slower realisation (assumed).",
                                 stakeholders=DC.stakeholder_view(o["name"], base.summary, m), compliance=base.summary["compliance"][:3] + [dict(id="M4", met=False), dict(id="M5", met=False)]))
                continue
            sid, r = run(o["params"], name=f"{scn_id}-{o['key']}: {o['name']}")
            m = DC.option_metrics(r.summary)
            opts.append(dict(key=o["key"], name=o["name"], params=o["params"], metrics=m, scenario_id=sid,
                             compliance=r.summary["compliance"], stakeholders=DC.stakeholder_view(o["name"], r.summary, m),
                             risks=r.summary["risks"], bridge=r.summary["bridge"]))
        ranking = DC.rank(opts, weights)
    else:
        p0 = A.default_params()
        _, rb = run({}, save=False)
        df = B.load()["df"]
        for o in scn["options"]:
            p = E.merge_params(o["params"])
            econ = AI.economics(df, p)
            t = econ["table"]
            cap = float(t.capacity_fte.sum()); cost = float(t.ai_cost_year.sum())
            value = float((t.capacity_fte * t.cost).sum())
            infra = 0.0
            if o["params"].get("ai_model") == "qwen-local" or o["params"].get("routing") == "hybrid":
                infra = p["qwen"]["capex"] / p["qwen"]["life_years"] * 20  # 20 servers assumed for enterprise volume
            m = dict(capacity_fte=cap, ai_cost=cost + infra, capacity_value_not_cash=value, token_cost=float(t.token_cost_year.sum()),
                     users=float(t.users.sum()), net_value_if_converted=value * p["ai_capacity_to_cash"] - cost - infra,
                     npv=(value * p["ai_capacity_to_cash"] - cost - infra) * 3.0, net_2027=(value * p["ai_capacity_to_cash"] - cost - infra) * 0.5,
                     mandates_met=0, exits=0, risk=1 if o["params"].get("ai_review_share", 0.2) < 0.15 else 0, reassigned=0)
            opts.append(dict(key=o["key"], name=o["name"], params=o["params"], metrics=m, scenario_id=None,
                             basis="AI economics module (ai_econ.py): task library is ASSUMED; prices verified for Anthropic models; Qwen cost derived from assumed hardware."))
        ranking = DC.rank(opts, weights)
    return dict(scenario={k: v for k, v in scn.items() if k != "options"}, options=opts, ranking=ranking,
                stakeholder_positions=DC.STAKEHOLDERS, generated=dt.datetime.utcnow().isoformat(timespec="seconds"),
                note="Leadership positions are the case's fictional positions, not statements by Wells Fargo executives.")


# ------------------------------------------------------------------ new information mode
NEWINFO_MAP = [  # keyword -> (param, explanation)
    ("headcount", "headcount", "Total employees (R-HC)"), ("redeploy", "redeploy_rate", "Redeployment rate (G-REDEP)"),
    ("attrition", "att_mgr", "Manager attrition (G-ATT-M)"), ("span", "avg_span_target", "Average span target (M-AVGSPAN)"),
    ("layer", "max_layer", "Layer limit (M-LAYER)"), ("cost", "cost_target", "Cost target (M-COST)"),
    ("compensation", "mgr_comp_multiple", "Manager comp multiple (G-COMPX)"), ("ai", "ai_adoption", "AI adoption (A-AI-01)"),
    ("minimum", "min_span", "Minimum span (M-MINSPAN)"), ("severance", "severance", "Severance formula (A-FIN-03)"),
]


def new_information(text: str, overrides: dict, base_overrides: dict | None = None) -> dict:
    """Record new information, rerun, compare. The register itself is never edited."""
    before_id, before = run(base_overrides or {})
    merged = dict(base_overrides or {}); merged.update(overrides)
    after_id, after = run(merged, name=f"New info: {text[:60]}")
    d = diff(before.summary, after.summary)
    affected = [dict(param=k, value=v, register=next((e for kw, pk, e in NEWINFO_MAP if pk == k), "scenario input")) for k, v in overrides.items()]
    calcs = sorted({"ORG-01 layers", "ORG-02 spans", "OPT-01 MILP", "FIN-01..09 bridge", "FAIR-01 screen"} |
                   ({"AI-01..04"} if any(k.startswith("ai") for k in overrides) else set()))
    stable = [r["metric"] for r in d["rows"] if r["a"] == r["b"]]
    changed = [r for r in d["rows"] if r["a"] != r["b"]]
    nid = "NI-" + uuid.uuid4().hex[:8]
    with _lock:
        c = _db(); c.execute("insert into newinfo values(?,?,?,?,?,?,?)", (nid, dt.datetime.utcnow().isoformat(timespec="seconds"), text,
                                                                         json.dumps(overrides), before_id, after_id, "")); c.commit()
    rec_change = "Recommendation unchanged" if not d["newly_violated"] else f"Recommendation must be revisited: mandates {', '.join(d['newly_violated'])} no longer met"
    unresolved = ["Is the new information verified (source, date)?", "Does it change the baseline (re-calibrate) or only a scenario input?"]
    return dict(id=nid, text=text, affected_inputs=affected, affected_calculations=calcs, before_id=before_id, after_id=after_id,
                diff=d, stable=stable, changed=[r["metric"] for r in changed], recommendation_change=rec_change,
                unresolved=unresolved, before=before.summary["compliance"], after=after.summary["compliance"])


def list_newinfo():
    c = _db()
    return [dict(zip(["id", "created", "text", "overrides", "before_id", "after_id", "note"], r)) for r in c.execute("select * from newinfo order by created desc")]


def save_decision(record: dict) -> dict:
    did = "DEC-" + uuid.uuid4().hex[:6].upper()
    record = dict(record, decision_id=did, date=dt.date.today().isoformat())
    with _lock:
        c = _db(); c.execute("insert into decisions values(?,?,?)", (did, record["date"], json.dumps(record))); c.commit()
    audit("decision_record", did)
    return record


def list_decisions():
    c = _db()
    return [json.loads(r[0]) for r in c.execute("select record from decisions order by created desc")]


# ------------------------------------------------------------------ exports
def export_csvs(overrides: dict | None = None) -> dict:
    os.makedirs(EXPORT, exist_ok=True)
    sid, r = run(overrides or {})
    b = B.load()
    cur = b["df"].copy()
    cur.to_csv(os.path.join(EXPORT, "current_state.csv"), index=False)
    fut = r.future_df.drop(columns=["orig_manager"], errors="ignore")
    fut.to_csv(os.path.join(EXPORT, "future_state.csv"), index=False)
    r.exits_df.to_csv(os.path.join(EXPORT, "future_state_exits.csv"), index=False)
    b["contingent"].to_csv(os.path.join(EXPORT, "contingent_workers.csv"), index=False)
    cur[["employee_id", "manager_id"]].rename(columns={"employee_id": "target", "manager_id": "source"}).to_csv(os.path.join(EXPORT, "org_graph_current_edges.csv"), index=False)
    fut[["employee_id", "manager_id"]].rename(columns={"employee_id": "target", "manager_id": "source"}).to_csv(os.path.join(EXPORT, "org_graph_future_edges.csv"), index=False)
    with open(os.path.join(EXPORT, "scenario_config.json"), "w") as f:
        json.dump(dict(scenario_id=sid, baseline_id=r.summary["baseline_id"], param_version=A.PARAM_VERSION, model_version=E.MODEL_VERSION,
                       seed=r.summary["params"]["seed"], overrides=overrides or {}, params=r.summary["params"]), f, indent=1, default=str)
    with open(os.path.join(EXPORT, "scenario_results.json"), "w") as f:
        json.dump({k: v for k, v in r.summary.items() if k not in ("twin",)}, f, indent=1, default=str)
    r.cashflows.to_csv(os.path.join(EXPORT, "cashflows_monthly.csv"))
    pd.DataFrame(EV.FACTS).to_csv(os.path.join(EXPORT, "fact_base.csv"), index=False)
    pd.DataFrame(A.register_rows()).to_csv(os.path.join(EXPORT, "assumption_register.csv"), index=False)
    return dict(scenario_id=sid, folder=EXPORT, files=sorted(os.listdir(EXPORT)))
