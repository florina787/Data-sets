"""REGIUS evidence and deliverable inspector (stdlib only; runs inside the task container).

Task-independent: it knows nothing about any particular task, answer or grader.

  python3 inspect_tool.py mine <project_dir> <out_dir> [<instruction_file>]
      Extracts normative statements ("shall", "must", "maximum", "not exceed", ...) with a clause guess from
      the project documents into <out_dir>/requirement_candidates.tsv, and lines that mention supersession or
      cancellation into <out_dir>/supersession_hints.tsv. Prints a JSON summary.

  python3 inspect_tool.py inspect <deliverable> [<candidates_tsv>]
      Opens a deliverable (zip, xlsx, csv, md, docx, ...) and reports its files, tables, headers, row counts,
      empty cells, placeholders, numbers stored as text and formulas. For a requirements register (a table
      with document and clause columns) it reports its size and which documents holding normative
      statements it never cites. Prints JSON.
"""

import csv
import io
import json
import os
import re
import shutil
import subprocess
import sys
import zipfile
from xml.etree import ElementTree as ET

TEXT_EXT = {".txt", ".md", ".csv", ".json", ".xml", ".sec", ".ies", ".html", ".htm", ".yaml", ".yml", ".tsv"}
SKIP_DIRS = {"output", "outputs", "submission", ".git", "__pycache__", "node_modules"}
MAX_BYTES = 30_000_000
NORMATIVE = re.compile(
  r"\b(shall|must|required|is not permitted|are not permitted|not be permitted|maximum|minimum|max\.|min\.|"
  r"not exceed|not to exceed|no more than|no less than|at least|at most|limited to|prohibited|in accordance with)\b",
  re.I)
CLAUSE = re.compile(
  r"^\s*((?:section|sec\.|clause|article|art\.|para(?:graph)?\.?|table|figure|fig\.|item|part)\s*[\w.\-]+|"
  r"\d+(?:\.\d+){1,5}[A-Za-z]?|[A-Z]\d{1,3}(?:\.\d+)+|\d{2} \d{2} \d{2}(?:\.\d+)?)\b", re.I)
STRONG = re.compile(r"\b(shall|must|is not permitted|are not permitted|not exceed|not to exceed|prohibited)\b", re.I)
DATA_EXT = {".csv", ".tsv", ".json", ".xml", ".xlsx", ".xlsm", ".ies"}
SUPERSEDE = re.compile(r"\b(supersed\w*|cancel+ed|cancel+ation|withdrawn|void|obsolete|replaced by|replaces|"
                       r"no longer (?:valid|applies|in effect)|not adopted|rescind\w*)\b", re.I)
PLACEHOLDER = re.compile(r"\b(TBD|TBC|TODO|FIXME|XXX+|lorem|placeholder|to be determined|N/?A\?)\b|\?\?", re.I)
NUMERIC = re.compile(r"^[-+]?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?([eE][-+]?\d+)?%?$")
NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
      "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
      "rel": "http://schemas.openxmlformats.org/package/2006/relationships",
      "w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}


# ---------- text extraction ----------
def docx_text(data: bytes) -> str:
  with zipfile.ZipFile(io.BytesIO(data)) as z:
    root = ET.fromstring(z.read("word/document.xml"))
  paras = []
  for p in root.iter(f"{{{NS['w']}}}p"):
    paras.append("".join(t.text or "" for t in p.iter(f"{{{NS['w']}}}t")))
  return "\n".join(paras)


def pdf_text(path: str) -> str:
  if shutil.which("pdftotext"):
    try:
      r = subprocess.run(["pdftotext", "-layout", path, "-"], capture_output=True, timeout=120)
      return r.stdout.decode("utf-8", "replace")
    except (subprocess.SubprocessError, OSError):
      return ""
  try:  # optional fallback
    import pypdf  # type: ignore
    return "\n".join((pg.extract_text() or "") for pg in pypdf.PdfReader(path).pages)
  except Exception:  # noqa: BLE001 - extraction is best effort
    return ""


