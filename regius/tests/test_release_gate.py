"""Unit tests for the Release Gate, on synthetic fixtures only (no competition data)."""

import json
import os
import zipfile

import openpyxl
import pytest

from regius import release_gate as rg

DOCX_CT = ('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/'
           'content-types"><Default Extension="xml" ContentType="application/xml"/></Types>')


def make_docx(path, paragraphs):
    body = "".join(f"<w:p><w:r><w:t>{p}</w:t></w:r></w:p>" for p in paragraphs)
    doc = ('<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
           f"<w:body>{body}</w:body></w:document>")
    with zipfile.ZipFile(path, "w") as z:
        z.writestr("[Content_Types].xml", DOCX_CT)
        z.writestr("word/document.xml", doc)


def make_xlsx(path, sheets, formula=False):
    wb = openpyxl.Workbook()
    wb.remove(wb.active)
    for name, rows in sheets.items():
        ws = wb.create_sheet(name)
        for row in rows:
            ws.append(row)
        if formula:
            ws.cell(row=2, column=3, value="=A2*B2")
    wb.save(path)


def dxf_text(layers):
    out = ["0", "SECTION", "2", "ENTITIES"]
    for layer in layers:
        out += ["0", "LINE", "8", layer, "10", "0", "20", "0", "11", "1", "21", "1"]
    out += ["0", "ENDSEC", "0", "EOF"]
    return "\n".join(out) + "\n"


def statuses(report, check):
    return [f["status"] for f in report["findings"] if f["check"] == check]


@pytest.fixture
def package(tmp_path):
    out = tmp_path / "output"
    out.mkdir()
    (out / "plan.csv").write_text("Circuit_ID,Flow (gpm),Stage\nC1,120,FLUSH\nC2,95.5,RINSE\n")
    make_xlsx(out / "register.xlsx", {"Register": [["document", "clause", "value"],
                                                   ["Spec 01 00 00", "3.2.1", "10 ft"]]})
    (out / "basis.md").write_text("Design basis.\n\n```json\n{\"pads\": {\"P1\": {\"cost\": 1}}}\n```\n" + "word " * 30)
    (out / "plan.dxf").write_text(dxf_text(["S-DECK-ZONE", "GRID"]))
    with zipfile.ZipFile(out / "submission.zip", "w") as z:
        for name in ("plan.csv", "register.xlsx", "basis.md", "plan.dxf"):
            z.write(out / name, name)
    contract = {"deliverables": [{
        "path": "output/submission.zip", "kind": "zip", "max_files": 10, "exact_members": True,
        "members": [
            {"name": "plan.csv", "required_columns": ["circuit id", "flow-gpm", "stage"], "numeric_columns": ["flow"]},
            {"name": "register.xlsx", "sheets": {"register": ["Document", "Clause"]},
             "register": {"sheet": "Register", "max_clauses": 3, "max_numbers": 8,
                          "rejected_documents": ["Rev A (superseded)"]}},
            {"name": "basis.md", "min_words": 20, "fenced_json": True, "required_keys": ["pads.P1.cost"]},
            {"name": "plan.dxf", "layers": ["s_deck_zone", "GRID"]},
        ]}]}
    return tmp_path, out, contract


def test_valid_package_releases(package):
    root, _, contract = package
    report = rg.run(contract, str(root))
    assert report["release"], [f for f in report["findings"] if f["status"] != "PASS"]


def test_missing_deliverable_blocks_release(tmp_path):
    report = rg.run({"deliverables": [{"path": "output/submission.zip", "kind": "zip"}]}, str(tmp_path))
    assert not report["release"]
    assert statuses(report, "exists") == ["FAIL"]


def test_missing_member_and_extra_member(package):
    root, out, contract = package
    with zipfile.ZipFile(out / "submission.zip", "w") as z:
        z.write(out / "plan.csv", "plan.csv")
        z.writestr("notes.txt", "x")
    report = rg.run(contract, str(root))
    assert "FAIL" in statuses(report, "zip_members")
    assert "FAIL" in statuses(report, "zip_extra_members")


def test_leading_output_folder_in_zip_is_tolerated(package):
    root, out, contract = package
    with zipfile.ZipFile(out / "submission.zip", "w") as z:
        for name in ("plan.csv", "register.xlsx", "basis.md", "plan.dxf"):
            z.write(out / name, f"output/{name}")
    assert rg.run(contract, str(root))["release"]


def test_placeholder_is_caught(package):
    root, out, contract = package
    (out / "plan.csv").write_text("circuit_id,flow_gpm,stage\nC1,TBD,FLUSH\n")
    with zipfile.ZipFile(out / "submission.zip", "w") as z:
        for name in ("plan.csv", "register.xlsx", "basis.md", "plan.dxf"):
            z.write(out / name, name)
    report = rg.run(contract, str(root))
    assert "FAIL" in statuses(report, "placeholders")


def test_stale_archive_is_caught(package):
    root, out, contract = package
    (out / "plan.csv").write_text("circuit_id,flow_gpm,stage\nC1,130,FLUSH\nC2,95.5,RINSE\n")  # edited after zipping
    report = rg.run(contract, str(root))
    assert "FAIL" in statuses(report, "stale_archive")


