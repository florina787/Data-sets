"""REGIUS Release Gate: check deliverables against a deliverable contract before release.

The contract is a JSON object the agent extracts from the task instruction (never from task IDs, graders
or reference files). This module only checks structure and integrity: paths, archive members, columns,
sheets, layers, placeholders, register rows and stale archives. It never judges engineering correctness.

Standard library only, so the same file can run in the harness container or be copied into a task
container and run there with `python3 release_gate.py contract.json --root DIR`.

Each check returns a Finding with status PASS, FAIL or NOT_VERIFIED. A check that cannot run is
NOT_VERIFIED, never PASS.
"""

from __future__ import annotations

import csv
import io
import json
import os
import re
import sys
import zipfile
from dataclasses import asdict, dataclass
from xml.etree import ElementTree as ET

PASS, FAIL, NOT_VERIFIED = "PASS", "FAIL", "NOT_VERIFIED"

DEFAULT_PLACEHOLDERS = (
    "tbd", "tba", "to be determined", "to be advised", "nan", "inf", "-inf", "xxx", "<fill in>",
    "placeholder", "todo",
)

_NUMBER = re.compile(r"(?<![A-Za-z])[-+]?\d+(?:[.,]\d+)*(?:[eE][-+]?\d+)?")
_UNIT_SUFFIX = re.compile(r"\s*[\(\[][^\)\]]*[\)\]]\s*$")
_FENCED_JSON = re.compile(r"```json\s*\n(.*?)\n```", re.S)
_NS_MAIN = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
_NS_REL = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
_NS_PKG_REL = "{http://schemas.openxmlformats.org/package/2006/relationships}"
_NS_W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


@dataclass
class Finding:
    check: str
    target: str
    status: str
    detail: str = ""


def norm(name: str) -> str:
    """Case- and separator-insensitive key; a trailing unit in brackets is ignored."""
    name = _UNIT_SUFFIX.sub("", str(name or "").strip())
    return re.sub(r"[\s_\-]+", "", name.lower())


def header_keys(name: str) -> set[str]:
    """Keys a header answers to: without its bracketed unit ('Flow (gpm)' -> 'flow') and with it ('flowgpm')."""
    with_unit = re.sub(r"[\s_\-\(\)\[\]]+", "", str(name or "").lower())
    return {norm(name), with_unit}


# --------------------------------------------------------------------------------------------- readers

def read_csv_bytes(data: bytes) -> tuple[list[str], list[list[str]]]:
    text = data.decode("utf-8-sig", errors="replace")
    rows = list(csv.reader(io.StringIO(text)))
    if not rows:
        return [], []
    return rows[0], rows[1:]


def _xlsx_shared_strings(z: zipfile.ZipFile) -> list[str]:
    try:
        root = ET.fromstring(z.read("xl/sharedStrings.xml"))
    except KeyError:
        return []
    return ["".join(t.text or "" for t in si.iter(f"{_NS_MAIN}t")) for si in root.iter(f"{_NS_MAIN}si")]


def _col_index(ref: str) -> int:
    letters = re.match(r"[A-Z]+", ref).group(0)
    n = 0
    for ch in letters:
        n = n * 26 + ord(ch) - 64
    return n - 1