def xlsx_tables(data: bytes) -> list[dict]:
  """Sheets of an xlsx as tables: {name, rows: [[cell...]], formulas, text_numbers}. Stdlib only."""
  out = []
  with zipfile.ZipFile(io.BytesIO(data)) as z:
    names = set(z.namelist())
    shared = []
    if "xl/sharedStrings.xml" in names:
      for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", NS):
        shared.append("".join(t.text or "" for t in si.iter(f"{{{NS['m']}}}t")))
    wb = ET.fromstring(z.read("xl/workbook.xml"))
    rels = {}
    if "xl/_rels/workbook.xml.rels" in names:
      for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels")).findall("rel:Relationship", NS):
        rels[r.get("Id")] = r.get("Target", "")
    for sh in wb.findall("m:sheets/m:sheet", NS):
      target = rels.get(sh.get(f"{{{NS['r']}}}id"), "")
      target = target.lstrip("/")
      path = target if target.startswith("xl/") else "xl/" + target
      if path not in names:
        continue
      rows, formulas, text_numbers = [], 0, 0
      for row in ET.fromstring(z.read(path)).iter(f"{{{NS['m']}}}row"):
        cells = {}
        for c in row.findall("m:c", NS):
          ref = c.get("r", "")
          col = 0
          for ch in re.match(r"[A-Z]*", ref).group(0):
            col = col * 26 + ord(ch) - 64
          t = c.get("t")
          f = c.find("m:f", NS)
          v = c.find("m:v", NS)
          if f is not None:
            formulas += 1
            val = "=" + (f.text or "")
          elif t == "s" and v is not None:
            val = shared[int(v.text)] if v.text and int(v.text) < len(shared) else ""
            text_numbers += bool(NUMERIC.match(val.strip()))
          elif t == "inlineStr":
            val = "".join(x.text or "" for x in c.iter(f"{{{NS['m']}}}t"))
            text_numbers += bool(NUMERIC.match(val.strip()))
          else:
            val = v.text if v is not None and v.text is not None else ""
          cells[max(col, 1)] = val
        if cells:
          width = max(cells)
          rows.append([cells.get(i, "") for i in range(1, width + 1)])
      out.append({"name": sh.get("name", "?"), "rows": rows, "formulas": formulas, "text_numbers": text_numbers})
  return out


def file_text(path: str, data: bytes | None = None) -> str:
  ext = os.path.splitext(path)[1].lower()
  try:
    if ext == ".pdf":
      return pdf_text(path) if data is None else ""
    if data is None:
      with open(path, "rb") as fh:
        data = fh.read(MAX_BYTES)
    if ext == ".docx":
      return docx_text(data)
    if ext in (".xlsx", ".xlsm"):
      return "\n".join("\t".join(str(c) for c in r) for t in xlsx_tables(data) for r in t["rows"])
    if ext in TEXT_EXT or ext == "":
      return data.decode("utf-8", "replace")
  except Exception:  # noqa: BLE001 - a broken file is skipped, not fatal
    return ""
  return ""


# ---------- mining ----------
STATUS_PATH = re.compile(r"(supersed|cancel|withdrawn|obsolete|void|archive|old[/_-]|_old\b|retired)", re.I)
REFERENCE_PATH = re.compile(r"(^|/)(reference|references|ref|background|informative|info|library)(/|$)"
                            r"|(^|/)[^/]*(readme|license|licence|copying|changelog)[^/]*$", re.I)


def doc_ids(rel: str) -> set[str]:
  """Identifiers of a document (from its file name) that another document would use to cite it."""
  stem = os.path.splitext(os.path.basename(rel))[0]
  toks = doc_tokens(stem) | doc_tokens(stem.replace("_", " "))
  # keep identifier-like tokens only: a digit signature, or a token mixing letters and digits
  return {t for t in toks if t.startswith("#") or (any(c.isdigit() for c in t) and any(c.isalpha() for c in t))}


