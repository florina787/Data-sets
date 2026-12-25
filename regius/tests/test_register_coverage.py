"""Precision and recall of the register-coverage check (documents with requirement language that a register
never cites) on a small labelled synthetic benchmark. All names are invented: nothing comes from a task or
grader. Cases cover citation conventions (spaced or compact numbers, underscores, acronyms defined in the
document, letter and RFI numbers), irrelevant reference documents and superseded documents."""

import csv
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "entry"))
import inspect_tool as it  # noqa: E402

INSTRUCTION = ("You are the engineer of record for the cooling plant upgrade. Produce the constraint register and the "
               "design report from the project documents. The design shall comply with the adopted criteria, letters "
               "and requests for information; superseded documents must not govern. Every deliverable must be placed "
               "in output/ before the deadline, with calculations traceable to their sources.\n")
DOCS = {  # path -> text; every document has requirement language
  "criteria/UFC_3-550-01_Exterior_Power.txt": "Unified Facilities Criteria 3-550-01\n3-11.2 Conduit shall be encased.\n",
  "criteria/UFC_3-520-01_Interior_Power.txt": "3.1 Feeders shall be sized for 125 percent.\n",
  "specs/UFGS_33_71_02_Underground.txt": "SECTION 33 71 02\n3.7 Duct shall slope 3 in per 100 ft.\n",
  "letters/LTR-019_Water_Allocation.md": "Annual makeup water shall not exceed 12,600 kgal.\n",
  "standards/Installation_Electrical_Design_Standard_Rev3.txt":
    "Installation Electrical Design Standard (IEDS), Revision 3\n4.8 Spare ducts must be one third.\n",
  "rfi/RFI-031_Response_Setpoints.txt": "Response: the setpoint shall be 85 F.\n",
  "reference/Airfield_Construction_Manual.txt": "".join(f"Item {i} shall be compacted.\n" for i in range(40)),
  "old/Installation_Electrical_Design_Standard_Rev2_SUPERSEDED.txt": "Spare ducts shall be one quarter.\n",
  "tools/README_dataset.txt": "Users must cite the dataset. Files shall not be renamed.\n",
  "tools/LICENSE.txt": "Redistributions must retain this notice.\n",
  "task.md": "# Task\n\n" + INSTRUCTION.replace("output/", "`output/`"),  # same words, other formatting
  "tools/EnergyPlus_LICENSE.txt": "Redistributions must retain this notice.\n",
}
GOVERNING = [d for d in DOCS if not d.startswith(("reference/", "old/", "tools/")) and d != "task.md"]

# (register document cells, documents that are genuinely not cited)
CASES = {
  "all cited, mixed conventions": (
    ["UFC 3-550-01", "Unified Facilities Criteria (UFC) 3-520-01", "UFGS 33 71 02", "Letter LTR-019",
     "IEDS Rev 3", "RFI 031 response"], []),
  "compact and underscore styles": (
    ["UFC_3-550-01", "UFC 3–520–01", "UFGS 337102", "LTR 019", "Installation Electrical Design Standard Rev 3",
     "RFI-031"], []),
  "two governing documents omitted": (
    ["UFC 3-550-01", "UFGS 33 71 02", "LTR-019", "RFI-031"],
    ["criteria/UFC_3-520-01_Interior_Power.txt", "standards/Installation_Electrical_Design_Standard_Rev3.txt"]),
  "family name only does not cite every member": (
    ["UFC 3-550-01", "UFGS 33 71 02", "LTR-019", "IEDS", "RFI-031", "Electrical criteria (general)"],
    ["criteria/UFC_3-520-01_Interior_Power.txt"]),
  "one row only": (["UFC 3-550-01"], [d for d in GOVERNING if "3-550-01" not in d]),
}


@pytest.fixture(scope="module")
def project(tmp_path_factory):
  base = tmp_path_factory.mktemp("cov")
  for rel, text in DOCS.items():
    p = base / "proj" / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(text)
  (base / "instruction.md").write_text(INSTRUCTION)
  it.mine(str(base / "proj"), str(base / "idx"), str(base / "instruction.md"))
  return base


def uncited_for(base, cells):
  reg = base / "reg.csv"
  with open(reg, "w", newline="") as fh:
    w = csv.writer(fh)
    w.writerow(["id", "document", "clause", "requirement"])
    for i, c in enumerate(cells):
      w.writerow([f"R{i}", c, "1.1", "x"])
  rep = it.inspect(str(reg), str(base / "idx" / "requirement_candidates.tsv"))
  r = next(p["register"] for p in rep["parts"] if "register" in p)
  return {d for d, _ in r["documents_with_requirements_never_cited"]}


def test_register_coverage_precision_and_recall(project):
  tp = fp = fn = 0
  report = []
  for name, (cells, expected) in CASES.items():
    got = uncited_for(project, cells)
    exp = set(expected)
    tp += len(got & exp)
    fp += len(got - exp)
    fn += len(exp - got)
    report.append(f"{name}: false alarms {sorted(got - exp)}; missed {sorted(exp - got)}")
    assert not any(d.startswith(("reference/", "old/", "tools/")) or d == "task.md" for d in got), name
  precision = tp / (tp + fp) if tp + fp else 1.0
  recall = tp / (tp + fn) if tp + fn else 1.0
  print(f"\nregister coverage: precision {precision:.2f}, recall {recall:.2f} (tp {tp}, fp {fp}, fn {fn})")
  print("\n".join(report))
  assert precision >= 0.9 and recall >= 0.9, "\n".join(report)
