"""Tasks that name deliverables relative to the workspace (`output/solution.py`) or only by folder
("save the files under `output/`"). The instructions here are invented; no task text is used."""

import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tests"))
from test_correction import DiskSession, drive, env, logs, research, forced, build_zip  # noqa: E402,F401
from test_entry_harness import call, reply, serve  # noqa: E402


def agent_for(instruction, workdir="/work/proj"):
  s = DiskSession(instruction)
  s.workdir = workdir
  return serve.Regius(s)


def test_relative_and_folder_deliverables_are_recognised():
  a = agent_for("Expected output\nOne script at output/solution.py that writes `output/model.ifc`. "
                "Inputs: `agent_view.json` and `drawings/A-101.pdf`.")
  # quoted or not; inputs (`agent_view.json`, `drawings/...`) are not deliverables
  assert a.named_deliverables() == ["/work/proj/output/solution.py", "/work/proj/output/model.ifc"]
  b = agent_for("Save the files that make up your answer under `output/` in this workspace.")
  assert b.named_deliverables() == [] and b.output_dirs() == ["/work/proj/output"]
  c = agent_for("Write `submission/model.ifc` and put any notes under `output/`.")
  assert c.named_deliverables() == ["/work/proj/submission/model.ifc"] and c.output_dirs() == ["/work/proj/output"]
  d = agent_for("Write your deliverable to `/app/files/p1/output/submission.zip` (see input/output/x.csv).",
                workdir="/app/files/p1")
  assert d.named_deliverables() == ["/app/files/p1/output/submission.zip"] and d.output_dirs() == []


def test_folder_only_task_gets_skeleton_correction_and_review(env, monkeypatch):
  base, root, z, s = env
  s.instruction = "Review the package. Save the files that make up your answer under `output/` in this workspace."
  s.workdir = str(root)
  os.rmdir(root / "output")
  monkeypatch.setattr(serve, "STOP_AFTER_CALLS", 40)
  memo = root / "output" / "review_memo.md"

  def model(payload, n):
    if forced(payload):  # writes only when the harness insists
      return reply(call("bash", command=f"mkdir -p {root}/output && printf 'Memo\\n%.0s' {{1..120}} > {memo}"))
    if n > 30:
      return reply({"text": "Summary: memo saved."})
    return research(payload, n)

  agent, out, seen = drive(monkeypatch, s, [model])
  assert (root / "output").is_dir()  # prepare created the named folder
  assert logs(s, "output folder(s)")
  assert logs(s, "mandatory writing turn")  # the empty folder counted as a missing deliverable
  assert memo.exists() and str(memo) in agent.deliverables()
  assert out.startswith("Summary: memo saved.")
  assert not agent.stop_work