def authority(rel: str) -> str:
  if STATUS_PATH.search(rel):
    return "superseded-or-cancelled?"
  if REFERENCE_PATH.search(rel):
    return "reference?"
  return ""


def mine(root: str, out_dir: str, instruction: str | None = None) -> dict:
  """Two passes: extract every document's text, then rank documents by authority and write the index.

  Ranking is a hint for the model, never a verdict: (1) documents named in the task instruction,
  (2) documents cited by more other project documents, (3) the rest; documents whose path marks them as
  superseded/cancelled or reference-only go last and are labelled.
  """
  os.makedirs(out_dir, exist_ok=True)
  texts: dict[str, str] = {}
  all_files: list[str] = []
  for dirpath, dirnames, files in os.walk(root):
    dirnames[:] = [d for d in dirnames if d.lower() not in SKIP_DIRS and not d.startswith(".")]
    for name in sorted(files):
      path = os.path.join(dirpath, name)
      rel = os.path.relpath(path, root)
      all_files.append(rel)
      try:
        if os.path.getsize(path) > MAX_BYTES:
          continue
      except OSError:
        continue
      text = file_text(path)
      if text.strip():
        texts[rel] = text
  instr = ""
  if instruction and os.path.exists(instruction):
    with open(instruction, errors="replace") as fh:
      instr = fh.read()
  # citations: which other documents (and the instruction) mention each document's identifiers
  tok_cache = {rel: doc_tokens(t) for rel, t in texts.items()}
  instr_toks = doc_tokens(instr) if instr else set()
  rank: dict[str, dict] = {}
  instr_words = set(re.findall(r"[a-z]{4,}", instr.lower()))

  def is_instruction(text: str) -> bool:  # the task's own instruction, copied into the project folder
    if len(instr_words) < 20 or not text or len(text) > 3 * len(instr) + 2000:
      return False
    words = set(re.findall(r"[a-z]{4,}", text.lower()))
    return len(instr_words & words) >= 0.8 * len(instr_words)

  for rel in all_files:
    ids = doc_ids(rel)
    cited_by = sum(1 for other, toks in tok_cache.items() if other != rel and ids and ids & toks)
    label = authority(rel)
    if is_instruction(texts.get(rel, "")):
      label = "task-instruction"
    rank[rel] = {"authority": label, "cited_by": cited_by, "in_instruction": bool(ids and ids & instr_toks)}

  def order(rel: str):
    r = rank.get(rel, {})
    return (bool(r.get("authority")), not r.get("in_instruction"), -r.get("cited_by", 0), rel)

  cand_path = os.path.join(out_dir, "requirement_candidates.tsv")
  hint_path = os.path.join(out_dir, "supersession_hints.tsv")
  per_doc, doc_hints, n_hints = {}, {}, 0
  with open(cand_path, "w", newline="") as cf, open(hint_path, "w", newline="") as hf:
    cw, hw = csv.writer(cf, delimiter="\t"), csv.writer(hf, delimiter="\t")
    cw.writerow(["document", "authority_hint", "line", "clause_guess", "statement"])
    hw.writerow(["document", "line", "text"])
    for rel in sorted(texts, key=order):
      rule = STRONG if os.path.splitext(rel)[1].lower() in DATA_EXT else NORMATIVE
      clause, hints = "", 0
      for i, raw in enumerate(texts[rel].splitlines(), 1):
        line = " ".join(raw.split())
        if not line:
          continue
        m = CLAUSE.match(line)
        if m:
          clause = m.group(1)
        if rule.search(line) and len(line) >= 15:
          cw.writerow([rel, rank[rel]["authority"], i, clause, line[:300]])
          per_doc[rel] = per_doc.get(rel, 0) + 1
        if SUPERSEDE.search(line):
          hw.writerow([rel, i, line[:300]])
          hints += 1
      doc_hints[rel] = hints
      n_hints += hints
  with open(os.path.join(out_dir, "project_files.txt"), "w") as fh:
    fh.write("\n".join(all_files) + "\n")
  docs_path = os.path.join(out_dir, "requirement_documents.tsv")
  with open(docs_path, "w", newline="") as fh:
    w = csv.writer(fh, delimiter="\t")
    w.writerow(["document", "named_in_instruction", "cited_by_other_documents", "authority_hint",
                "requirement_statements", "supersession_mentions", "aliases"])
    for rel in sorted(all_files, key=order):
      r = rank[rel]
      w.writerow([rel, "yes" if r["in_instruction"] else "", r["cited_by"], r["authority"],
                  per_doc.get(rel, 0), doc_hints.get(rel, 0), " ".join(sorted(defined_acronyms(texts.get(rel, ""))))])
  governing = [d for d in per_doc if not rank[d]["authority"]]
  return {"documents_scanned": len(texts), "documents_with_requirements": len(per_doc),
          "requirement_statements": sum(per_doc.values()),
          "statements_in_unlabelled_documents": sum(per_doc[d] for d in governing),
          "labelled_superseded_or_reference": sorted(d for d in all_files if rank[d]["authority"])[:30],
          "supersession_hint_lines": n_hints,
          "top_documents": [[d, per_doc.get(d, 0)] for d in sorted(per_doc, key=order)[:15]],
          "candidates": cand_path, "hints": hint_path, "documents": docs_path}


