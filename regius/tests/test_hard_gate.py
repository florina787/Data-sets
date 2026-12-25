"""Tests of REGIUS's generic hard-gate support: requirement mining, deliverable inspection, release review.

All fixtures are synthetic; nothing here comes from a dev task.
"""

import asyncio
import csv
import io
import json
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "entry"))
sys.path.insert(0, str(ROOT / "tests"))
import inspect_tool as it  # noqa: E402
from test_entry_harness import serve  # noqa: E402  (sets the test environment first)
from test_entry_harness import FakeSession, call, reply, script  # noqa: E402


@pytest.fixture()
def project():
  base = Path(tempfile.mkdtemp(dir="/var/tmp"))  # not under /tmp: the harness ignores /tmp paths as deliverables
  root = base / "proj"
  (root / "criteria").mkdir(parents=True)
  (root / "letters").mkdir()
  (root / "old").mkdir()
  (root / "climate").mkdir()
  (root / "output").mkdir()
  (root / "criteria" / "SPEC_23_65_00_Towers.txt").write_text(
    "3.2.1 Approach\nThe approach shall not exceed 7 F at design conditions.\n3.2.2 Noise\nSound at the "
    "property line must be at most 55 dBA.\n")
  (root / "letters" / "LTR-019_Water.md").write_text("Annual makeup water shall be no more than 12,600 kgal.\n")
  (root / "old" / "OLD_Weather_CANCELLED.txt").write_text("This manual is cancelled and replaced by the 2025 data.\n")
  (root / "climate" / "station.csv").write_text("date,max_temp,min_temp\n2024-01-01,70,40\n")
  yield base, root
  shutil.rmtree(base, ignore_errors=True)


def make_zip(path, register_rows, report="Design basis.\n" * 60, extra=None):
  buf = io.StringIO()
  w = csv.writer(buf)
  w.writerow(["id", "document", "clause", "requirement", "value"])
  w.writerows(register_rows)
  with zipfile.ZipFile(path, "w") as z:
    z.writestr("constraint_register.csv", buf.getvalue())
    z.writestr("design_basis.md", report)
    for name, data in (extra or {}).items():
      z.writestr(name, data)


def test_mining_finds_requirements_and_supersession(project):
  base, root = project
  out = base / "regius"
  s = it.mine(str(root), str(out))
  assert s["requirement_statements"] == 3  # two in the spec, one in the letter
  assert s["documents_with_requirements"] == 2  # the climate CSV's max/min columns are not requirements
  assert s["supersession_hint_lines"] == 1
  rows = list(csv.DictReader(open(out / "requirement_candidates.tsv"), delimiter="\t"))
  assert {r["clause_guess"] for r in rows if "SPEC" in r["document"]} == {"3.2.1", "3.2.2"}
  assert (out / "project_files.txt").read_text().count("\n") == 4  # output/ is skipped


def test_inspect_reports_uncited_documents_with_digit_signatures(project):
  base, root = project
  it.mine(str(root), str(base / "regius"))
  z = root / "output" / "submission.zip"
  make_zip(z, [["R1", "Spec 23 65 00", "3.2.1", "approach", "7 F"]])
  rep = it.inspect(str(z), str(base / "regius" / "requirement_candidates.tsv"))
  reg = next(p["register"] for p in rep["parts"] if "register" in p)
  uncited = [d for d, _ in reg["documents_with_requirements_never_cited"]]
  assert uncited == ["letters/LTR-019_Water.md"]  # "Spec 23 65 00" matches SPEC_23_65_00_Towers.txt
  assert reg["rows"] == 1 and reg["cited_documents_matching_no_project_file"] == []


def test_inspect_xlsx_placeholders_text_numbers_and_formulas(tmp_path):
  openpyxl = pytest.importorskip("openpyxl")
  wb = openpyxl.Workbook()
  ws = wb.active
  ws.title = "Items"
  ws.append(["id", "cost", "total"])
  ws.append(["A", "1200", "=B2*2"])
  ws.append(["B", "TBD", None])
  path = tmp_path / "book.xlsx"
  wb.save(path)
  part = it.inspect(str(path))["parts"][0]
  assert part["rows"] == 2 and part["formulas"] == 1 and part["numbers_stored_as_text"] == 1
  assert part["placeholders"] == 1 and part["empty_cells"] == 1