def read_xlsx_bytes(data: bytes) -> dict[str, dict]:
    """Return {sheet_name: {"rows": [[cell text]], "formulas": count}} using only the standard library."""
    z = zipfile.ZipFile(io.BytesIO(data))
    shared = _xlsx_shared_strings(z)
    wb = ET.fromstring(z.read("xl/workbook.xml"))
    rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
    targets = {r.get("Id"): r.get("Target") for r in rels.iter(f"{_NS_PKG_REL}Relationship")}
    out: dict[str, dict] = {}
    for sheet in wb.iter(f"{_NS_MAIN}sheet"):
        target = targets.get(sheet.get(f"{_NS_REL}id"), "")
        target = target.lstrip("/")
        path = target if target.startswith("xl/") else "xl/" + target
        root = ET.fromstring(z.read(path))
        rows, formulas = [], 0
        for row in root.iter(f"{_NS_MAIN}row"):
            cells: dict[int, str] = {}
            for c in row.iter(f"{_NS_MAIN}c"):
                if c.find(f"{_NS_MAIN}f") is not None:
                    formulas += 1
                kind, v = c.get("t"), c.find(f"{_NS_MAIN}v")
                if kind == "s" and v is not None:
                    text = shared[int(v.text)]
                elif kind == "inlineStr":
                    text = "".join(t.text or "" for t in c.iter(f"{_NS_MAIN}t"))
                else:
                    text = v.text if v is not None and v.text is not None else ""
                cells[_col_index(c.get("r", "A1"))] = text
            width = max(cells) + 1 if cells else 0
            rows.append([cells.get(i, "") for i in range(width)])
        out[sheet.get("name")] = {"rows": rows, "formulas": formulas}
    return out


def read_docx_text(data: bytes) -> str:
    z = zipfile.ZipFile(io.BytesIO(data))
    root = ET.fromstring(z.read("word/document.xml"))
    paras = []
    for p in root.iter(f"{_NS_W}p"):
        paras.append("".join(t.text or "" for t in p.iter(f"{_NS_W}t")))
    return "\n".join(paras)


def read_dxf_layers(data: bytes) -> set[str] | None:
    """Layer names used by entities (group code 8) or defined in the LAYER table. None for binary DXF."""
    if data.startswith(b"AutoCAD Binary DXF"):
        return None
    lines = data.decode("utf-8", errors="replace").splitlines()
    layers: set[str] = set()
    in_layer_table = False
    for i in range(0, len(lines) - 1, 2):
        code, value = lines[i].strip(), lines[i + 1].strip()
        if code == "0":
            in_layer_table = value == "LAYER"
        elif code == "8":
            layers.add(value)
        elif code == "2" and in_layer_table:
            layers.add(value)
    return layers


# --------------------------------------------------------------------------------------------- checks

def _placeholder_cells(rows: list[list[str]], header: list[str], columns, tokens) -> list[str]:
    hits = []
    wanted = {norm(c) for c in columns or []}
    idx = range(len(header)) if columns is None else [i for i, h in enumerate(header) if header_keys(h) & wanted]
    for r, row in enumerate(rows, start=2):
        for i in idx:
            if i < len(row) and row[i].strip().lower() in tokens:
                hits.append(f"row {r} column '{header[i]}' = '{row[i]}'")
    return hits


def check_table(target: str, header: list[str], rows: list[list[str]], spec: dict, tokens) -> list[Finding]:
    found = []
    have = set().union(*(header_keys(h) for h in header)) if header else set()
    required = spec.get("required_columns", [])
    missing = [c for c in required if norm(c) not in have]
    found.append(Finding("columns", target, FAIL if missing else PASS,
                         f"missing {missing}" if missing else f"{len(required)} required columns present"))
    if spec.get("min_rows") is not None:
        n = sum(1 for r in rows if any(cell.strip() for cell in r))
        ok = n >= spec["min_rows"]
        found.append(Finding("min_rows", target, PASS if ok else FAIL, f"{n} rows, need {spec['min_rows']}"))
    scan = spec.get("placeholder_columns", "all")
    hits = _placeholder_cells(rows, header, None if scan == "all" else scan, tokens)
    found.append(Finding("placeholders", target, FAIL if hits else PASS, "; ".join(hits[:10])))
    for col in spec.get("numeric_columns", []):
        matches = [j for j, h in enumerate(header) if norm(col) in header_keys(h)]
        if not matches:
            continue
        i = matches[0]
        bad = [f"row {r}: '{row[i]}'" for r, row in enumerate(rows, start=2)
               if i < len(row) and row[i].strip() and not _is_number(row[i])]
        found.append(Finding("numeric", f"{target}:{col}", FAIL if bad else PASS, "; ".join(bad[:10])))
    return found