# ---------- inspection ----------
def table_report(name: str, rows: list[list], formulas: int = 0, text_numbers: int = 0) -> dict:
  header = [str(h).strip() for h in rows[0]] if rows else []
  body = rows[1:]
  empty = sum(1 for r in body for i in range(len(header)) if i >= len(r) or not str(r[i]).strip())
  placeholders = sum(1 for r in body for c in r if PLACEHOLDER.search(str(c)))
  rep = {"table": name, "header": header[:40], "rows": len(body), "empty_cells": empty,
         "placeholders": placeholders, "formulas": formulas, "numbers_stored_as_text": text_numbers}
  low = [h.lower() for h in header]
  doc_col = next((i for i, h in enumerate(low) if "document" in h or h in ("doc", "source", "authority")), None)
  clause_col = next((i for i, h in enumerate(low) if "clause" in h or "section" in h or "reference" in h), None)
  if doc_col is not None and clause_col is not None or "register" in name.lower():
    cited = [str(r[doc_col]).strip() for r in body if doc_col is not None and doc_col < len(r)]
    pairs = {(str(r[doc_col]).strip().lower(), str(r[clause_col]).strip().lower()) for r in body
             if doc_col is not None and clause_col is not None and max(doc_col, clause_col) < len(r)}
    rep["register"] = {"rows": len(body), "distinct_documents": len({c.lower() for c in cited if c}),
                       "distinct_document_clause_pairs": len(pairs),
                       "rows_missing_document_or_clause": sum(
                         1 for r in body if doc_col is None or clause_col is None
                         or max(doc_col, clause_col) >= len(r) or not str(r[doc_col]).strip()
                         or not str(r[clause_col]).strip()),
                       "rows_citing_superseded_words": sum(1 for c in cited if SUPERSEDE.search(c)),
                       "rows_clause_without_number": sum(
                         1 for r in body if clause_col is not None and clause_col < len(r)
                         and str(r[clause_col]).strip() and not re.search(r"\d", str(r[clause_col]))),
                       "_cited": cited}
  return rep


