"""FastAPI backend for the Simplify 2027 decision platform.

Run:  uvicorn app.api:app --port 8027    (from the simplify2027 folder)
All data is synthetic or public. No credentials are read or returned by any endpoint.
"""
from __future__ import annotations

import json
import re
import os
import time
from functools import lru_cache

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from simplify import (assistant as AS, assumptions as A, calc_registry as CR, connectors as C, decisions as DC,
                      engine as E, evidence as EV, lake, llm, ml, roadmap as RM, service as S)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATIC = os.path.join(ROOT, "app", "static")
BENCH = os.path.join(ROOT, "data", "benchmarks")
app = FastAPI(title="Simplify 2027 Decision Platform", version=E.MODEL_VERSION)


def _default(o):
    import numpy as np
    if isinstance(o, np.integer):
        return int(o)
    if isinstance(o, np.floating):
        return None if np.isnan(o) else float(o)
    if isinstance(o, np.bool_):
        return bool(o)
    if isinstance(o, (set, frozenset)):
        return sorted(o)
    return str(o)


def _j(o):
    txt = json.dumps(E._jsonable(o), default=_default).replace("NaN", "null").replace("-Infinity", "null").replace("Infinity", "null")
    return JSONResponse(json.loads(txt))


def _summary(ov: dict | None) -> dict:
    return S.run(ov or None, save=False)[1].summary


def _role(x_role: str | None) -> str:
    return x_role if x_role in C.ROLES else "people_analytics"


def _need(role: str, perm: str):
    if not C.authorise(role, perm):
        S.audit("denied", f"{role} lacks {perm}")
        raise HTTPException(403, f"role '{role}' lacks permission '{perm}'")


# ----------------------------------------------------------------------------- models
class RunReq(BaseModel):
    overrides: dict = {}
    name: str | None = None


class ChatReq(BaseModel):
    question: str
    overrides: dict = {}
    provider: str | None = None
    page: str | None = None


class MitReq(BaseModel):
    overrides: dict = {}
    lever: str


# what "explain this page" means on each page: the chat is page-aware, the page never computes on its own
PAGE_Q = {
    "ask": "Does the plan meet the mandate?", "war": "Which option should we choose and why?", "twin": "How do layers change in the future state?",
    "whatif": "What changes in this scenario?", "newinfo": "What happens if new information arrives?", "challenge": "Challenge this strategy",
    "finance": "Explain the savings bridge", "people": "How many people are affected and how?", "exceptions": "What does exempting IRM from the cost target cost us?",
    "feas": "Can we finish by 31 Dec 2027?", "evidence": "Which facts are unresolved?", "data": "Is the attrition model fair enough to use?",
    "qwen": "How is the assistant evaluated?", "present": "Does the plan meet the mandate?", "roadmap": "What would an enterprise rollout need?",
    "radar": "What are the biggest bottlenecks?",
}
PAGE_GENERIC = re.compile(r"^\s*(explain|summari[sz]e|walk me through|what am i (looking at|seeing)|what does (this|it) (show|mean))( this| the)?( page| view| chart| screen)?\s*\??\s*$", re.I)


class NewInfoReq(BaseModel):
    text: str
    overrides: dict
    base_overrides: dict = {}


class CompareReq(BaseModel):
    a: dict = {}
    b: dict = {}


# ----------------------------------------------------------------------------- meta
@app.get("/api/meta")
def meta():
    prov = llm.choose()
    return _j(dict(
        model_version=E.MODEL_VERSION, param_version=A.PARAM_VERSION, synthetic=True,
        units=[dict(key=u[0], label=u[1], owner=u[2], segment=u[3], share=u[4], max_depth=u[5]) for u in A.UNITS],
        params=A.default_params(), register=A.register_rows(), suggested=AS.SUGGESTED,
        provider=dict(active=prov.name, model=prov.model, ollama_host=os.environ.get("OLLAMA_HOST", "http://localhost:11434"),
                      external_llm_allowed=os.environ.get("SIMPLIFY_ALLOW_EXTERNAL_LLM") == "1"),
        war_room=[{k: v for k, v in s.items() if k != "options"} | dict(options=[dict(key=o["key"], name=o["name"]) for o in s["options"]]) for s in DC.WAR_ROOM],
        exceptions=DC.EXCEPTIONS, criteria=DC.CRITERIA, weights=DC.DEFAULT_WEIGHTS, stakeholders=DC.STAKEHOLDERS,
        disclosure="Synthetic workforce calibrated to public filings and the case fact sheet. Leadership positions are the case's fictional positions. No real employee data."))


