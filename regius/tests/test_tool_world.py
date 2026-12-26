"""Tool-world deliverables: results saved through the task's tool servers into the shared workspace, and actions
kept in the apps' storage. Synthetic worlds and invented instructions only."""

import json
import os
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "entry"))
sys.path.insert(0, str(ROOT / "tests"))
from test_correction import DiskSession, drive, logs, research, forced  # noqa: E402
from test_entry_harness import call, reply, serve  # noqa: E402
import inspect_tool as it  # noqa: E402


@pytest.fixture()
def world(tmp_path, monkeypatch):
  files, apps = tmp_path / "files", tmp_path / ".apps_data"
  (files / "Correspondence" / "Client").mkdir(parents=True)
  (files / "Estimates").mkdir()
  (files / "Estimates" / "Estimate_Ph3.xlsx").write_bytes(b"x" * 100)
  (apps / "mail").mkdir(parents=True)
  (apps / "mail" / "store.db").write_bytes(b"inbox")
  monkeypatch.setattr(serve, "WORLD_ROOTS", [str(files), str(apps)])
  monkeypatch.setattr(serve, "TOOL_DIR", str(tmp_path / "regius"))
  monkeypatch.setattr(serve, "SEARCH_EXTRA", [])
  monkeypatch.setattr(serve, "FRESH_EVERY", 2)
  monkeypatch.setattr(serve, "STALE_CALLS", 4)
  monkeypatch.setattr(serve, "SKELETON_AFTER_CALLS", 1)
  monkeypatch.setattr(serve, "STOP_AFTER_CALLS", 40)

  async def no_mcp(self):
    return False
  monkeypatch.setattr(serve.Regius, "connect_mcp", no_mcp)
  return tmp_path, files, apps


def session(instruction, files):
  s = DiskSession(instruction)
  s.workdir = str(files)
  s.mcp_servers = [{"name": "filesystem"}]
  return s


def test_snapshot_and_diff_separate_documents_from_app_actions(world):
  tmp, files, apps = world
  snap = it.world_snapshot(str(tmp / "w.json"), [str(files), str(apps), str(files)])  # repeated root counted once
  assert snap["files"] == 2
  (files / "Correspondence" / "Client" / "Memo_A.docx").write_bytes(b"memo")
  (apps / "mail" / "store.db").write_bytes(b"inbox+sent")
  (files / "Estimates" / "Estimate_Ph3.xlsx").unlink()
  d = it.world_diff(str(tmp / "w.json"))
  assert d["documents"] == [str(files / "Correspondence" / "Client" / "Memo_A.docx")]
  assert d["app_changes"] == {"mail": 1}
  assert d["deleted"] == [str(files / "Estimates" / "Estimate_Ph3.xlsx")]


@pytest.mark.parametrize("text,targets", [
  ("Put it in a memo, saved as Correspondence/Client/Memo_to_Client_2026-10-31.", ["Correspondence/Client/Memo_to_Client_2026-10-31"]),
  ("Save it as Verification_Memo_Item051_BlockC in the project folder.", ["Verification_Memo_Item051_BlockC"]),
  ("File it as `Review Memo Rev 1` and send it to the applicant.", ["Review Memo Rev 1"]),
  ("Review the package and reply by email.", []),
])
def test_named_targets_are_read_from_the_instruction(world, text, targets):
  tmp, files, apps = world
  a = serve.Regius(session(text, files))
  assert a.tool_world() and a.world_targets() == targets


def test_tool_world_needs_servers_and_no_named_path(world):
  tmp, files, apps = world
  s = session("Write `/app/out/report.md`.", files)
  assert not serve.Regius(s).tool_world()
  s = session("Save the files under `output/`.", files)
  assert not serve.Regius(s).tool_world()
  s = DiskSession("Save it as Memo_1.")
  assert not serve.Regius(s).tool_world()  # no tool servers: not a tool world


def test_nothing_saved_is_reported_never_passed(world, monkeypatch):
  tmp, files, apps = world
  s = session("Check the estimate. Put the result in a memo saved as Correspondence/Client/Memo_X.", files)
  agent, out, seen = drive(monkeypatch, s, [research] * 120 + [reply({"text": "Done: memo saved and sent."})])
  assert logs(s, "tool world; snapshot")
  assert logs(s, "mandatory writing turn")  # the missing target drives the same bounded correction
  assert "named targets NOT found: Correspondence/Client/Memo_X" in out
  assert "no app action recorded" in out


def test_saved_document_and_recorded_action_are_reported_with_their_limits(world, monkeypatch):
  tmp, files, apps = world
  memo = files / "Correspondence" / "Client" / "Memo_X.docx"

  def model(payload, n):
    if n == 2:  # stands in for the word and mail tool servers writing into the shared world
      return reply(call("bash", command=f"printf 'Memo body\\n%.0s' {{1..200}} > '{memo}' && "
                                        f"printf 'sent' >> '{apps}/mail/store.db'"))
    if n > 6:
      return reply({"text": "Summary: memo saved and emailed."})
    return research(payload, n)

  s = session("Put the result in a memo saved as Correspondence/Client/Memo_X and email it.", files)
  agent, out, seen = drive(monkeypatch, s, [model])
  assert str(memo) in agent.deliverables()
  assert "named targets found: Correspondence/Client/Memo_X" in out
  assert "mail (1 file(s))" in out and "content not verified" in out
  assert "NOT found" not in out


def test_unsupported_format_is_flagged_and_counted():
  rep = {"exists": True, "bytes": 22, "parts": [{"file": "model.ifc", "bytes": 22}]}
  items = serve.review_items("/w/submission/model.ifc", rep)
  assert [i["key"] for i in items] == ["model.ifc|model.ifc|uninspected"] and not items[0]["critical"]
  st = {"files": {"/w/a.ifc": {"exists": True, "report": rep},
                  "/w/b.csv": {"exists": True, "report": {"exists": True, "parts": [{"table": "b.csv", "rows": 3}]}},
                  "/w/c.zip": {"exists": False}}}
  assert serve.coverage(st) == {"deliverables": 3, "inspected": 1, "existence_only": 1, "missing": 1}