def parse_member(name: str, data: bytes) -> list[dict]:
  ext = os.path.splitext(name)[1].lower()
  try:
    if ext in (".xlsx", ".xlsm"):
      return [table_report(f"{name}:{t['name']}", t["rows"], t["formulas"], t["text_numbers"])
              for t in xlsx_tables(data)]
    if ext in (".csv", ".tsv"):
      text = data.decode("utf-8-sig", "replace")
      rows = list(csv.reader(io.StringIO(text), delimiter="\t" if ext == ".tsv" else ","))
      return [table_report(name, rows)]
    if ext in (".md", ".txt", ".docx", ".json", ".py"):
      text = docx_text(data) if ext == ".docx" else data.decode("utf-8", "replace")
      return [{"file": name, "characters": len(text), "placeholders": len(PLACEHOLDER.findall(text))}]
  except Exception as exc:  # noqa: BLE001
    return [{"file": name, "error": f"cannot parse: {type(exc).__name__}: {str(exc)[:120]}"}]
  return [{"file": name, "bytes": len(data)}]


def doc_tokens(text: str) -> set[str]:
  """Identifier-like tokens used to match a citation to a document file name: long words, identifiers
  with a digit, and digit signatures (e.g. "23 65 00", "23_65_00" and "236500" all give "#236500")."""
  low = re.sub(r"[\u2010-\u2015\u2212]", "-", text.lower())  # en/em dashes and minus signs as hyphens
  toks = set(re.findall(r"[a-z0-9]+(?:[-_.][a-z0-9]+)*", low))
  out = {t for t in toks if (any(ch.isdigit() for ch in t) and len(t) >= 3) or len(t) >= 7}
  out |= {t for t in re.findall(r"[a-z0-9]+", low) if len(t) >= 7 or (len(t) >= 3 and any(c.isdigit() for c in t)
                                                                      and any(c.isalpha() for c in t))}
  for run in re.findall(r"\d+(?:[\s_.\-/]+\d+)+", low):  # runs of number groups
    sig = re.sub(r"\D", "", run)
    if len(sig) >= 4:
      out.add("#" + sig)
  out |= {"#" + d for d in re.findall(r"(?<![\d.])\d{5,}(?![\d.])", low)}  # one long number: "337102"
  for letters, digits in re.findall(r"\b([a-z]{2,6})[\s_\-.]*(\d+(?:[\s_\-.]+\d+)*)", low):  # "LTR 019"
    out.add(f"{letters}:{re.sub(r'[^0-9]', '', digits)}")
  return out


ACRONYM_DEF = re.compile(r"((?:[A-Z][a-z]+[\s-]+){1,6}[A-Z][a-z]+)\s*\(([A-Z][A-Z0-9]{2,7})\)")


def defined_acronyms(text: str) -> set[str]:
  """Acronyms a document defines for itself near its start ("Installation Electrical Design Standard (IEDS)"):
  accepted only when the letters are the initials of the phrase before them."""
  out = set()
  for phrase, acr in ACRONYM_DEF.findall(text[:3000]):
    initials = "".join(w[0] for w in re.split(r"[\s-]+", phrase) if w)
    if initials.endswith(acr) or initials == acr:
      out.add("acr:" + acr.lower())
  return out


def citation_acronyms(text: str) -> set[str]:
  """Stand-alone acronyms in a citation (not the prefix of a numbered identifier, as in "UFC 3-550-01")."""
  return {"acr:" + a.lower() for a in re.findall(r"\b([A-Z][A-Z0-9]{2,7})\b(?![\s_\-.]*\d)", text)}