def _is_number(text: str) -> bool:
    t = text.strip().replace(",", "")
    t = re.sub(r"\s*[A-Za-z%°/]+[A-Za-z0-9%°/\.\^]*$", "", t)  # tolerate a trailing unit
    try:
        float(t)
        return True
    except ValueError:
        return False


def check_member(name: str, data: bytes, spec: dict, tokens) -> list[Finding]:
    kind = spec.get("kind") or os.path.splitext(name)[1].lstrip(".").lower()
    try:
        if kind == "csv":
            header, rows = read_csv_bytes(data)
            return check_table(name, header, rows, spec, tokens)
        if kind == "xlsx":
            return check_xlsx(name, data, spec, tokens)
        if kind == "json":
            return check_json(name, data, spec)
        if kind == "md":
            return check_text(name, data.decode("utf-8", errors="replace"), spec)
        if kind == "docx":
            return check_text(name, read_docx_text(data), spec)
        if kind == "dxf":
            return check_dxf(name, data, spec)
        if kind == "ifc":
            return check_ifc(name, data, spec)
        if kind == "py":
            compile(data, name, "exec")
            return [Finding("python_syntax", name, PASS)]
    except Exception as exc:  # unreadable file is a failure of the deliverable, not of the gate
        return [Finding("readable", name, FAIL, f"{type(exc).__name__}: {exc}")]
    return [Finding("readable", name, NOT_VERIFIED, f"no checker for kind '{kind}'")]


def check_xlsx(name: str, data: bytes, spec: dict, tokens) -> list[Finding]:
    book = read_xlsx_bytes(data)
    found = [Finding("readable", name, PASS, f"sheets {list(book)}")]
    by_norm = {norm(s): s for s in book}
    for sheet, sheet_spec in spec.get("sheets", {}).items():
        actual = by_norm.get(norm(sheet))
        if actual is None:
            found.append(Finding("sheet", f"{name}:{sheet}", FAIL, "sheet missing"))
            continue
        if isinstance(sheet_spec, list):
            sheet_spec = {"required_columns": sheet_spec}
        rows = book[actual]["rows"]
        header, body = (rows[0], rows[1:]) if rows else ([], [])
        if sheet_spec.get("layout") == "key_value":
            keys = {norm(r[0]) for r in rows if r}
            missing = [k for k in sheet_spec.get("required_keys", []) if norm(k) not in keys]
            found.append(Finding("keys", f"{name}:{actual}", FAIL if missing else PASS,
                                 f"missing {missing}" if missing else ""))
            hits = _placeholder_cells(rows, ["key", "value"], None, tokens)
            found.append(Finding("placeholders", f"{name}:{actual}", FAIL if hits else PASS, "; ".join(hits[:10])))
        else:
            found += check_table(f"{name}:{actual}", header, body, sheet_spec, tokens)
        if sheet_spec.get("requires_formulas"):
            n = book[actual]["formulas"]
            found.append(Finding("live_formulas", f"{name}:{actual}", PASS if n else FAIL, f"{n} formula cells"))
    return found


def _json_has(obj, dotted: str) -> bool:
    for part in dotted.split("."):
        if not isinstance(obj, dict) or part not in obj:
            return False
        obj = obj[part]
    return True


def check_json(name: str, data: bytes, spec: dict) -> list[Finding]:
    obj = json.loads(data.decode("utf-8"))
    missing = [k for k in spec.get("required_keys", []) if not _json_has(obj, k)]
    return [Finding("json_parse", name, PASS),
            Finding("json_keys", name, FAIL if missing else PASS, f"missing {missing}" if missing else "")]