def test_review_flags_are_generic_prompts():
  rep = {"parts": [
    {"table": "z:Register", "rows": 1, "empty_cells": 0, "placeholders": 0, "numbers_stored_as_text": 0,
     "register": {"rows": 1, "rows_missing_document_or_clause": 0, "rows_citing_superseded_words": 1,
                  "documents_with_requirements_never_cited": [["a/SPEC.pdf", 40]]}},
    {"file": "report.md", "characters": 178, "placeholders": 2}]}
  flags = serve.review_flags("/x/submission.zip", rep)
  text = " ".join(flags)
  assert "only 1 data row" in text and "never cites" in text and "a/SPEC.pdf" in text
  assert "superseded/cancelled" in text and "only 178 characters" in text and "2 placeholder" in text
  assert serve.review_flags("/x/s.zip", {"parts": [{"table": "t", "rows": 30, "empty_cells": 0}]}) == []


class RealSession(FakeSession):
  """Runs the harness's own inspector commands for real, on host paths standing in for the container."""

  async def exec(self, command, timeout_sec=120):
    if command.startswith("python3 "):
      self.events.append(("exec", command.split()[0:3]))
      r = subprocess.run(["bash", "-c", command], capture_output=True, text=True, timeout=timeout_sec)
      return {"exit_code": r.returncode, "output": r.stdout + r.stderr}
    if command.startswith("for p in "):
      names = command[len("for p in "):].split("; do")[0].split()
      missing = [n.strip("'") for n in names if not Path(n.strip("'")).exists()]
      return {"exit_code": 0, "output": "\n".join(missing)}
    return await super().exec(command, timeout_sec)

  async def write_file(self, path, content):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    Path(path).write_text(content)
    return len(content)


def test_release_review_then_release(project, monkeypatch):
  base, root = project
  monkeypatch.setattr(serve, "TOOL_DIR", str(base / "regius"))
  z = root / "output" / "submission.zip"
  instruction = f"You are working in `{root}`. Write your deliverable to `{z}`."
  s = RealSession(instruction)
  make_zip(z, [["R1", "Spec 23 65 00", "3.2.1", "approach", "7 F"]])  # one row: the review should object

  def fix_register(_payload):
    make_zip(z, [["R1", "Spec 23 65 00", "3.2.1", "approach", "7 F"],
                 ["R2", "Spec 23 65 00", "3.2.2", "noise", "55 dBA"],
                 ["R3", "LTR-019", "para 1", "makeup water", "12,600 kgal"]])

  seen = []
  script(monkeypatch, [reply({"text": "done v1"}), reply({"text": "done v2"})], seen)
  original = serve._post

  def post(payload, timeout):
    if len(seen) == 1:  # the model 'fixes' the register after the review
      fix_register(payload)
    return original(payload, timeout)

  monkeypatch.setattr(serve, "_post", post)
  out = asyncio.run(serve.Regius(s).solve())
  assert out == "done v2"
  first = json.dumps(seen[0])
  assert "REGIUS evidence index" in first and "requirement_candidates.tsv" in first  # mined before call 1
  review = json.dumps(seen[1])
  assert "REGIUS release review" in review and "LTR-019_Water.md" in review and "only 1 data row" in review
  assert any("release review 1" in line for line in s.logs)


def test_flags_left_open_after_max_reviews_go_into_final_message(project, monkeypatch):
  base, root = project
  monkeypatch.setattr(serve, "TOOL_DIR", str(base / "regius"))
  z = root / "output" / "submission.zip"
  s = RealSession(f"You are working in `{root}`. Write your deliverable to `{z}`.")
  make_zip(z, [["R1", "Spec 23 65 00", "3.2.1", "approach", "7 F"]], report="short")
  script(monkeypatch, [reply({"text": "done"})] * (serve.REVIEW_ROUNDS + 1))
  out = asyncio.run(serve.Regius(s).solve())
  assert out.startswith("done") and "flags still open after review" in out and "only 5 characters" in out


def test_no_python_in_container_skips_mining_quietly(monkeypatch):
  s = FakeSession("Produce /out/r.csv", files={"/out/r.csv": "x"})
  script(monkeypatch, [reply({"text": "ok"})])
  assert asyncio.run(serve.Regius(s).solve()) == "ok"
  assert any("requirement mining skipped" in line for line in s.logs)


def test_fake_zip_is_flagged(tmp_path):
  path = tmp_path / "submission.zip"
  path.write_text("not really a zip")
  flags = serve.review_flags(str(path), it.inspect(str(path)))
  assert any("not a valid zip" in f for f in flags)


def test_register_rows_without_clause_numbers_are_flagged(tmp_path):
  z = tmp_path / "reg.csv"
  z.write_text("id,document,clause,requirement\nR1,Spec 23 65 00,3.2.1,approach 7 F\nR2,Spec 23 65 00,General,noise\n")
  rep = it.inspect(str(z))
  reg = next(p["register"] for p in rep["parts"] if "register" in p)
  assert reg["rows_clause_without_number"] == 1
  assert any("no clause, section or table number" in f for f in serve.review_flags(str(z), rep))