def inspect(path: str, candidates: str | None = None) -> dict:
  rep: dict = {"deliverable": path, "exists": os.path.exists(path)}
  if not rep["exists"]:
    return rep
  rep["bytes"] = os.path.getsize(path)
  parts = []
  if zipfile.is_zipfile(path) and not path.lower().endswith((".xlsx", ".xlsm", ".docx")):
    with zipfile.ZipFile(path) as z:
      bad = z.testzip()
      rep["zip_members"] = [i.filename for i in z.infolist() if not i.is_dir()]
      rep["zip_corrupt_member"] = bad
      for i in z.infolist():
        if not i.is_dir():
          parts += parse_member(i.filename, z.read(i.filename))
  else:
    if path.lower().endswith(".zip"):
      rep["not_a_valid_zip"] = True
    with open(path, "rb") as fh:
      parts += parse_member(os.path.basename(path), fh.read())
  registers = [p for p in parts if "register" in p]
  if candidates and os.path.exists(candidates) and registers:
    cand_docs: dict[str, int] = {}
    with open(candidates, newline="") as fh:
      for row in csv.DictReader(fh, delimiter="\t"):
        cand_docs[row["document"]] = cand_docs.get(row["document"], 0) + 1
    aliases: dict[str, set[str]] = {}
    labelled: set[str] = set()
    docs_tsv = os.path.join(os.path.dirname(candidates), "requirement_documents.tsv")
    if os.path.exists(docs_tsv):
      with open(docs_tsv, newline="") as fh:
        for row in csv.DictReader(fh, delimiter="\t"):
          aliases[row["document"]] = set((row.get("aliases") or "").split())
          if row.get("authority_hint"):
            labelled.add(row["document"])
    for p in registers:
      cited_toks = set()
      for c in p["register"]["_cited"]:
        cited_toks |= doc_tokens(c) | citation_acronyms(c)
      uncited = []
      for doc, n in sorted(cand_docs.items(), key=lambda kv: -kv[1]):
        stem = os.path.splitext(os.path.basename(doc))[0]
        toks = doc_tokens(stem.replace("_", " ")) | doc_tokens(stem) | aliases.get(doc, set())
        if toks and not toks & cited_toks and not authority(doc) and doc not in labelled:
          uncited.append([doc, n])
      p["register"]["documents_with_requirements_never_cited"] = uncited[:25]
      file_toks = set()
      listing = os.path.join(os.path.dirname(candidates), "project_files.txt")
      names = list(cand_docs)
      if os.path.exists(listing):
        with open(listing) as fh:
          names += [line.strip() for line in fh if line.strip()]
      for doc in names:
        stem = os.path.splitext(os.path.basename(doc))[0]
        file_toks |= doc_tokens(stem) | doc_tokens(stem.replace("_", " "))
      unmatched = sorted({c for c in p["register"]["_cited"] if c and not doc_tokens(c) & file_toks})
      p["register"]["cited_documents_matching_no_project_file"] = unmatched[:25]
      p["register"]["candidate_documents"] = len(cand_docs)
  for p in registers:
    p["register"].pop("_cited", None)
  rep["parts"] = parts
  return rep


# ---------- deliverable state, archive freshness, checkpoints ----------
def sha256(path: str) -> str:
  import hashlib
  h = hashlib.sha256()
  with open(path, "rb") as fh:
    for block in iter(lambda: fh.read(1 << 20), b""):
      h.update(block)
  return h.hexdigest()


def zip_sync(path: str, search: list[str], skip: str = "") -> list[dict]:
  """Members of a zip that have a same-named file on disk that is newer than the zip and differs from the
  member: the archive was not rebuilt after that file changed. Generic: names are matched, not tasks."""
  import hashlib
  if not zipfile.is_zipfile(path):
    return []
  zmtime = os.path.getmtime(path)
  with zipfile.ZipFile(path) as z:
    members = {os.path.basename(i.filename): i.filename for i in z.infolist() if not i.is_dir()}
    digests = {b: hashlib.sha256(z.read(n)).hexdigest() for b, n in members.items()}
  stale, seen, walked = [], set(), 0
  for top in search:
    for dirpath, dirnames, files in os.walk(top):
      dirnames[:] = [d for d in dirnames if not d.startswith(".") and d not in ("node_modules", "__pycache__")
                     and not (skip and os.path.join(dirpath, d).startswith(skip))]
      for name in files:
        walked += 1
        if walked > 50_000:
          return stale
        if name not in members:
          continue
        f = os.path.join(dirpath, name)
        if f in seen or os.path.abspath(f) == os.path.abspath(path):
          continue
        seen.add(f)
        try:
          if os.path.getmtime(f) > zmtime + 1 and os.path.getsize(f) < MAX_BYTES and sha256(f) != digests[name]:
            stale.append({"member": members[name], "newer_file": f})
        except OSError:
          continue
  return stale