# ----------------------------------------------------------------------------- scenarios
@app.post("/api/run")
def run(req: RunReq, x_role: str | None = Header(None)):
    role = _role(x_role)
    _need(role, "run:scenario")
    t0 = time.time()
    sid, r = S.run(req.overrides or None, name=req.name)
    s = dict(r.summary)
    return _j(dict(scenario_id=sid, summary=s, provenance=S.provenance(req.overrides or {}), runtime_sec=round(time.time() - t0, 2)))


@app.get("/api/scenarios")
def scenarios():
    return _j(S.list_saved())


@app.get("/api/scenario/{sid}")
def scenario(sid: str):
    d = S.get_saved(sid)
    if not d:
        raise HTTPException(404, "unknown scenario")
    return _j(d)


@app.post("/api/compare")
def compare(req: CompareReq):
    a, b = _summary(req.a), _summary(req.b)
    return _j(dict(diff=S.diff(a, b), a_hash=a["scenario_hash"], b_hash=b["scenario_hash"]))


@app.get("/api/twin")
def twin(overrides: str = "{}"):
    s = _summary(json.loads(overrides))
    return _j(dict(twin=s["twin"], units=s["units"], scenario_hash=s["scenario_hash"], synthetic=True))


# ----------------------------------------------------------------------------- decisions
_wr_cache: dict = {}


@app.get("/api/warroom/{scn}")
def war_room(scn: str, weights: str = ""):
    w = json.loads(weights) if weights else None
    key = scn
    if key not in _wr_cache:
        _wr_cache[key] = S.war_room(scn)
    base = _wr_cache[key]
    if w:
        base = dict(base, ranking=DC.rank(base["options"], w))
    return _j(base)


@app.get("/api/feasibility")
def feasibility(delay: int = 0):
    return _j(DC.feasibility(delay))


@app.post("/api/ledger")
def ledger(req: RunReq, planned_roles: int = 14000):
    return _j(DC.savings_ledger(_summary(req.overrides), planned_roles))


@app.post("/api/governance")
def governance(req: RunReq):
    return _j(DC.governance(_summary(req.overrides)))


@app.post("/api/newinfo")
def newinfo(req: NewInfoReq):
    return _j(S.new_information(req.text, req.overrides, req.base_overrides))


@app.get("/api/newinfo")
def newinfo_list():
    return _j(S.list_newinfo())


@app.post("/api/decision")
async def decision(request: Request):
    rec = await request.json()
    return _j(S.save_decision(rec))


@app.get("/api/decisions")
def decisions():
    return _j(S.list_decisions())


# ----------------------------------------------------------------------------- assistant
@app.post("/api/chat")
def chat(req: ChatReq):
    q = req.question
    if req.page and PAGE_GENERIC.match(q):
        q = PAGE_Q.get(req.page, q)
    r = AS.answer(q, _summary, provider=req.provider, overrides=req.overrides)
    r["asked_as"] = q
    r["page"] = req.page
    S.audit("chat", json.dumps(dict(q=req.question[:200], intent=r["intent"], provider=r.get("provider"))))
    return _j(r)


# ----------------------------------------------------------------------------- bottleneck radar
@app.get("/api/bottlenecks")
def bottlenecks(overrides: str = "{}"):
    from simplify import bottleneck as BN
    return _j(BN.report(_summary(json.loads(overrides))))


@app.post("/api/bottlenecks/simulate")
def bn_simulate(req: MitReq):
    from simplify import bottleneck as BN
    return _j(BN.simulate_mitigation(_summary, req.overrides, req.lever))


@app.get("/api/bottlenecks/stress/{key}")
def bn_stress(key: str, overrides: str = "{}"):
    from simplify import bottleneck as BN
    if key not in BN.STRESS:
        raise HTTPException(404, "unknown stress test")
    return _j(BN.stress_test(_summary, key, json.loads(overrides)))


