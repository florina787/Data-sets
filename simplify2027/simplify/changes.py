"""Live Enterprise Change Simulation.

One piece of new information -> extraction -> human review -> immutable scenario version -> every engine reruns.

Three ingestion methods share one pipeline:
  A. manual document upload (PDF, DOCX, XLSX, CSV, TXT) - parsed as data, never executed
  B. simulated enterprise connectors (SharePoint library, HRIS, finance, Jira, AI telemetry, learning) - DEMO SIMULATION
  C. direct parameter injection
Extraction is deterministic (rules over sentences / cells). The language model never produces extracted values.
Nothing is applied without an approver; conflicting, uncertain or out-of-range items cannot be accepted silently.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import io
import json
import re
import time
import uuid
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

from . import assumptions as A, bottleneck as BN, connectors as C, service as S

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "ingest" / "raw"
FIX = ROOT / "data" / "fixtures" / "live_change"
MAX_BYTES = 5 * 1024 * 1024
ALLOWED = {".pdf": b"%PDF", ".docx": b"PK", ".xlsx": b"PK", ".csv": None, ".txt": None}
SYN = "SYNTHETIC DEMO DOCUMENT - fictional, created for the Simplify 2027 case; not a Wells Fargo document."


# ============================================================================ storage
def _db():
    c = S._db()
    c.executescript("""
    create table if not exists ingestions(id text primary key, ts text, method text, source text, filename text, sha256 text, bytes int,
        kind text, status text, items text, raw_path text, base_version text);
    create table if not exists versions(id text primary key, parent text, ts text, overrides text, scenario_id text, source text,
        ingestion text, accepted text, approver text, role text, reason text, status text, metrics text);
    create table if not exists connector_events(event_id text primary key, ts text, connector text, path text, ingestion text, status text);
    create table if not exists sync_history(id integer primary key autoincrement, ts text, connector text, kind text, detail text);
    """)
    return c


def _now():
    return dt.datetime.utcnow().isoformat(timespec="seconds") + "Z"


# ============================================================================ parameter catalogue (method C and extraction targets)
PARAMS = {
    "ai_delay_months": dict(label="AI adoption delay", unit="months", tag="Assumed", aid="A-DELAY", lo=0, hi=24, step=1, confirm=True,
                            calcs=["AI-02", "FIN-03", "FIN-08", "FIN-09", "FIN-11"]),
    "token_price_multiplier": dict(label="Token-price multiplier", unit="x", tag="Assumed", aid="A-DELAY", lo=0.25, hi=10, step=0.25, confirm=False,
                                   calcs=["AI-03", "AI-04", "FIN-07"]),
    "severance_multiplier": dict(label="Severance multiplier", unit="x", tag="Assumed", aid="A-FIN-03", lo=0.5, hi=3, step=0.05, confirm=True,
                                 calcs=["FIN-05", "FIN-08", "FIN-09", "FIN-11"]),
    "redeploy_rate": dict(label="Redeployment target", unit="share", tag="Given (history 35%)", aid="G-REDEP", lo=0, hi=0.9, step=0.05, confirm=True,
                          calcs=["PPL-02", "FIN-01", "FIN-05", "FAIR-01"]),
    "retention_budget_per_top_manager": dict(label="Critical-role retention award", unit="USD per kept top-rated manager", tag="Assumed", aid="A-RET-01",
                                             lo=0, hi=60000, step=5000, confirm=True, calcs=["PPL-01", "FIN-08"]),
    "training_capacity_per_month": dict(label="Training capacity", unit="learners per month", tag="Assumed", aid="A-TRAIN-CAP", lo=50, hi=2000, step=50,
                                        confirm=False, calcs=["BN-P3"]),
    "implementation_delay_weeks": dict(label="Operating Committee approval delay", unit="weeks", tag="Assumed", aid="A-DELAY", lo=0, hi=26, step=1,
                                       confirm=True, calcs=["DQ-02", "FIN-08", "FIN-09"]),
    "revenue_shift_pts": dict(label="Revenue growth change (all segments)", unit="percentage points", tag="Assumed", aid="A-REV", lo=-10, hi=10, step=0.5,
                              confirm=False, calcs=["REV"]),
    "start_date": dict(label="Transformation start date", unit="date", tag="Derived (-> delay weeks)", aid="A-DELAY", lo=None, hi=None, step=None,
                       confirm=True, calcs=["DQ-02", "FIN-08"]),
    "att_mgr": dict(label="Manager attrition", unit="share per year", tag="Given (7%)", aid="G-ATT", lo=0.02, hi=0.25, step=0.005, confirm=True,
                    calcs=["PPL-01", "FIN-02"]),
    "transition_per_exit": dict(label="Transition cost per exit", unit="USD", tag="Assumed", aid="A-FIN-04", lo=0, hi=50000, step=1000, confirm=False,
                                calcs=["FIN-05", "FIN-08"]),
    "ai_implementation_investment": dict(label="AI implementation investment (one-time)", unit="USD", tag="Assumed", aid="A-AI-INV", lo=0, hi=500e6,
                                         step=5e6, confirm=True, calcs=["FIN-05", "FIN-08", "FIN-09"]),
    "protect_units": dict(label="Protected units (client coverage)", unit="units", tag="Policy", aid="EX-04", lo=None, hi=None, step=None, confirm=True,
                          calcs=["ORG-04", "FIN-01", "FIN-10"]),
    "exempt_cost": dict(label="Units exempt from the cost target", unit="units", tag="Policy (needs OC approval)", aid="EX-01", lo=None, hi=None, step=None,
                        confirm=True, calcs=["ORG-04", "FIN-10"]),
}
START0 = dt.date(2026, 12, 14)


def current_value(key: str, ov: dict):
    p = A.default_params()
    p.update(ov)
    if key == "revenue_shift_pts":
        return ov.get("revenue_shift_pts", 0.0)
    if key == "start_date":
        return str(START0 + dt.timedelta(weeks=int(p.get("implementation_delay_weeks", 0))))
    return p.get(key)


def to_overrides(changes: dict, base_ov: dict) -> dict:
    """Translate catalogue keys into engine overrides (merged onto the base version's overrides)."""
    ov = json.loads(json.dumps(base_ov))
    for k, v in changes.items():
        if k == "start_date":
            d = dt.date.fromisoformat(str(v))
            ov["implementation_delay_weeks"] = max(0, (d - START0).days // 7)
        elif k == "revenue_shift_pts":
            g = dict(A.get("A-REV"))
            ov["revenue_growth"] = {s: round(x + float(v) / 100, 4) for s, x in g.items()}
            ov["revenue_shift_pts"] = float(v)
        elif k in ("protect_units", "exempt_cost"):
            cur = set(ov.get(k, A.default_params().get(k) or []))
            ov[k] = sorted(cur | set(v if isinstance(v, list) else [v]))
        else:
            ov[k] = v
    return ov


def validate_value(key: str, v):
    m = PARAMS.get(key)
    if not m:
        return False, f"unknown parameter '{key}'"
    if m["lo"] is not None and not (m["lo"] <= float(v) <= m["hi"]):
        return False, f"{v} outside allowed range {m['lo']}..{m['hi']} for {m['label']}"
    if key == "start_date":
        try:
            d = dt.date.fromisoformat(str(v))
        except ValueError:
            return False, "date must be YYYY-MM-DD"
        if d < START0:
            return False, f"start date cannot be before {START0}"
    if key in ("protect_units", "exempt_cost"):
        units = {u[0] for u in A.UNITS}
        bad = [u for u in (v if isinstance(v, list) else [v]) if units and u not in units]
        if bad:
            return False, f"unknown unit(s) {bad}"
    return True, ""


# ============================================================================ safe parsing
class IngestError(ValueError):
    pass


def check_file(name: str, data: bytes) -> str:
    ext = Path(name).suffix.lower()
    if ext not in ALLOWED:
        raise IngestError(f"file type {ext or '(none)'} not allowed; use PDF, DOCX, XLSX, CSV or TXT")
    if len(data) == 0:
        raise IngestError("empty file")
    if len(data) > MAX_BYTES:
        raise IngestError(f"file larger than {MAX_BYTES // 1024 // 1024} MB")
    magic = ALLOWED[ext]
    if magic and not data.startswith(magic):
        raise IngestError(f"content does not match {ext} (signature check failed)")
    if ext in (".docx", ".xlsx"):
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                total = sum(i.file_size for i in z.infolist())
                if total > 50 * MAX_BYTES:
                    raise IngestError("archive expands too much (zip-bomb guard)")
                names = z.namelist()
                if any(n.lower().endswith((".bin", ".vba")) or "vbaProject" in n for n in names):
                    raise IngestError("macro content found; macros are never executed and such files are refused")
        except zipfile.BadZipFile:
            raise IngestError("corrupt Office file")
    if ext in (".csv", ".txt"):
        try:
            data.decode("utf-8")
        except UnicodeDecodeError:
            raise IngestError("text file is not UTF-8")
    return ext


def parse(name: str, data: bytes) -> list[dict]:
    """-> segments [{text, loc}]. Pure data extraction; no macros, scripts, formulas or embedded objects are evaluated."""
    ext = check_file(name, data)
    segs = []
    if ext == ".txt":
        for i, line in enumerate(data.decode("utf-8").splitlines(), 1):
            if line.strip():
                segs.append(dict(text=line.strip(), loc=f"line {i}"))
    elif ext == ".csv":
        import csv
        rows = list(csv.reader(io.StringIO(data.decode("utf-8"))))
        for r, row in enumerate(rows, 1):
            cells = [c.strip() for c in row if c.strip()]
            if cells:
                segs.append(dict(text=" ".join(cells), loc=f"row {r}"))
    elif ext == ".xlsx":
        import openpyxl
        wb = openpyxl.load_workbook(io.BytesIO(data), read_only=True, data_only=True)  # cached values only, formulas not evaluated
        for ws in wb.worksheets:
            for row in ws.iter_rows():
                cells = [(c.coordinate, str(c.value).strip()) for c in row if c.value is not None and str(c.value).strip()]
                if cells:
                    segs.append(dict(text=" ".join(v for _, v in cells), loc=f"{ws.title}!{cells[0][0]}:{cells[-1][0]}"))
    elif ext == ".docx":
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            xml = z.read("word/document.xml")
        ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
        for i, para in enumerate(ET.fromstring(xml).iter(f"{{{ns['w']}}}p"), 1):
            t = "".join(x.text or "" for x in para.iter(f"{{{ns['w']}}}t")).strip()
            if t:
                segs.append(dict(text=t, loc=f"paragraph {i}"))
    elif ext == ".pdf":
        from pypdf import PdfReader
        rd = PdfReader(io.BytesIO(data))
        for pg, page in enumerate(rd.pages, 1):
            for j, line in enumerate((page.extract_text() or "").splitlines(), 1):
                if line.strip():
                    segs.append(dict(text=line.strip(), loc=f"page {pg}, line {j}"))
    # split long segments into sentences, keep location
    out = []
    for s in segs:
        for k, sent in enumerate(re.split(r"(?<=[.;])\s+(?=[A-Z])", s["text"])):
            if sent.strip():
                out.append(dict(text=sent.strip(), loc=s["loc"] + (f" (sentence {k + 1})" if k else "")))
    return out


# ============================================================================ extraction
WORDNUM = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "double": 2, "doubles": 2, "doubled": 2, "triple": 3, "tripled": 3}
HEDGE = re.compile(r"\b(approximately|about|around|may|might|could|possibly|expected to|tbc|to be confirmed|draft|estimate[sd]?|up to|roughly|indicative)\b", re.I)
UNITS = {"CIB": "CIB", "Corporate and Investment Banking": "CIB", "IRM": "IRM", "Independent Risk": "IRM", "WIM": "WIM", "Wealth": "WIM",
         "Commercial Banking": "CB", "branch": "CBL_BRANCH", "Consumer": "CBL", "Technology": "TECH", "Operations": "OPS"}


def _num(x: str) -> float:
    x = x.lower().replace(",", "").strip()
    return float(WORDNUM.get(x, x))


def _money(v: str, scale: str | None) -> float:
    m = {"k": 1e3, "thousand": 1e3, "m": 1e6, "mm": 1e6, "million": 1e6, "bn": 1e9, "billion": 1e9}.get((scale or "").lower(), 1)
    return _num(v) * m


RULES = [  # (param, regex, value_fn(match) -> proposed value, kind)
    ("severance_multiplier", r"severance[^.]{0,90}?(?:increas\w*|ris\w*|up|higher)[^.]{0,40}?(?:by\s+)?(\d+(?:\.\d+)?)\s*(?:%|per ?cent)",
     lambda m: round(1 + _num(m.group(1)) / 100, 4), "percentage"),
    ("severance_multiplier", r"severance[^.]{0,90}?(?:decreas\w*|fall\w*|down|lower)[^.]{0,40}?(?:by\s+)?(\d+(?:\.\d+)?)\s*(?:%|per ?cent)",
     lambda m: round(1 - _num(m.group(1)) / 100, 4), "percentage"),
    ("token_price_multiplier", r"token[^.]{0,80}?(?:price|cost|rate)s?[^.]{0,50}?\b(double[sd]?|triple[sd]?)\b", lambda m: _num(m.group(1)), "multiplier"),
    ("token_price_multiplier", r"token[^.]{0,80}?(?:price|cost|rate)s?[^.]{0,50}?(\d+(?:\.\d+)?)\s*(?:x|times)\b", lambda m: _num(m.group(1)), "multiplier"),
    ("token_price_multiplier", r"token[^.]{0,80}?(?:price|cost|rate)s?[^.]{0,50}?(?:increas\w*|ris\w*|up)[^.]{0,20}?(\d+(?:\.\d+)?)\s*%",
     lambda m: round(1 + _num(m.group(1)) / 100, 4), "percentage"),
    ("redeploy_rate", r"redeploy\w*[^.]{0,80}?(?:target|rate|at least|minimum|of)[^.]{0,30}?(\d+(?:\.\d+)?)\s*(?:%|per ?cent)", lambda m: round(_num(m.group(1)) / 100, 4), "percentage"),
    ("training_capacity_per_month", r"(?:training|reskilling|learning)[^.]{0,80}?capacity[^.]{0,60}?(\d[\d,]*)\s*(?:learners|seats|people|employees|places)?\s*(?:per|a|each)\s*month",
     lambda m: int(_num(m.group(1))), "count"),
    ("implementation_delay_weeks", r"(?:approval|operating committee|board|sign-?off)[^.]{0,90}?(?:delay\w*|postpon\w*|slip\w*|defer\w*|moved?)[^.]{0,40}?(\d+|one|two|three|four|five|six)\s*weeks?",
     lambda m: int(_num(m.group(1))), "duration"),
    ("ai_delay_months", r"(?:\bai\b|copilot|genai|generative ai)[^.]{0,90}?(?:delay\w*|postpon\w*|slip\w*|defer\w*)[^.]{0,40}?(\d+|one|two|three|four)\s*(quarters?|months?)",
     lambda m: int(_num(m.group(1)) * (3 if m.group(2).lower().startswith("quarter") else 1)), "duration"),
    ("revenue_shift_pts", r"revenue[^.]{0,90}?(?:revis\w* down|reduc\w*|lower\w*|cut|declin\w*|down)[^.]{0,40}?(\d+(?:\.\d+)?)\s*(?:percentage points|pts|pp|%)",
     lambda m: -_num(m.group(1)), "percentage points"),
    ("revenue_shift_pts", r"revenue[^.]{0,90}?(?:revis\w* up|increas\w*|rais\w*|up)[^.]{0,40}?(\d+(?:\.\d+)?)\s*(?:percentage points|pts|pp|%)",
     lambda m: _num(m.group(1)), "percentage points"),
    ("att_mgr", r"manager\s+attrition[^.]{0,60}?(\d+(?:\.\d+)?)\s*(?:%|per ?cent)", lambda m: round(_num(m.group(1)) / 100, 4), "percentage"),
    ("transition_per_exit", r"transition cost[^.]{0,60}?\$\s?([\d.,]+)\s*(k|thousand)?", lambda m: _money(m.group(1), m.group(2)), "currency"),
    ("ai_implementation_investment", r"ai (?:implementation|platform|programme|program) investment[^.]{0,60}?\$\s?([\d.,]+)\s*(m|mm|million|bn|billion)?",
     lambda m: _money(m.group(1), m.group(2)), "currency"),
    ("retention_budget_per_top_manager", r"retention (?:award|bonus|payment)s?[^.]{0,80}?\$\s?([\d.,]+)\s*(k|thousand)?", lambda m: _money(m.group(1), m.group(2)), "currency"),
    ("protect_units", r"\b(CIB|Corporate and Investment Banking|WIM|Wealth|Commercial Banking)\b[^.]{0,140}?(?:protect\w*|maintain\w*|no reduction|must (?:retain|keep)|ring-?fenc\w*)[^.]{0,80}?(?:coverage|client|relationship)",
     lambda m: [UNITS[m.group(1)]], "policy"),
    ("exempt_cost", r"\b(IRM|Independent Risk(?: Management)?)\b[^.]{0,140}?(?:exempt\w*|must not be reduced|no (?:cost )?reduction|not be cut|ring-?fenc\w*)",
     lambda m: ["IRM"], "policy"),
]
KEYWORDS = {"severance_multiplier": r"\bseverance\b", "token_price_multiplier": r"\btoken", "redeploy_rate": r"\bredeploy",
            "training_capacity_per_month": r"training capacity|reskilling capacity", "implementation_delay_weeks": r"approval.{0,40}delay|delay.{0,40}approval",
            "ai_delay_months": r"\bai\b.{0,40}delay"}
GENERIC = dict(
    financial=r"\$\s?[\d.,]+\s*(?:k|m|mm|bn|million|billion|thousand)?", percentage=r"\b\d+(?:\.\d+)?\s*(?:%|per ?cent|percentage points)",
    date=r"\b(?:\d{1,2}\s+)?(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}\b|\b20\d\d-\d\d-\d\d\b|\bQ[1-4]\s+20\d\d\b",
    workforce=r"\b\d[\d,]*\s+(?:managers|employees|roles|people|FTEs?|learners|bankers)\b",
    role=r"\b(?:relationship managers?|bankers?|managing directors?|vice presidents?|team leads?|branch managers?|people managers?)\b",
    policy=r"\b(?:must|shall|required|requirement|policy|may not|is not permitted|no reduction)\b",
    dependency=r"\b(?:depends on|subject to|until|conditional on|after approval|pending)\b")


def extract(segs: list[dict], doc: str, base_ov: dict) -> dict:
    items, entities = [], {k: [] for k in GENERIC}
    entities["business_unit"] = []
    for s in segs:
        t = s["text"]
        if t.startswith("SYNTHETIC DEMO DOCUMENT"):
            continue
        for k, rx in GENERIC.items():
            for m in re.finditer(rx, t, re.I):
                entities[k].append(dict(value=m.group(0), loc=s["loc"]))
        for name, code in UNITS.items():
            if re.search(r"\b" + re.escape(name) + r"\b", t):
                entities["business_unit"].append(dict(value=code, loc=s["loc"]))
        hit_params = set()
        for param, rx, fn, kind in RULES:
            for m in re.finditer(rx, t, re.I):
                try:
                    val = fn(m)
                except Exception:
                    continue
                hit_params.add(param)
                hedged = bool(HEDGE.search(t))
                items.append(dict(item_id=f"X{len(items) + 1:02d}", param=param, label=PARAMS[param]["label"], statement=t, extracted_text=m.group(0),
                                  extracted_value=val, kind=kind, source=doc, loc=s["loc"], confidence=0.6 if hedged else 0.92,
                                  confidence_basis="hedged wording (" + HEDGE.search(t).group(0) + ")" if hedged else "exact pattern match with explicit value"))
        for param, rx in KEYWORDS.items():
            if param not in hit_params and re.search(rx, t, re.I) and not any(i["param"] == param for i in items) and \
                    not any(re.search(r2, x["text"], re.I) for p2, r2, *_ in RULES if p2 == param for x in segs):
                items.append(dict(item_id=f"X{len(items) + 1:02d}", param=param, label=PARAMS[param]["label"], statement=t, extracted_text=None,
                                  extracted_value=None, kind="missing", source=doc, loc=s["loc"], confidence=0.0,
                                  confidence_basis="topic mentioned but no explicit value - cannot be applied"))
    # classify against the active scenario
    by_param: dict = {}
    for it in items:
        if it["extracted_value"] is not None:
            by_param.setdefault(it["param"], set()).add(json.dumps(it["extracted_value"]))
    for it in items:
        p = it["param"]
        cur = current_value(p, base_ov)
        it["existing_value"] = cur
        it["proposed_value"] = it["extracted_value"]
        it["tag"] = PARAMS[p]["tag"]
        it["assumption_id"] = PARAMS[p]["aid"]
        it["affected_calcs"] = PARAMS[p]["calcs"]
        if it["extracted_value"] is None:
            it["status"] = "MISSING"
        elif len(by_param.get(p, ())) > 1:
            it["status"] = "CONFLICT"
            it["confidence"] = min(it["confidence"], 0.3)
            it["confidence_basis"] = "document states different values for the same input - a human must choose"
        else:
            ok, why = validate_value(p, it["extracted_value"]) if not isinstance(it["extracted_value"], list) else validate_value(p, it["extracted_value"])
            if not ok:
                it["status"], it["confidence_basis"] = "OUT_OF_RANGE", why
            elif _same(cur, it["extracted_value"], p):
                it["status"] = "DUPLICATE"
            elif it["confidence"] < 0.75:
                it["status"] = "UNCERTAIN"
            else:
                it["status"] = "CHANGED" if cur not in (None, [], 0, 0.0) or p in ("ai_delay_months", "implementation_delay_weeks") else "NEW"
        it["auto_acceptable"] = it["status"] in ("CHANGED", "NEW")
        it["impact"] = _impact_hint(p)
    # de-duplicate identical value statements of the same parameter (keep first, mark rest DUPLICATE)
    seen = set()
    for it in items:
        key = (it["param"], json.dumps(it["extracted_value"]))
        if it["status"] in ("CHANGED", "NEW") and key in seen:
            it["status"], it["auto_acceptable"] = "DUPLICATE", False
            it["confidence_basis"] = "repeats a value already extracted from this document"
        seen.add(key)
    summary = {k: sum(i["status"] == k for i in items) for k in ("NEW", "CHANGED", "CONFLICT", "DUPLICATE", "MISSING", "UNCERTAIN", "OUT_OF_RANGE")}
    affected = sorted({c for i in items if i["status"] in ("NEW", "CHANGED", "CONFLICT", "UNCERTAIN") for c in i["affected_calcs"]})
    return dict(items=items, entities={k: v[:30] for k, v in entities.items()}, counts=summary, affected_calcs=affected,
                note="Values were extracted by deterministic rules; the language model is not used to read numbers from documents.")


def _same(cur, new, p):
    if isinstance(new, list):
        return set(new) <= set(cur or [])
    try:
        return abs(float(cur) - float(new)) < 1e-9
    except (TypeError, ValueError):
        return str(cur) == str(new)


def _impact_hint(p):
    return {"severance_multiplier": "One-time cost, 2027 net, payback, NPV", "token_price_multiplier": "AI run cost, net AI benefit",
            "redeploy_rate": "Exits, severance, redeployment cost, fairness screens", "training_capacity_per_month": "Reskilling bottleneck (BN-P3)",
            "implementation_delay_weeks": "Exit timing, deadline feasibility (M5), 2027 savings", "ai_delay_months": "AI savings timing, 2027 net, payback",
            "revenue_shift_pts": "Revenue scenario chart only (not in savings bridge)", "att_mgr": "Natural attrition, regretted exits",
            "transition_per_exit": "One-time cost", "ai_implementation_investment": "One-time cost, payback, NPV",
            "retention_budget_per_top_manager": "Retention cost and regretted exits", "protect_units": "Where cuts fall; cost mandate (M4)",
            "exempt_cost": "Cost mandate (M4), IRM capacity"}.get(p, "")


# ============================================================================ ingestion (A and B)
def ingest(name: str, data: bytes, method: str, source: str, base_version: str | None = None, role: str = "people_analytics") -> dict:
    if not C.authorise(role, "ingest:document"):
        raise PermissionError(f"role '{role}' cannot ingest documents")
    t0 = time.time()
    stages = [dict(stage="File received", status="done", detail=f"{name} · {len(data):,} bytes · source {source}", at=_now())]
    sha = hashlib.sha256(data).hexdigest()
    try:
        segs = parse(name, data)
    except IngestError as e:
        stages.append(dict(stage="Document processing", status="failed", detail=str(e), at=_now()))
        return dict(id=None, status="REJECTED", error=str(e), stages=stages, filename=name, sha256=sha)
    RAW.mkdir(parents=True, exist_ok=True)
    raw = RAW / f"{sha[:16]}{Path(name).suffix.lower()}"
    if not raw.exists():
        raw.write_bytes(data)  # original retained, content-addressed, never modified
    stages.append(dict(stage="Document processing", status="done", detail=f"{len(segs)} text segments parsed (no macros, scripts or formulas executed)", at=_now()))
    bv = base_version or active_version()["id"]
    base_ov = get_version(bv)["overrides"]
    ex = extract(segs, name, base_ov)
    stages.append(dict(stage="Information extraction", status="done", detail=f"{len(ex['items'])} candidate changes; entities: " +
                       ", ".join(f"{k} {len(v)}" for k, v in ex["entities"].items() if v), at=_now()))
    stages.append(dict(stage="Evidence and change detection", status="done", detail=", ".join(f"{k} {v}" for k, v in ex["counts"].items() if v) or "no changes detected",
                       at=_now()))
    stages.append(dict(stage="Human review", status="waiting", detail="approve or reject each proposed change", at=_now()))
    iid = "ING-" + uuid.uuid4().hex[:8]
    with S._lock:
        c = _db()
        c.execute("insert into ingestions values(?,?,?,?,?,?,?,?,?,?,?,?)", (iid, _now(), method, source, name, sha, len(data), Path(name).suffix.lower(),
                                                                            "IN_REVIEW", json.dumps(ex, default=str), str(raw.relative_to(ROOT)), bv))
        c.commit()
    S.audit("ingest", json.dumps(dict(id=iid, file=name, sha256=sha, method=method, source=source, counts=ex["counts"])))
    return dict(id=iid, status="IN_REVIEW", filename=name, kind=Path(name).suffix.lower(), bytes=len(data), sha256=sha, method=method, source=source,
                received=stages[0]["at"], base_version=bv, stages=stages, segments=segs[:60], processing_ms=round((time.time() - t0) * 1000), **ex)


def get_ingestion(iid: str) -> dict:
    r = _db().execute("select * from ingestions where id=?", (iid,)).fetchone()
    if not r:
        raise KeyError(iid)
    cols = ["id", "ts", "method", "source", "filename", "sha256", "bytes", "kind", "status", "items", "raw_path", "base_version"]
    d = dict(zip(cols, r))
    d.update(json.loads(d.pop("items")))
    return d


def list_ingestions(n=30):
    rows = _db().execute("select id, ts, method, source, filename, status, base_version from ingestions order by ts desc limit ?", (n,)).fetchall()
    return [dict(zip(["id", "ts", "method", "source", "filename", "status", "base_version"], r)) for r in rows]


# ============================================================================ versions
def _ensure_v0():
    c = _db()
    if not c.execute("select 1 from versions where id='V0'").fetchone():
        sid, res = S.run({}, name="V0 Original baseline plan")
        c.execute("insert into versions values(?,?,?,?,?,?,?,?,?,?,?,?,?)", ("V0", None, _now(), "{}", sid, "original baseline", None, "[]", "system", "system",
                                                                          "Original baseline - never modified", "ACTIVE", json.dumps(metrics(res.summary), default=str)))
        c.commit()


def list_versions():
    _ensure_v0()
    rows = _db().execute("select id, parent, ts, overrides, scenario_id, source, ingestion, accepted, approver, role, reason, status from versions order by ts, id").fetchall()
    cols = ["id", "parent", "ts", "overrides", "scenario_id", "source", "ingestion", "accepted", "approver", "role", "reason", "status"]
    out = []
    for r in rows:
        d = dict(zip(cols, r))
        d["overrides"], d["accepted"] = json.loads(d["overrides"]), json.loads(d["accepted"])
        out.append(d)
    return out


def get_version(vid: str) -> dict:
    _ensure_v0()
    v = next((x for x in list_versions() if x["id"] == vid), None)
    if not v:
        raise KeyError(vid)
    return v


def active_version() -> dict:
    vs = [v for v in list_versions() if v["status"] in ("ACTIVE",)]
    return vs[-1]


def set_active(vid: str, actor="local-user") -> dict:
    """Restore / switch: changes which version is active. Never edits any version."""
    get_version(vid)
    with S._lock:
        c = _db()
        c.execute("update versions set status='SUPERSEDED' where status='ACTIVE'")
        c.execute("update versions set status='ACTIVE' where id=?", (vid,))
        c.commit()
    S.audit("activate_version", json.dumps(dict(version=vid, actor=actor)))
    return get_version(vid)


METRICS = [  # key, label, fn, format, calc, explanation
    ("employees", "Headcount after programme", lambda s: s["future"]["employees"], "int", "ORG-01", "employees in the future-state org"),
    ("managers", "People managers", lambda s: s["future"]["managers"], "int", "ORG-02", "managers after flattening"),
    ("mgr_cost", "Manager cost (annual)", lambda s: s["manager_cost"]["future"], "usd", "FIN-10", "loaded cost of future managers"),
    ("mgr_cost_red", "Manager cost reduction", lambda s: s["manager_cost"]["reduction_pct"], "pct", "FIN-10", "mandate M4 needs >= 25%"),
    ("gross", "Run-rate cash savings (Dec 2027)", lambda s: s["finance"]["run_rate_cash_dec2027"], "usd", "FIN-08", "annualised realised cash"),
    ("severance", "Severance", lambda s: s["finance"]["severance"], "usd", "FIN-05", "one-time severance"),
    ("one_time", "One-time transition cost", lambda s: s["finance"]["one_time_cost"], "usd", "FIN-05", "severance + transition + reskill + programme"),
    ("net2027", "2027 in-year net benefit", lambda s: s["finance"]["in_year_2027_net"], "usd", "FIN-08", "cash savings minus costs in 2027"),
    ("npv", "5-year NPV", lambda s: s["finance"]["npv_5yr"], "usd", "FIN-11", "discounted net cash, 5 years"),
    ("payback", "Sustained payback month", lambda s: s["finance"]["payback_month"], "str", "FIN-09", "last month cumulative net is negative + 1"),
    ("revenue2027", "Revenue scenario 2027 (not in bridge)", lambda s: sum(r["y2027"] for r in s["revenue"]) * 1e6, "usd", "REV", "assumed growth scenario"),
    ("ai_capacity", "AI capacity released (FTE)", lambda s: s["ai"]["capacity_fte"], "int", "AI-02", "capacity, not cash"),
    ("ai_cost", "AI run cost (annual)", lambda s: s["ai"]["cost_year"], "usd", "AI-04", "platform + tokens + review"),
    ("token_cost", "Token cost (annual)", lambda s: s["ai"]["token_cost_year"], "usd", "AI-03", "tokens x price"),
    ("exits", "Exits", lambda s: s["people"]["exits"], "int", "PPL-02", "displaced managers not redeployed"),
    ("redeployed", "Redeployed", lambda s: s["people"]["redeployed"], "int", "PPL-02", "matched to openings"),
    ("regretted", "Extra regretted top-rated exits", lambda s: s["attrition"]["expected_extra_regretted"], "int", "PPL-01", "post-announcement uplift"),
    ("exits_complete", "Final exit wave completes", lambda s: s["feasibility"]["exits_complete"], "str", "DQ-02", "must be <= 31 Dec 2027"),
    ("buffer", "Schedule buffer (weeks)", lambda s: s["feasibility"]["buffer_weeks"], "f1", "DQ-02", "slack to deadline"),
    ("avg_span", "Average span", lambda s: s["future"]["avg_span"], "f2", "ORG-03", "mandate M3 needs >= 8"),
    ("max_layer", "Deepest layer", lambda s: s["future"]["max_layer"], "int", "ORG-01", "mandate M1 needs <= 7"),
    ("mandates", "Mandates met (of 5)", lambda s: sum(c["met"] for c in s["compliance"]), "int", "ORG-01", "M1-M5"),
]


def metrics(s: dict) -> dict:
    return {k: fn(s) for k, _, fn, *_ in METRICS}


def compare(sa: dict, sb: dict) -> list[dict]:
    rows = []
    for k, label, fn, f, calc, expl in METRICS:
        a, b = fn(sa), fn(sb)
        num = isinstance(a, (int, float)) and isinstance(b, (int, float))
        d = (b - a) if num else None
        same = (abs(d) < 1e-6 * max(1, abs(a))) if num else a == b
        rows.append(dict(key=k, metric=label, original=a, revised=b, abs_change=d, pct_change=(d / abs(a)) if num and a else None, fmt=f, calc=calc,
                         changed=not same, direction=_direction(k, d, a, b) if not same else "unchanged", explanation=expl))
    return rows


GOOD_UP = {"gross", "net2027", "npv", "mgr_cost_red", "ai_capacity", "redeployed", "buffer", "avg_span", "mandates", "revenue2027"}


def _direction(k, d, a, b):
    if d is None:
        if k in ("payback", "exits_complete"):
            return "worse" if str(b) > str(a) else "better"
        return "changed"
    up = d > 0
    if k in GOOD_UP:
        return "better" if up else "worse"
    if k in ("employees", "managers"):
        return "changed"
    return "worse" if up else "better"


def apply(iid: str | None, accept: list[str], approver: str, role: str, reason: str, direct: dict | None = None,
          base_version: str | None = None, source: str | None = None, compound: str | None = None) -> dict:
    """Approve selected changes -> new immutable version -> rerun every engine. Stage log reflects real completion only."""
    t0 = time.time()
    stages = []
    if not C.authorise(role, "approve:scenario"):
        S.audit("denied", f"{role} lacks approve:scenario")
        return dict(status="DENIED", error=f"role '{role}' cannot approve scenario changes", stages=[dict(stage="Approval", status="failed", detail="RBAC")])
    if not reason or not reason.strip():
        return dict(status="REJECTED", error="a reason for the change is required", stages=[dict(stage="Approval", status="failed", detail="reason missing")])
    changes, accepted_items = {}, []
    if iid:
        ing = get_ingestion(iid)
        bv = base_version or ing["base_version"]
        items = {i["item_id"]: i for i in ing["items"]}
        picked = [items[a] for a in accept if a in items]
        bad = [i for i in picked if i["status"] in ("MISSING", "OUT_OF_RANGE", "DUPLICATE")]
        if bad:
            return dict(status="REJECTED", error=f"items {[b['item_id'] for b in bad]} cannot be applied ({', '.join(sorted({b['status'] for b in bad}))})", stages=[])
        by_p = {}
        for i in picked:
            by_p.setdefault(i["param"], set()).add(json.dumps(i["proposed_value"]))
        clash = [p for p, v in by_p.items() if len(v) > 1]
        if clash:
            return dict(status="REJECTED", error=f"conflicting values accepted for {clash}; choose one", stages=[])
        for i in picked:
            changes[i["param"]] = i["proposed_value"]
            accepted_items.append(dict(item_id=i["item_id"], param=i["param"], value=i["proposed_value"], status=i["status"], loc=i["loc"],
                                       source=i["source"], statement=i["statement"]))
        src = source or f"{ing['method']}: {ing['filename']}"
    else:
        bv = base_version or active_version()["id"]
        for k, v in (direct or {}).items():
            ok, why = validate_value(k, v)
            if not ok:
                return dict(status="REJECTED", error=why, stages=[dict(stage="Validation", status="failed", detail=why)])
            changes[k] = v
            accepted_items.append(dict(item_id=k, param=k, value=v, status="DIRECT", loc="parameter panel", source="direct parameter change",
                                       statement=f"{PARAMS[k]['label']} -> {v}"))
        src = source or ("compound stress: " + compound if compound else "direct parameter change")
    if not changes:
        return dict(status="REJECTED", error="nothing accepted", stages=[])
    stages.append(dict(stage="Validation", status="done", detail=f"{len(changes)} change(s) validated against ranges and conflicts", at=_now()))
    stages.append(dict(stage="Approval", status="done", detail=f"approved by {approver} ({role}): {reason}", at=_now()))
    parent = get_version(bv)
    ov = to_overrides(changes, parent["overrides"])
    try:
        t1 = time.time()
        _, before = S.run(parent["overrides"] or None, save=False)
        sid, after = S.run(ov, name=f"{src} (from {bv})")
        stages.append(dict(stage="Scenario engine", status="done", detail=f"workforce, MILP, finance, AI economics, fairness, Monte Carlo rerun in {time.time() - t1:.1f}s -> {sid}", at=_now()))
    except Exception as e:  # never report success if the engine failed
        stages.append(dict(stage="Scenario engine", status="failed", detail=f"{type(e).__name__}: {e}", at=_now()))
        S.audit("version_failed", json.dumps(dict(base=bv, changes=changes, error=str(e)), default=str))
        return dict(status="FAILED", error=str(e), stages=stages)
    sb, sa = before.summary, after.summary
    b0, b1 = BN.detect(sb), BN.detect(sa)
    stages.append(dict(stage="Bottleneck engine", status="done", detail=f"{len(b1)} bottlenecks evaluated", at=_now()))
    vid = _next_vid()
    with S._lock:
        c = _db()
        c.execute("update versions set status='SUPERSEDED' where status='ACTIVE'")
        c.execute("insert into versions values(?,?,?,?,?,?,?,?,?,?,?,?,?)", (vid, bv, _now(), json.dumps(ov, default=str), sid, src, iid, json.dumps(accepted_items, default=str),
                                                                          approver, role, reason, "ACTIVE", json.dumps(metrics(sa), default=str)))
        if iid:
            c.execute("update ingestions set status='APPLIED' where id=?", (iid,))
        c.commit()
    S.audit("version_created", json.dumps(dict(version=vid, parent=bv, scenario=sid, changes=changes, approver=approver, role=role, source=src), default=str))
    stages.append(dict(stage="Immutable version", status="done", detail=f"{vid} created from {bv}; {bv} kept unchanged", at=_now()))
    cmp_parent = compare(sb, sa)
    _, base = S.run({}, save=False)
    cmp_base = compare(base.summary, sa)
    bn = _bn_diff(b0, b1)
    mand = [dict(id=x["id"], target=x["target"], before=y["met"], after=x["met"], before_value=y["value"], after_value=x["value"], changed=x["met"] != y["met"])
            for x, y in zip(sa["compliance"], sb["compliance"])]
    expl = explain(src, changes, accepted_items, cmp_parent, mand, bn, sa, parent['overrides'])
    stages.append(dict(stage="Dashboard refresh", status="done", detail="all panels read the new active version", at=_now()))
    stages.append(dict(stage="Copilot notification", status="done", detail="change explanation generated from engine outputs", at=_now()))
    return dict(status="APPLIED", version=vid, parent=bv, scenario_id=sid, overrides=ov, changes=changes, accepted=accepted_items, stages=stages,
                compare_parent=cmp_parent, compare_baseline=cmp_base, mandates=mand, bottlenecks=bn, explanation=expl,
                fact_page=fact_page(vid, src, accepted_items, cmp_parent, iid), elapsed_s=round(time.time() - t0, 1))


def _next_vid():
    ids = [int(v["id"][1:]) for v in list_versions() if v["id"][1:].isdigit()]
    return f"V{max(ids) + 1}"


def _bn_diff(b0, b1):
    s0 = {b["id"]: b for b in b0}
    out = []
    for b in b1:
        o = s0.get(b["id"])
        out.append(dict(id=b["id"], title=b["title"], dimension=b["dimension"], before=o["severity"] if o else None, after=b["severity"],
                        change="new" if not o else ("worse" if BN.SEV[b["severity"]] > BN.SEV[o["severity"]] else "better" if BN.SEV[b["severity"]] < BN.SEV[o["severity"]] else "same"),
                        metric_before=o["metric"] if o else None, metric_after=b["metric"], root_cause=b["root_cause"], mitigation=b["mitigation_detail"]["action"],
                        downstream=next((n["downstream"] for n in BN.propagation(b1)["nodes"] if n["id"] == b["propagation"]), [])))
    return out


def _fmtv(v, f):
    if v is None:
        return "-"
    if f == "usd":
        return f"${v / 1e9:,.2f}bn" if abs(v) >= 1e9 else f"${v / 1e6:,.1f}m"
    if f == "pct":
        return f"{v:.1%}"
    if f == "int":
        return f"{v:,.0f}"
    if f in ("f1", "f2"):
        return f"{v:.{f[1]}f}"
    return str(v)


def explain(src, changes, items, cmp_rows, mand, bn, sa, parent_ov=None) -> dict:
    ch = [r for r in cmp_rows if r["changed"]]
    same = [r["metric"] for r in cmp_rows if not r["changed"]]
    real = {k: v for k, v in changes.items() if not _same(current_value(k, parent_ov or {}), v, k)}
    what = "; ".join(f"{PARAMS[k]['label']} {current_value(k, parent_ov or {})} -> {v}" for k, v in real.items()) or "none (values already in force)"
    lines = [f"What arrived: {src}.", f"What changed in the inputs: {what}."]
    if ch:
        lines.append("What the engine recalculated: " + "; ".join(f"{r['metric']} {_fmtv(r['original'], r['fmt'])} -> {_fmtv(r['revised'], r['fmt'])} ({r['direction']})" for r in ch[:8]) + ".")
    else:
        lines.append("The engine reran every module and no headline metric moved.")
    lines.append(f"Unchanged: {', '.join(same[:8])}{' and others' if len(same) > 8 else ''}.")
    newly_failed = [m["id"] for m in mand if m["changed"] and not m["after"]]
    newly_met = [m["id"] for m in mand if m["changed"] and m["after"]]
    lines.append(f"Mandates: {sum(m['after'] for m in mand)}/5 met" + (f"; newly FAILED {', '.join(newly_failed)}" if newly_failed else "") +
                 (f"; newly met {', '.join(newly_met)}" if newly_met else "") + ".")
    worse = [b for b in bn if b["change"] in ("worse", "new")]
    better = [b for b in bn if b["change"] == "better"]
    if worse or better:
        lines.append("Bottlenecks: " + "; ".join([f"{b['id']} {b['title']} {b['before']} -> {b['after']}" for b in worse + better][:5]) + ".")
    npv = next(r for r in cmp_rows if r["key"] == "npv")
    failing = [m["id"] for m in mand if not m["after"]]
    rec = ("Recommendation needs revisiting: a mandate no longer passes." if newly_failed else
           f"Recommendation is not viable as is: mandate(s) {', '.join(failing)} fail in this version." if failing else
           "Recommendation stands: all mandates still pass and NPV remains positive." if sum(m["after"] for m in mand) == 5 and npv["revised"] > 0 else
           "Recommendation stands with conditions.")
    lines.append(rec)
    decide = []
    if failing:
        decide.append(f"approve an exception (Operating Committee) or change the plan to restore {', '.join(failing)}")
    if any(k in changes for k in ("protect_units", "exempt_cost")):
        decide.append("confirm the exception formally (Operating Committee approval, expiry date)")
    if any(r["key"] == "payback" and r["changed"] for r in cmp_rows):
        decide.append("accept the later payback in the 2027 plan or fund mitigation")
    if not decide:
        decide.append("note the change; no new decision required")
    lines.append("Leadership must decide: " + "; ".join(decide) + ".")
    return dict(text="\n".join(lines), failing=failing, changed=[r["metric"] for r in ch], unchanged=same, newly_failed=newly_failed, recommendation=rec,
                calcs_rerun=["ORG-01..05", "OPT-01", "PPL-01..02", "FIN-01..11", "AI-01..04", "FAIR-01..02", "DQ-02", "BN radar"],
                generated_by="deterministic template over engine outputs (no language-model numbers)")


def fact_page(vid, src, items, cmp_rows, iid):
    return dict(id=f"CHG-{vid}", title=f"Change impact {vid}", source=src, ingestion=iid,
                citations=[dict(statement=i["statement"], source=i["source"], location=i["loc"], value=i["value"]) for i in items],
                lineage=[dict(step="Source", detail=src), dict(step="Extraction", detail="deterministic rules (changes.RULES) or direct parameter"),
                         dict(step="Validation", detail="range, conflict, duplicate and RBAC checks"), dict(step="Approval", detail="named approver with reason"),
                         dict(step="Engine", detail="engine.run on merged overrides; immutable version stored"),
                         dict(step="Metrics", detail=", ".join(f"{r['metric']} ({r['calc']})" for r in cmp_rows if r["changed"]) or "none changed")])


# ============================================================================ simulated enterprise connectors (method B)
LIBRARY = {  # SharePoint-style folders -> synthetic fixtures
    "/Executive Committee": ["08_OC_Approval_Delay.txt"],
    "/Finance": ["01_CFO_Financial_Update.pdf", "02_Workforce_Cost_Revision.xlsx", "09_Revenue_Forecast_Revision.xlsx", "10_Finance_Memo_CONFLICTING_DRAFT.docx"],
    "/People and HR": ["06_CHRO_Redeployment_Policy.txt", "07_Training_Capacity_Update.csv"],
    "/Technology and AI": ["03_AI_Vendor_Pricing_Update.docx"],
    "/Risk and Compliance": ["05_CRO_Risk_and_Control_Constraint.pdf"],
    "/Business Units": ["04_CIB_Client_Coverage_Requirement.docx"],
}
CONNECTORS = [
    dict(id="sharepoint", name="SharePoint (document library)", scope="policy documents, Finance memos, operating updates", kind="documents"),
    dict(id="hris", name="Workday-style HRIS", scope="employee, manager, job and organisation changes", kind="structured",
         event=dict(statement="Trailing 12-month manager attrition reported at 8.5%", param="att_mgr", value=0.085, loc="HRIS report HR-ATT-12M")),
    dict(id="finance", name="Finance system", scope="cost, revenue and budget updates", kind="structured",
         event=dict(statement="Severance accrual revised: severance costs increase by 15% versus plan", param="severance_multiplier", value=1.15, loc="GL accrual 2027-01")),
    dict(id="jira", name="Jira-style workflow", scope="project, task and delivery changes", kind="structured",
         event=dict(statement="Operating Committee approval task T4 delayed by 3 weeks", param="implementation_delay_weeks", value=3, loc="SIMP-T4")),
    dict(id="ai_telemetry", name="AI platform telemetry", scope="usage, token consumption and adoption", kind="structured",
         event=dict(statement="Token price per million rose: token costs double versus contract", param="token_price_multiplier", value=2.0, loc="billing export 2027-01")),
    dict(id="learning", name="Learning platform", scope="training enrolment and completion", kind="structured",
         event=dict(statement="Reskilling academy capacity is 250 learners per month", param="training_capacity_per_month", value=250, loc="LMS capacity report")),
]


def connectors_status():
    hist = _db().execute("select connector, max(ts), count(*) from sync_history group by connector").fetchall()
    h = {r[0]: dict(last_sync=r[1], events=r[2]) for r in hist}
    return [dict(c, mode="DEMO SIMULATION", live=False, last_sync=h.get(c["id"], {}).get("last_sync"), events=h.get(c["id"], {}).get("events", 0),
                 note="No real enterprise system is connected. Events are synthetic fixtures.") for c in CONNECTORS]


def library():
    ensure_fixtures()
    seen = {r[0] for r in _db().execute("select path from connector_events where status!='DUPLICATE'").fetchall()}
    return {f: [dict(name=n, path=f"{f}/{n}", bytes=(FIX / n).stat().st_size, modified=dt.datetime.utcfromtimestamp((FIX / n).stat().st_mtime).isoformat(timespec="seconds"),
                     synced=f"{f}/{n}" in seen, label="SYNTHETIC DEMO") for n in names] for f, names in LIBRARY.items()}


def _log(connector, kind, detail):
    with S._lock:
        c = _db()
        c.execute("insert into sync_history(ts, connector, kind, detail) values(?,?,?,?)", (_now(), connector, kind, detail))
        c.commit()


def connector_event(connector: str, path: str | None = None, event_id: str | None = None, role: str = "people_analytics") -> dict:
    """Simulated 'new file' / 'record changed' event. Idempotent on event_id."""
    if not C.authorise(role, "run:connector"):
        raise PermissionError(f"role '{role}' cannot run connectors")
    seq = ["New document detected", "File downloaded", "Content extracted", "Entity resolution", "Change detection", "Validation"]
    if connector == "sharepoint":
        ensure_fixtures()
        name = Path(path or "").name
        if not any(name in v for v in LIBRARY.values()):
            raise KeyError(f"unknown library document {path}")
        data = (FIX / name).read_bytes()
        eid = event_id or f"sp:{path}:{hashlib.sha256(data).hexdigest()[:12]}"
    else:
        cdef = next((c for c in CONNECTORS if c["id"] == connector), None)
        if not cdef or "event" not in cdef:
            raise KeyError(connector)
        eid = event_id or f"{connector}:{cdef['event']['loc']}"
    row = _db().execute("select ingestion, ts from connector_events where event_id=?", (eid,)).fetchone()
    if row:
        _log(connector, "duplicate", f"event {eid} already processed as {row[0]}")
        return dict(status="DUPLICATE", event_id=eid, ingestion=row[0], first_seen=row[1],
                    stages=[dict(stage="New document detected", status="done", detail=eid), dict(stage="Idempotency check", status="duplicate", detail=f"already processed at {row[1]}")])
    if connector == "sharepoint":
        res = ingest(name, data, "connector:sharepoint", f"SharePoint (DEMO SIMULATION) {path}")
    else:
        e = cdef["event"]
        txt = f"{e['statement']}.".encode()
        res = ingest(f"{connector}_event.txt", txt, f"connector:{connector}", f"{cdef['name']} (DEMO SIMULATION) {e['loc']}")
    for i in res.get("items", []):
        i["loc"] = (path or cdef["event"]["loc"]) + " · " + i["loc"]
    if res.get("id"):
        with S._lock:
            c = _db()
            c.execute("update ingestions set items=? where id=?", (json.dumps({k: res[k] for k in ("items", "entities", "counts", "affected_calcs", "note")}, default=str), res["id"]))
            c.execute("insert into connector_events values(?,?,?,?,?,?)", (eid, _now(), connector, path or eid, res["id"], "PROCESSED"))
            c.commit()
    _log(connector, "event", f"{eid} -> {res.get('id')} ({', '.join(f'{k} {v}' for k, v in res.get('counts', {}).items() if v)})")
    res["event_id"] = eid
    res["automation"] = [dict(stage=s, status="done" if res.get("id") else "failed") for s in seq] + [dict(stage="Approval", status="waiting")]
    return res


def scheduled_sync(role: str = "people_analytics") -> dict:
    ensure_fixtures()
    done = {r[0] for r in _db().execute("select path from connector_events").fetchall()}
    new = [f"{f}/{n}" for f, ns in LIBRARY.items() for n in ns if f"{f}/{n}" not in done]
    _log("sharepoint", "scheduled_sync", f"{len(new)} new or changed documents")
    return dict(checked=sum(len(v) for v in LIBRARY.values()), new=new, note="Scheduled sync lists new documents; each is processed as its own event so it can be reviewed.")


def sync_history(n=40):
    rows = _db().execute("select ts, connector, kind, detail from sync_history order by id desc limit ?", (n,)).fetchall()
    return [dict(zip(["ts", "connector", "kind", "detail"], r)) for r in rows]


# ============================================================================ compound stress presets (method C)
COMPOUND = {
    "Demo 4: tokens x2 + severance +25% + redeployment 25%": dict(token_price_multiplier=2.0, severance_multiplier=1.25, redeploy_rate=0.25),
    "AI delay 2 quarters + approval delay 4 weeks": dict(ai_delay_months=6, implementation_delay_weeks=4),
    "Protect CIB coverage + exempt IRM": dict(protect_units=["CIB"], exempt_cost=["IRM"]),
}


def catalogue(ov: dict | None = None) -> list[dict]:
    ov = ov if ov is not None else active_version()["overrides"]
    return [dict(key=k, current=current_value(k, ov), **m) for k, m in PARAMS.items()]


# ============================================================================ synthetic fixtures
DOCS = {
    "01_CFO_Financial_Update.pdf": ["CFO Financial Update - Simplify 2027 (January 2027)",
                                    "Following review with external counsel, severance costs increase by 25% versus the plan assumption.",
                                    "Transition cost per exit is now $15,000 including outplacement.",
                                    "The 2027 savings target of the programme remains in the 2027 plan.", "Owner: Chief Financial Officer office."],
    "02_Workforce_Cost_Revision.xlsx": [["Input", "Value", "Note"], ["Manager attrition", "8%", "trailing 12 months, revised from 7%"],
                                        ["Transition cost per exit", "$15,000", "aligned with CFO update"], ["Headcount", "191,842 employees", "no change"]],
    "03_AI_Vendor_Pricing_Update.docx": ["AI Vendor Pricing Update", "The vendor has notified that token prices double from 1 March 2027 for all hosted models.",
                                         "Platform seat pricing is unchanged.", "Technology must confirm the routing policy by 15 February 2027."],
    "04_CIB_Client_Coverage_Requirement.docx": ["CIB Client Coverage Requirement",
                                                "CIB must protect client coverage: no reduction of client-facing relationship managers during 2027.",
                                                "This requirement is subject to Operating Committee approval as exception EX-03."],
    "05_CRO_Risk_and_Control_Constraint.pdf": ["CRO Risk and Control Constraint", "Independent Risk Management must not be reduced in cost during Simplify 2027.",
                                               "IRM spans may exceed 6 where control testing coverage is maintained.", "Approval required: Operating Committee."],
    "06_CHRO_Redeployment_Policy.txt": ["CHRO Redeployment Policy (draft for OC)", "The redeployment target is at least 50% of displaced managers.",
                                        "Redeployment requires a skills match reviewed by a human; matching never uses age, gender or other protected characteristics.",
                                        "Policy owner: Chief Human Resources Officer."],
    "07_Training_Capacity_Update.csv": [["metric", "value", "unit", "note"], ["Reskilling capacity", "250 learners per month", "learners", "academy plus partner seats"],
                                        ["Completion rate", "82%", "share", "2026 cohorts"]],
    "08_OC_Approval_Delay.txt": ["Operating Committee update", "Operating Committee approval of the final design is delayed by 4 weeks to allow the CRO review.",
                                 "All other milestones are unchanged."],
    "09_Revenue_Forecast_Revision.xlsx": [["Segment", "Revision", "Comment"], ["All segments", "Revenue growth revised down 2 percentage points", "macro outlook"]],
    "10_Finance_Memo_CONFLICTING_DRAFT.docx": ["Finance memo (draft - conflicting figures)", "Severance costs increase by 25% according to counsel.",
                                               "A later section states severance costs increase by 10% after negotiation.", "Figures to be confirmed."],
}


def ensure_fixtures(force=False):
    FIX.mkdir(parents=True, exist_ok=True)
    for name, content in DOCS.items():
        p = FIX / name
        if p.exists() and not force:
            continue
        ext = p.suffix
        if ext == ".txt":
            p.write_text(SYN + "\n" + "\n".join(content) + "\n")
        elif ext == ".csv":
            import csv
            with p.open("w", newline="") as f:
                w = csv.writer(f)
                w.writerow([SYN])
                w.writerows(content)
        elif ext == ".xlsx":
            import openpyxl
            wb = openpyxl.Workbook()
            ws = wb.active
            ws.title = "Update"
            ws.append([SYN])
            for r in content:
                ws.append(r)
            wb.save(p)
        elif ext == ".docx":
            import docx
            d = docx.Document()
            d.add_paragraph(SYN)
            d.add_heading(content[0], 1)
            for t in content[1:]:
                d.add_paragraph(t)
            d.core_properties.author = "Simplify 2027 synthetic fixture"
            d.save(p)
        elif ext == ".pdf":
            from reportlab.lib.pagesizes import A4
            from reportlab.pdfgen import canvas
            cv = canvas.Canvas(str(p), pagesize=A4)
            cv.setTitle(content[0])
            cv.setAuthor("Simplify 2027 synthetic fixture")
            y = 800
            cv.setFont("Helvetica", 9)
            cv.drawString(40, y, SYN)
            y -= 30
            cv.setFont("Helvetica-Bold", 14)
            cv.drawString(40, y, content[0])
            cv.setFont("Helvetica", 11)
            for t in content[1:]:
                y -= 24
                cv.drawString(40, y, t)
            cv.save()
    return sorted(x.name for x in FIX.iterdir())


def reset_demo() -> None:
    """Clear demo change history (versions after V0, ingestions, connector events). The baseline engine and register are untouched."""
    with S._lock:
        c = _db()
        for t in ("versions", "ingestions", "connector_events", "sync_history"):
            c.execute(f"delete from {t}")
        c.commit()
    S.audit("reset_demo", "change-simulation demo history cleared")
    _ensure_v0()