HARNESS_FILES = {"inspect_tool.py", "instruction.md", "requirement_candidates.tsv", "requirement_documents.tsv",
                 "supersession_hints.tsv", "project_files.txt", "manifest.json"}


def workspace(search: list[str], skip: str, exclude: set[str]) -> dict:
  """Newest modification time of working files (not the deliverables, not the harness's own files):
  evidence that the model is producing something even while the deliverable itself is unchanged."""
  latest, n, walked = 0.0, 0, 0
  for top in search:
    for dirpath, dirnames, files in os.walk(top):
      dirnames[:] = [d for d in dirnames if not d.startswith(".") and d not in ("node_modules", "__pycache__")
                     and not (skip and os.path.join(dirpath, d).startswith(skip))]
      for name in files:
        walked += 1
        if walked > 50_000:
          return {"latest_mtime": latest, "files": n}
        f = os.path.join(dirpath, name)
        if name in HARNESS_FILES or os.path.abspath(f) in exclude:
          continue
        try:
          m = os.path.getmtime(f)
        except OSError:
          continue
        n += 1
        latest = max(latest, m)
  return {"latest_mtime": latest, "files": n}


def state(paths: list[str], candidates: str | None, search: list[str], skip: str = "") -> dict:
  """One call for everything the harness checks: hash, time, size, inspection and archive freshness."""
  out = {}
  for p in paths:
    if not os.path.exists(p):
      out[p] = {"exists": False}
      continue
    st = os.stat(p)
    entry = {"exists": True, "sha256": sha256(p), "mtime": st.st_mtime, "size": st.st_size}
    try:
      entry["report"] = inspect(p, candidates)
    except Exception as exc:  # pylint: disable=broad-except
      entry["report"] = {"deliverable": p, "exists": True, "parse_failure": f"{type(exc).__name__}: {exc}"[:300]}
    if p.lower().endswith(".zip"):
      entry["stale_members"] = zip_sync(p, [d for d in search if os.path.isdir(d)], skip)
    out[p] = entry
  roots = [d for d in search if os.path.isdir(d)]
  return {"files": out, "workspace": workspace(roots, skip, {os.path.abspath(p) for p in paths})}


def checkpoint(store: str, label: str, paths: list[str]) -> dict:
  import shutil
  dest = os.path.join(store, label)
  os.makedirs(dest, exist_ok=True)
  saved = {}
  for i, p in enumerate(paths):
    if os.path.exists(p):
      target = os.path.join(dest, f"{i}_{os.path.basename(p)}")
      shutil.copy2(p, target)
      saved[p] = {"copy": target, "sha256": sha256(target)}
  return {"label": label, "files": saved}


def restore(store: str, label: str, paths: list[str]) -> dict:
  import shutil
  src = os.path.join(store, label)
  done = {}
  for i, p in enumerate(paths):
    c = os.path.join(src, f"{i}_{os.path.basename(p)}")
    if os.path.exists(c):
      os.makedirs(os.path.dirname(p) or "/", exist_ok=True)
      shutil.copy2(c, p)
      done[p] = sha256(p)
  return {"restored": done}


WORLD_SKIP_DIRS = {"__pycache__", "node_modules", ".git", ".venv", "site-packages"}
WORLD_MAX_FILES = 200_000