def check_text(name: str, text: str, spec: dict) -> list[Finding]:
    found = [Finding("readable", name, PASS)]
    words = len(re.findall(r"[A-Za-z]{2,}", text))
    if spec.get("min_words"):
        ok = words >= spec["min_words"]
        found.append(Finding("min_words", name, PASS if ok else FAIL, f"{words} words, need {spec['min_words']}"))
    if spec.get("fenced_json"):
        blocks = _FENCED_JSON.findall(text)
        if len(blocks) != 1:
            found.append(Finding("fenced_json", name, FAIL, f"{len(blocks)} ```json blocks, need exactly 1"))
        else:
            try:
                obj = json.loads(blocks[0])
                missing = [k for k in spec.get("required_keys", []) if not _json_has(obj, k)]
                found.append(Finding("fenced_json", name, FAIL if missing else PASS,
                                     f"missing {missing}" if missing else ""))
            except json.JSONDecodeError as exc:
                found.append(Finding("fenced_json", name, FAIL, f"invalid JSON: {exc}"))
    for pattern in spec.get("required_patterns", []):
        ok = re.search(pattern, text, re.M) is not None
        found.append(Finding("pattern", f"{name}:{pattern}", PASS if ok else FAIL))
    return found


def check_dxf(name: str, data: bytes, spec: dict) -> list[Finding]:
    layers = read_dxf_layers(data)
    if layers is None:
        return [Finding("dxf_layers", name, NOT_VERIFIED, "binary DXF")]
    have = {norm(l) for l in layers}
    missing = [l for l in spec.get("layers", []) if norm(l) not in have]
    return [Finding("dxf_layers", name, FAIL if missing else PASS, f"missing {missing}" if missing else "")]


def check_ifc(name: str, data: bytes, spec: dict) -> list[Finding]:
    head = data[:4096].decode("utf-8", errors="replace")
    found = [Finding("ifc_step_header", name, PASS if head.startswith("ISO-10303-21") else FAIL)]
    schema = spec.get("schema")
    if schema:
        m = re.search(r"FILE_SCHEMA\s*\(\s*\(\s*'([^']+)'", head)
        got = m.group(1) if m else None
        found.append(Finding("ifc_schema", name, PASS if got and got.upper() == schema.upper() else FAIL,
                             f"declared {got!r}"))
    return found


def lint_register(name: str, header: list[str], rows: list[list[str]], rules: dict) -> list[Finding]:
    """Generic register hygiene. It cannot know whether a clause exists; that needs the evidence layer."""
    cols = {norm(h): i for i, h in enumerate(header)}
    doc_i, clause_i = cols.get(norm(rules.get("document_col", "document"))), cols.get(norm(rules.get("clause_col", "clause")))
    if doc_i is None or clause_i is None:
        return [Finding("register", name, FAIL, "document/clause columns not found")]
    rejected = [r.lower() for r in rules.get("rejected_documents", [])]
    problems = []
    limit = rules.get("rows_read")
    for n, row in enumerate(rows[:limit] if limit else rows, start=2):
        doc = row[doc_i].strip() if doc_i < len(row) else ""
        clause = row[clause_i].strip() if clause_i < len(row) else ""
        if not doc or not clause:
            problems.append(f"row {n}: empty document or clause")
        if any(r in doc.lower() for r in rejected):
            problems.append(f"row {n}: cites rejected document '{doc}'")
        if rules.get("max_clauses") and len([c for c in re.split(r"[;,]", clause) if c.strip()]) > rules["max_clauses"]:
            problems.append(f"row {n}: more than {rules['max_clauses']} clauses")
        if rules.get("max_numbers"):
            numbers = len(_NUMBER.findall(" ".join(row)))
            if numbers > rules["max_numbers"]:
                problems.append(f"row {n}: {numbers} numbers > {rules['max_numbers']}")
    return [Finding("register_lint", name, FAIL if problems else PASS, "; ".join(problems[:15]))]


# --------------------------------------------------------------------------------------------- driver

def _read(path: str) -> bytes:
    with open(path, "rb") as fh:
        return fh.read()