@app.get("/api/bottlenecks/library")
def bn_library():
    from simplify import bottleneck as BN
    return _j(dict(mitigations=BN.MITIGATIONS, simulatable=sorted(BN.SIMULATABLE), whatifs=sorted(BN.WHATIF_LIBRARY),
                   stress={k: v[0] for k, v in BN.STRESS.items()}, edges=BN.EDGES))


# ----------------------------------------------------------------------------- evidence
@lru_cache(maxsize=1)
def _usage():
    """Where each fact / assumption id is used (calc registry inputs + assistant citations)."""
    use: dict = {}
    for c in CR.CALCS:
        for i in c["inputs"]:
            use.setdefault(i.split(" ")[0], []).append(c["id"])
    return use


@app.get("/api/evidence")
def evidence():
    return _j(dict(facts=EV.FACTS, assumptions=A.register_rows(), calcs=CR.CALCS, prices=EV.MODEL_PRICES, access_date=EV.ACCESS_DATE))


@app.get("/api/fact/{fid}")
def fact_page(fid: str):
    f = EV.facts_by_id().get(fid)
    a = A._BY_ID.get(fid)
    c = CR.by_id().get(fid)
    if not (f or a or c):
        raise HTTPException(404, "unknown id")
    kind = "fact" if f else "assumption" if a else "calculation"
    item = f or a or c
    lineage = []
    if f:
        lineage = [dict(step="Source document", detail=f"{f.get('source_title')} - {f.get('publisher', '')}", url=f.get("url")),
                   dict(step="Location", detail=f.get("location")), dict(step="Accessed", detail=f.get("access_date", EV.ACCESS_DATE)),
                   dict(step="Status", detail=f["status"])]
    elif a:
        lineage = [dict(step="Register tag", detail=a["tag"]), dict(step="Basis", detail=a["source"]),
                   dict(step="Sensitivity", detail=a["sensitivity"]), dict(step="Editable in What-if", detail=str(a.get("editable")))]
    else:
        lineage = [dict(step="Formula", detail=c["formula"]), dict(step="Inputs", detail=", ".join(c["inputs"])),
                   dict(step="Python function", detail=f"simplify/{c['function'].split('.')[0]}.py :: {c['function'].split('.')[-1]}"),
                   dict(step="Test", detail=c["test"])]
    return _j(dict(id=fid, kind=kind, item=item, lineage=lineage, used_by=_usage().get(fid, [])))


# ----------------------------------------------------------------------------- data, ML, connectors
@app.get("/api/lake")
def lake_catalog():
    return _j(lake.build())


@app.get("/api/ml")
def ml_registry():
    return _j(ml.load_registry())


@app.get("/api/connectors")
def connectors(x_role: str | None = Header(None)):
    role = _role(x_role)
    _need(role, "read:lineage")
    return _j(dict(health=C.health(), entity_resolution=C.entity_resolution(), jira=C.jira_analytics(),
                   rbac=C.ROLES, mode="SYNTHETIC - no live integration, no real enterprise data"))


@app.get("/api/benchmark")
def benchmark():
    out = {}
    for f in ("qwen_50_questions.json", "qwen_baseline_results.json", "qwen_optimized_results.json", "qwen_comparison.json"):
        p = os.path.join(BENCH, f)
        out[f.replace(".json", "")] = json.load(open(p)) if os.path.exists(p) else None
    return _j(out)


@app.get("/api/roadmap")
def roadmap():
    return _j(RM.config())


@app.get("/api/audit")
def audit_log(x_role: str | None = Header(None), limit: int = 100):
    role = _role(x_role)
    _need(role, "read:lineage")
    c = S._db()
    return _j([dict(zip(["ts", "actor", "action", "detail"], r)) for r in c.execute("select * from audit order by ts desc limit ?", (limit,))])


@app.get("/api/export/{name}")
def export(name: str):
    safe = os.path.basename(name)
    p = os.path.join(S.EXPORT, safe)
    if not os.path.exists(p):
        raise HTTPException(404, "not exported yet - run `python -m simplify.cli export`")
    return FileResponse(p, filename=safe)


app.mount("/vendor", StaticFiles(directory=os.path.join(STATIC, "vendor")), name="vendor")


@app.get("/")
def index():
    return FileResponse(os.path.join(STATIC, "index.html"))


@app.get("/{path}")
def static(path: str):
    p = os.path.join(STATIC, os.path.basename(path))
    if os.path.exists(p):
        return FileResponse(p)
    raise HTTPException(404)