def _world_walk(roots: list[str]) -> dict[str, list]:
  """path -> [size, mtime_ns] for every regular file under the roots (symlinks are not followed)."""
  out: dict[str, list] = {}
  seen_real: set[str] = set()
  for top in roots:
    real = os.path.realpath(top)
    if not os.path.isdir(real) or real in seen_real:
      continue
    seen_real.add(real)
    for dirpath, dirnames, files in os.walk(real):
      dirnames[:] = [d for d in dirnames if d not in WORLD_SKIP_DIRS]
      for name in files:
        f = os.path.join(dirpath, name)
        try:
          st = os.lstat(f)
        except OSError:
          continue
        if not os.path.isfile(f) or os.path.islink(f):
          continue
        out[f] = [st.st_size, st.st_mtime_ns]
        if len(out) >= WORLD_MAX_FILES:
          return out
  return out


def world_snapshot(out: str, roots: list[str]) -> dict:
  """Records the state of the task's world (workspace and app storage) before the agent acts."""
  snap = {"roots": roots, "files": _world_walk(roots)}
  os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
  with open(out, "w") as fh:
    json.dump(snap, fh)
  return {"files": len(snap["files"]), "roots": [r for r in roots if os.path.isdir(r)]}


def world_diff(base: str, skip: str = "") -> dict:
  """Files created, changed or deleted since the snapshot: in a tool world, these are the agent's results.
  Files under an app's storage folder are reported per app, as recorded actions."""
  with open(base) as fh:
    snap = json.load(fh)
  before = snap["files"]
  now = _world_walk(snap["roots"])
  skip = os.path.realpath(skip) if skip else ""
  created = sorted(p for p in now if p not in before and not (skip and p.startswith(skip)))
  changed = sorted(p for p in now if p in before and now[p] != before[p] and not (skip and p.startswith(skip)))
  deleted = sorted(p for p in before if p not in now)
  apps: dict[str, int] = {}
  for p in created + changed:
    m = re.search(r"/\.apps_data/([^/]+)/", p)
    if m:
      apps[m.group(1)] = apps.get(m.group(1), 0) + 1
  docs = [p for p in created + changed if "/.apps_data/" not in p]
  return {"created": created[:200], "changed": changed[:200], "deleted": deleted[:200], "documents": docs[:100],
          "app_changes": apps}


def _opts(argv: list[str]) -> tuple[dict, list[str]]:
  opts, rest = {}, []
  it_ = iter(argv)
  for a in it_:
    if a == "--":
      rest += list(it_)
      break
    if a.startswith("--"):
      opts[a[2:]] = next(it_, "")
    else:
      rest.append(a)
  return opts, rest


def main(argv: list[str]) -> int:
  if len(argv) >= 3 and argv[0] == "mine":
    print(json.dumps(mine(argv[1], argv[2], argv[3] if len(argv) > 3 else None)))
    return 0
  if len(argv) >= 2 and argv[0] == "inspect":
    print(json.dumps(inspect(argv[1], argv[2] if len(argv) > 2 else None)))
    return 0
  if argv and argv[0] in ("world-snapshot", "world-diff"):
    opts, rest = _opts(argv[1:])
    if argv[0] == "world-snapshot":
      res = world_snapshot(opts["out"], [d for d in opts.get("roots", "").split(",") if d])
    else:
      res = world_diff(opts["base"], opts.get("skip", ""))
    print(json.dumps(res))
    return 0
  if argv and argv[0] in ("state", "checkpoint", "restore"):
    opts, paths = _opts(argv[1:])
    if argv[0] == "state":
      res = state(paths, opts.get("cands") or None, [d for d in opts.get("search", "").split(",") if d],
                  opts.get("skip", ""))
    elif argv[0] == "checkpoint":
      res = checkpoint(opts["store"], opts["label"], paths)
    else:
      res = restore(opts["store"], opts["label"], paths)
    print(json.dumps(res))
    return 0
  print(__doc__)
  return 2


if __name__ == "__main__":
  sys.exit(main(sys.argv[1:]))