def check_deliverable(spec: dict, root: str, tokens) -> list[Finding]:
    path = spec["path"] if os.path.isabs(spec["path"]) else os.path.join(root, spec["path"])
    if not os.path.isfile(path):
        return [Finding("exists", spec["path"], FAIL, "file not found")]
    found = [Finding("exists", spec["path"], PASS, f"{os.path.getsize(path)} bytes")]
    if os.path.getsize(path) == 0:
        found.append(Finding("non_empty", spec["path"], FAIL, "empty file"))
    if spec.get("kind") != "zip":
        found += check_member(spec["path"], _read(path), spec, tokens)
        return found

    try:
        z = zipfile.ZipFile(path)
    except zipfile.BadZipFile as exc:
        return found + [Finding("zip_readable", spec["path"], FAIL, str(exc))]
    infos = [i for i in z.infolist() if not i.is_dir()]
    # Members are matched by basename; a single leading folder (for example output/) is tolerated.
    members = {os.path.basename(i.filename): i for i in infos}
    if spec.get("max_files") is not None:
        found.append(Finding("zip_file_count", spec["path"], PASS if len(infos) <= spec["max_files"] else FAIL,
                             f"{len(infos)} files"))
    if spec.get("max_bytes") is not None:
        size = os.path.getsize(path)
        found.append(Finding("zip_size", spec["path"], PASS if size <= spec["max_bytes"] else FAIL, f"{size} bytes"))
    expected = [m["name"] for m in spec.get("members", [])]
    missing = [m for m in expected if os.path.basename(m) not in members]
    found.append(Finding("zip_members", spec["path"], FAIL if missing else PASS,
                         f"missing {missing}" if missing else f"{len(expected)} expected members present"))
    if spec.get("exact_members"):
        extra = sorted(set(members) - {os.path.basename(m) for m in expected})
        found.append(Finding("zip_extra_members", spec["path"], FAIL if extra else PASS,
                             f"unexpected {extra}" if extra else ""))
    loose_dir = os.path.dirname(path)
    for m in spec.get("members", []):
        base = os.path.basename(m["name"])
        if base not in members:
            continue
        data = z.read(members[base])
        found += check_member(base, data, m, tokens)
        loose = os.path.join(loose_dir, m["name"])
        if os.path.isfile(loose) and _read(loose) != data:
            found.append(Finding("stale_archive", f"{spec['path']}:{base}", FAIL,
                                 "loose file differs from the archived copy; re-make the archive"))
        reg = m.get("register")
        if reg:
            if base.endswith(".xlsx"):
                book = read_xlsx_bytes(data)
                sheet = {norm(s): s for s in book}.get(norm(reg.get("sheet", "Register")))
                rows = book[sheet]["rows"] if sheet else []
            else:
                header, body = read_csv_bytes(data)
                rows = [header] + body if header else []
            found += lint_register(base, rows[0] if rows else [], rows[1:], reg)
    return found


def run(contract: dict, root: str) -> dict:
    tokens = {t.lower() for t in contract.get("placeholder_tokens", DEFAULT_PLACEHOLDERS)}
    findings: list[Finding] = []
    for spec in contract.get("deliverables", []):
        findings += check_deliverable(spec, root, tokens)
    counts = {s: sum(f.status == s for f in findings) for s in (PASS, FAIL, NOT_VERIFIED)}
    return {"release": counts[FAIL] == 0 and counts[NOT_VERIFIED] == 0, "counts": counts,
            "findings": [asdict(f) for f in findings]}


def main(argv: list[str] | None = None) -> int:
    import argparse
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("contract", help="deliverable contract JSON file")
    ap.add_argument("--root", default=".", help="directory that relative deliverable paths start from")
    args = ap.parse_args(argv)
    with open(args.contract, encoding="utf-8") as fh:
        report = run(json.load(fh), args.root)
    json.dump(report, sys.stdout, indent=1)
    print()
    return 0 if report["release"] else 1


if __name__ == "__main__":
    sys.exit(main())