def test_number_stored_as_text_with_unit_is_accepted_but_words_are_not():
    assert rg._is_number("1,250.5")
    assert rg._is_number("120 gpm")
    assert not rg._is_number("about twelve")


def test_register_lint_rejects_superseded_and_overloaded_rows(package):
    root, out, contract = package
    make_xlsx(out / "register.xlsx", {"Register": [
        ["document", "clause", "value"],
        ["Criteria Rev A (superseded)", "2.1", "5 ft"],
        ["Spec 01", "1.1; 1.2; 1.3; 1.4", "1"],
        ["Spec 02", "", "3"],
        ["Spec 03", "4.1", "1 2 3 4 5 6 7 8 9"],
    ]})
    with zipfile.ZipFile(out / "submission.zip", "w") as z:
        for name in ("plan.csv", "register.xlsx", "basis.md", "plan.dxf"):
            z.write(out / name, name)
    report = rg.run(contract, str(root))
    lint = [f for f in report["findings"] if f["check"] == "register_lint"][0]
    assert lint["status"] == "FAIL"
    for fragment in ("rejected document", "more than 3 clauses", "empty document or clause", "numbers > 8"):
        assert fragment in lint["detail"]


def test_fenced_json_must_be_single_and_complete(tmp_path):
    p = tmp_path / "basis.md"
    p.write_text("```json\n{\"a\": 1}\n```\n```json\n{\"b\": 2}\n```\n")
    report = rg.run({"deliverables": [{"path": "basis.md", "kind": "md", "fenced_json": True}]}, str(tmp_path))
    assert statuses(report, "fenced_json") == ["FAIL"]


def test_docx_text_and_min_words(tmp_path):
    make_docx(tmp_path / "memo.docx", ["MEMORANDUM", "Disposition: the item cannot close until the record is complete."])
    ok = rg.run({"deliverables": [{"path": "memo.docx", "kind": "docx", "min_words": 5,
                                   "required_patterns": [r"(?i)disposition"]}]}, str(tmp_path))
    assert ok["release"]
    short = rg.run({"deliverables": [{"path": "memo.docx", "kind": "docx", "min_words": 500}]}, str(tmp_path))
    assert statuses(short, "min_words") == ["FAIL"]


def test_corrupt_docx_is_a_deliverable_failure_not_a_crash(tmp_path):
    (tmp_path / "memo.docx").write_bytes(b"not a zip")
    report = rg.run({"deliverables": [{"path": "memo.docx", "kind": "docx"}]}, str(tmp_path))
    assert statuses(report, "readable") == ["FAIL"]


def test_xlsx_live_formula_and_key_value_sheets(tmp_path):
    make_xlsx(tmp_path / "calc.xlsx", {"Alternatives": [["qty", "rate", "cost"], [2, 3, None]],
                                       "Markups": [["profit_pct", 10], ["bond_rate_pct", 1.2]]}, formula=True)
    contract = {"deliverables": [{"path": "calc.xlsx", "kind": "xlsx", "sheets": {
        "alternatives": {"required_columns": ["qty", "rate", "cost"], "requires_formulas": True},
        "markups": {"layout": "key_value", "required_keys": ["profit pct", "bond rate pct", "sioh_pct"]}}}]}
    report = rg.run(contract, str(tmp_path))
    assert statuses(report, "live_formulas") == ["PASS"]
    keys = [f for f in report["findings"] if f["check"] == "keys"][0]
    assert keys["status"] == "FAIL" and "sioh_pct" in keys["detail"]


def test_ifc_header_and_schema(tmp_path):
    (tmp_path / "model.ifc").write_text("ISO-10303-21;\nHEADER;\nFILE_SCHEMA(('IFC4'));\nENDSEC;\n")
    good = rg.run({"deliverables": [{"path": "model.ifc", "kind": "ifc", "schema": "IFC4"}]}, str(tmp_path))
    assert good["release"]
    bad = rg.run({"deliverables": [{"path": "model.ifc", "kind": "ifc", "schema": "IFC2X3"}]}, str(tmp_path))
    assert statuses(bad, "ifc_schema") == ["FAIL"]


def test_python_deliverable_syntax(tmp_path):
    (tmp_path / "solution.py").write_text("def f(:\n")
    report = rg.run({"deliverables": [{"path": "solution.py", "kind": "py"}]}, str(tmp_path))
    assert statuses(report, "readable") == ["FAIL"]


def test_unknown_kind_is_not_verified_and_blocks_release(tmp_path):
    (tmp_path / "x.step").write_text("data")
    report = rg.run({"deliverables": [{"path": "x.step", "kind": "step"}]}, str(tmp_path))
    assert statuses(report, "readable") == ["NOT_VERIFIED"]
    assert not report["release"]


def test_cli_exit_codes(package, capsys):
    root, _, contract = package
    path = root / "contract.json"
    path.write_text(json.dumps(contract))
    assert rg.main([str(path), "--root", str(root)]) == 0
    os.remove(root / "output" / "submission.zip")
    assert rg.main([str(path), "--root", str(root)]) == 1
