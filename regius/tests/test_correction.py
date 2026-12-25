"""Adversarial offline tests of the mandatory write-after-review (P0), zero cost.

Pilot pair-a (2026-12-25): Gemini ignored two freshness requests and the minute-1 file was graded. These
tests drive the real harness loop with a scripted model against real files and the real inspector
(content hashes, archive freshness, checkpoints), and cover:
ignored instructions, a wrong-file write, a touch without content change, the report updated but not the
zip, a register grown but still missing governing documents, a skeleton overwriting finished work, budget
exhaustion, a refusal and a timeout during the forced turn, and the bounded give-up.
"""

import asyncio
import csv
import io
import json
import os
import shutil
import subprocess
import tempfile
import time
import zipfile
from pathlib import Path

import sys

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "entry"))
sys.path.insert(0, str(ROOT / "tests"))
from test_entry_harness import FakeSession, call, reply, serve  # noqa: E402
import inspect_tool as it  # noqa: E402

GOOD_REPORT = "Design basis and conclusions.\n" * 40


class DiskSession(FakeSession):
  """Runs every command and file operation for real in a scratch tree (standing in for the container)."""

  async def exec(self, command, timeout_sec=120):
    self.events.append(("exec", command.split()[0:3]))
    r = subprocess.run(["bash", "-c", command], capture_output=True, text=True, timeout=timeout_sec)
    return {"exit_code": r.returncode, "output": r.stdout + r.stderr}

  async def read_file(self, path):
    return Path(path).read_bytes() if Path(path).exists() else b""

  async def write_file(self, path, content):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    Path(path).write_text(content)
    return len(content)


def build_zip(z, register_rows, report=GOOD_REPORT):
  buf = io.StringIO()
  w = csv.writer(buf)
  w.writerow(["id", "document", "clause", "requirement"])
  w.writerows(register_rows)
  tmp = Path(str(z) + ".tmp")
  with zipfile.ZipFile(tmp, "w") as f:
    f.writestr("constraint_register.csv", buf.getvalue())
    f.writestr("design_basis.md", report)
  os.replace(tmp, z)
  later = time.time() + 2  # every rebuild is visibly newer than the files it was built from
  os.utime(z, (later, later))


@pytest.fixture()
def env(monkeypatch):
  base = Path(tempfile.mkdtemp(dir="/var/tmp"))
  root = base / "proj"
  (root / "criteria").mkdir(parents=True)
  (root / "letters").mkdir()
  (root / "output").mkdir()
  (root / "criteria" / "SPEC_23_65_00_Towers.txt").write_text(
    "3.2.1 Approach\nThe approach shall not exceed 7 F.\n3.2.2 Noise\nSound must be at most 55 dBA.\n")
  (root / "letters" / "LTR-019_Water.md").write_text("Annual makeup water shall be no more than 12,600 kgal.\n")
  tool = base / "regius"
  monkeypatch.setattr(serve, "TOOL_DIR", str(tool))
  monkeypatch.setattr(serve, "SEARCH_EXTRA", [str(base / "work")])
  monkeypatch.setattr(serve, "FRESH_EVERY", 2)
  monkeypatch.setattr(serve, "STALE_CALLS", 4)
  monkeypatch.setattr(serve, "SKELETON_AFTER_CALLS", 1)
  monkeypatch.delenv("REGIUS_BUDGET_USD", raising=False)
  z = root / "output" / "submission.zip"
  instruction = f"You are working in `{root}`. Write your deliverable to `{z}`."
  yield base, root, z, DiskSession(instruction)
  shutil.rmtree(base, ignore_errors=True)


def drive(monkeypatch, session, turns):
  """turns: callables(payload, n) -> reply dict, or reply dicts / exceptions; the last one repeats."""
  seen = []

  def fake_post(payload, timeout):
    seen.append(json.loads(json.dumps(payload)))
    t = turns[min(len(seen) - 1, len(turns) - 1)]
    if isinstance(t, Exception):
      raise t
    return t(payload, len(seen)) if callable(t) else t

  monkeypatch.setattr(serve, "_post", fake_post)

  async def no_sleep(_):
    return None

  monkeypatch.setattr(serve.asyncio, "sleep", no_sleep)
  agent = serve.Regius(session)
  out = asyncio.run(agent.solve())
  return agent, out, seen


def forced(payload):
  return payload["toolConfig"]["functionCallingConfig"].get("mode") == "ANY"


def research(_payload, _n):
  return reply(call("bash", command="echo reading documents"))


def skeleton_then(rest):
  """Turn 1 writes a weak deliverable (1-row register, short report); then `rest` decides each turn."""
  def first(payload, n, _rest=rest):
    return _rest(payload, n)
  return first


def logs(session, word):
  return [l for l in session.logs if word in l]


def test_ignored_instructions_are_bounded_and_reported(env, monkeypatch):
  base, root, z, s = env
  monkeypatch.setattr(serve, "STOP_AFTER_CALLS", 40)  # stands in for "late" (60% of budget/time or 250 calls)
  build_zip(z, [["R1", "SPEC_23_65_00", "3.2.1", "approach"]], report="short")
  agent, out, seen = drive(monkeypatch, s, [research] * 120 + [reply({"text": "All deliverables complete."})])
  starts = logs(s, "mandatory writing turn")
  assert len(starts) >= serve.UNRESPONSIVE_LIMIT
  assert logs(s, "work continues")  # the first failure does not end the run
  forced_calls = [p for p in seen if forced(p)]
  # bounded: each correction is 2 attempts x 2 turns; work stops once late, after corrections changed nothing
  assert len(forced_calls) == len(starts) * serve.CORRECTION_TURNS * serve.CORRECTION_ATTEMPTS
  assert len(seen) < 60
  assert all(p["toolConfig"]["functionCallingConfig"]["allowedFunctionNames"] == serve.CORRECTION_TOOLS
             for p in forced_calls)
  assert logs(s, "work phase ends")
  # the work phase ends: one summary turn without tools, then release; no further research turns
  assert seen[-1]["toolConfig"]["functionCallingConfig"]["mode"] == "NONE"
  assert "final attempt" in json.dumps(seen[-2])
  assert "REGIUS final verification" in out and "left the deliverables unchanged" in out
  assert "only 1 data row" in out and "only 5 characters" in out


def test_wrong_file_and_touch_do_not_count(env, monkeypatch):
  base, root, z, s = env
  build_zip(z, [["R1", "SPEC_23_65_00", "3.2.1", "approach"]], report="short")
  wrong = root / "output" / "notes.md"
  turns = [research] * 6 + [
    reply(call("write_file", path=str(wrong), content=GOOD_REPORT)),  # forced turn 1: wrong file
    reply(call("bash", command=f"touch {z}")),                        # forced turn 2: timestamp only
  ] + [research] * 3 + [reply({"text": "done"})]
  agent, out, seen = drive(monkeypatch, s, turns)
  verdicts = logs(s, "attempt 1: unchanged")
  assert len(verdicts) == 2  # neither the wrong file nor the touch changed the deliverable's content hash
  assert "a write elsewhere or a touch does not count" in json.dumps(seen[7]) + json.dumps(seen[8])


def test_report_updated_but_zip_not_rebuilt_is_named(env, monkeypatch):
  base, root, z, s = env
  build_zip(z, [["R1", "SPEC_23_65_00", "3.2.1", "approach"], ["R2", "LTR-019", "1", "water"]], report="short")
  work = base / "work"
  past = time.time() - 60  # the archive was built a minute before the model edits its working copy
  os.utime(z, (past, past))
  turns = [research] * 6 + [
    reply(call("write_file", path=str(work / "design_basis.md"), content=GOOD_REPORT)),
  ] + [research] * 8 + [reply({"text": "done"})]
  agent, out, seen = drive(monkeypatch, s, turns)
  msgs = json.dumps(seen[7:9])
  assert "the archive is out of date" in msgs and "design_basis.md" in msgs
  assert logs(s, "attempt 1: unchanged")


def test_register_grown_but_governing_document_missing_is_partial(env, monkeypatch):
  base, root, z, s = env
  build_zip(z, [["R1", "SPEC_23_65_00", "3.2.1", "approach"]])

  def fix_rows_only(payload, n):
    build_zip(z, [["R1", "SPEC_23_65_00", "3.2.1", "approach"], ["R2", "SPEC_23_65_00", "3.2.2", "noise"]])
    return reply(call("bash", command="echo rebuilt"))

  turns = [research] * 6 + [fix_rows_only] + [research] * 3 + [reply({"text": "done"})]
  agent, out, seen = drive(monkeypatch, s, turns)
  assert logs(s, "attempt 1: partial")
  after = json.dumps(seen[7])
  assert "correction verified on disk (partial)" in after and "LTR-019_Water.md" in after  # still open, named
  assert agent.corr is None and not agent.stop_work
  assert "REGIUS" in out and "LTR-019_Water.md" in out  # stated at release, not claimed complete


def test_successful_correction_is_checkpointed(env, monkeypatch):
  base, root, z, s = env
  build_zip(z, [["R1", "SPEC_23_65_00", "3.2.1", "approach"]], report="short")

  def fix(payload, n):
    build_zip(z, [["R1", "SPEC_23_65_00", "3.2.1", "approach"], ["R2", "LTR-019_Water", "1", "makeup water"]])
    return reply(call("bash", command="echo rebuilt"))

  agent, out, seen = drive(monkeypatch, s, [research] * 6 + [fix] + [reply({"text": "done"})])
  assert logs(s, "attempt 1: corrected")
  manifest = json.loads((base / "regius" / "checkpoints" / "manifest.json").read_text())
  assert manifest["best"] == agent.best["label"] and len(manifest["checkpoints"]) >= 2
  assert "REGIUS final verification" not in out


def test_skeleton_never_replaces_finished_work(env, monkeypatch):
  base, root, z, s = env
  rows = [[f"R{i}", "SPEC_23_65_00", "3.2.1", f"req {i}"] for i in range(30)] + [["R30", "LTR-019", "1", "w"]]
  build_zip(z, rows)

  def overwrite_with_skeleton(payload, n):
    build_zip(z, [["R1", "", "", "TBD"]], report="TBD")
    return reply(call("bash", command="echo regenerated"))

  turns = [research, research, research, overwrite_with_skeleton] + [research] * 3 + [reply({"text": "done"})]
  agent, out, seen = drive(monkeypatch, s, turns)
  assert logs(s, "restored checkpoint")
  with zipfile.ZipFile(z) as f:
    assert f.read("constraint_register.csv").decode().count("\n") == 32  # the 31-row register is back
  assert "never replace finished content with a skeleton" in json.dumps(seen)


def test_budget_runs_out_during_forced_turn(env, monkeypatch):
  base, root, z, s = env
  build_zip(z, [["R1", "SPEC_23_65_00", "3.2.1", "approach"]], report="short")

  def with_budget(remaining):
    def f(payload, n):
      r = reply(call("bash", command="echo reading"))
      r["_regius_budget_remaining"] = remaining
      return r
    return f

  turns = [with_budget(10.0)] * 6 + [with_budget(0.5)] + [reply({"text": "summary"})]
  agent, out, seen = drive(monkeypatch, s, turns)
  assert forced(seen[6])
  assert seen[-1]["toolConfig"]["functionCallingConfig"]["mode"] == "NONE"  # budget wins over the correction
  assert "REGIUS final verification" in out and "only 1 data row" in out
  assert agent.best is not None  # the work so far is checkpointed


def test_refusal_and_timeout_during_forced_turn(env, monkeypatch):
  base, root, z, s = env
  build_zip(z, [["R1", "SPEC_23_65_00", "3.2.1", "approach"]], report="short")
  turns = [research] * 6 + [reply({"text": "I would rather keep researching."}),
                            serve.ModelError(None, "TimeoutError: timed out")]
  agent, out, seen = drive(monkeypatch, s, turns)
  assert logs(s, "attempt 1: unchanged")  # the refusal is a failed writing turn, not a summary
  assert "you did not call a tool" in json.dumps(seen[7])
  assert not agent.summary_written
  assert "REGIUS final verification" in out and "only 1 data row" in out  # honest despite the timeout


def test_state_tool_detects_stale_member(tmp_path):
  z = tmp_path / "out" / "a.zip"
  z.parent.mkdir()
  build_zip(z, [["R1", "D", "1", "x"]])
  work = tmp_path / "work"
  work.mkdir()
  (work / "design_basis.md").write_text("new text")
  later = time.time() + 10
  os.utime(work / "design_basis.md", (later, later))
  st = it.state([str(z)], None, [str(tmp_path)])
  stale = st["files"][str(z)]["stale_members"]
  assert [s["member"] for s in stale] == ["design_basis.md"]
  (work / "design_basis.md").write_text(GOOD_REPORT)  # identical content is not stale, whatever the time
  os.utime(work / "design_basis.md", (later, later))
  assert it.state([str(z)], None, [str(tmp_path)])["files"][str(z)]["stale_members"] == []


def test_judge_rules():
  t = {"key": "a|rows", "critical": True, "text": "x", "measure": 1, "better": "up"}
  assert serve.judge([t], [t], [t], changed=False)["outcome"] == "unchanged"
  assert serve.judge([t], [t], [t], changed=True)["outcome"] == "not_corrected"
  assert serve.judge([t], [], [t], changed=True)["outcome"] == "corrected"
  better = dict(t, measure=3)
  assert serve.judge([t], [better], [t], changed=True)["outcome"] == "partial"
  new = {"key": "a|zip_invalid", "critical": True, "text": "y", "measure": None, "better": None}
  assert serve.judge([t], [new], [t], changed=True)["outcome"] == "partial"  # fixed one, broke another


def test_never_created_deliverable_forces_a_writing_turn(env, monkeypatch):
  base, root, z, s = env  # no deliverable on disk, and the model only researches (the mock run of 2026-12-25)
  monkeypatch.setattr(serve, "STOP_AFTER_CALLS", 40)
  agent, out, seen = drive(monkeypatch, s, [research] * 120 + [reply({"text": "All done."})])
  assert logs(s, "still missing after 3 reminders")
  assert len([p for p in seen if forced(p)]) >= serve.UNRESPONSIVE_LIMIT * serve.CORRECTION_TURNS
  assert logs(s, "work phase ends") and len(seen) < 60  # bounded: stops long before the script ends
  assert "submission.zip: does not exist" in out


def test_creating_the_missing_deliverable_satisfies_the_writing_turn(env, monkeypatch):
  base, root, z, s = env

  def create(payload, n):
    if forced(payload):
      build_zip(z, [["R1", "SPEC_23_65_00", "3.2.1", "approach"], ["R2", "LTR-019_Water", "1", "water"]])
    return reply(call("bash", command="echo working"))

  agent, out, seen = drive(monkeypatch, s, [create] * 25 + [reply({"text": "done"})])
  assert logs(s, "attempt 1: corrected") or logs(s, "attempt 1: partial")
  assert not agent.stop_work and z.exists()


def test_best_run_pattern_is_not_cut_short(env, monkeypatch):
  """The pattern of the best real run (0.386): a skeleton early, the full deliverable only near the end.
  A forced turn brings it up to date with partial content; the judgement flag (uncited documents) remains;
  that must count as an update, and the run must go on to its normal release."""
  base, root, z, s = env
  build_zip(z, [["R1", "", "", "TBD"]], report="TBD")

  def partial(payload, n):
    if forced(payload):
      build_zip(z, [["R1", "SPEC_23_65_00", "3.2.1", "approach"], ["R2", "SPEC_23_65_00", "3.2.2", "noise"]],
                report="Interim design basis.\n" * 30)
    return reply(call("bash", command="echo analysis"))

  def final(payload, n):
    build_zip(z, [["R1", "SPEC_23_65_00", "3.2.1", "approach"], ["R2", "SPEC_23_65_00", "3.2.2", "noise"],
                  ["R3", "LTR-019_Water", "1", "makeup water"]])
    return reply(call("bash", command="echo packaged"))

  agent, out, seen = drive(monkeypatch, s, [research] * 6 + [partial] * 20 + [final, reply({"text": "Done."})])
  assert logs(s, "attempt 1: updated") or logs(s, "attempt 1: partial") or logs(s, "attempt 1: corrected")
  assert not agent.stop_work and not logs(s, "work phase ends")
  assert out.startswith("Done.")
  with zipfile.ZipFile(z) as f:
    assert "makeup water" in f.read("constraint_register.csv").decode()  # the final build, not a checkpoint


# The best real run (heat-rejection-life-cycle-cost, 0.386, 2026-12-24), reduced to one letter per tool call
# from its harness log: R read, W wrote a working file, D wrote the deliverable. No task content. Commands were
# logged cut at 200 characters, so this is approximate; call 6 (the skeleton build) is marked D from the log.
BEST_RUN = "".join("D" if k in (6, 128, 130) else
                   "W" if k in (1, 43, 67, 78, 98, 99, 107, 109, 111, 113, 115, 120, 126, 127) else "R"
                   for k in range(1, 132))  # 1-based call numbers from the log


def history_model(base, z, seq):
  """Replays the historical sequence; forced turns are ignored (the worst case): the model just does its next
  historical step, so the history advances on every turn."""
  state = {"i": 0}

  def turn(payload, n):
    i = state["i"]
    state["i"] += 1
    if i >= len(seq):
      return reply({"text": "Summary: deliverables built."})
    c = seq[i]
    if c == "W":
      (base / "work").mkdir(exist_ok=True)
      (base / "work" / f"step_{i}.py").write_text(f"# step {i}\n")
      later = time.time() + i  # strictly newer each time, whatever the clock resolution
      os.utime(base / "work" / f"step_{i}.py", (later, later))
    elif c == "D" and i < 20:
      build_zip(z, [["R1", "", "", "TBD"]], report="TBD")
    elif c == "D":
      build_zip(z, [["R1", "SPEC_23_65_00", "3.2.1", "approach"], ["R2", "SPEC_23_65_00", "3.2.2", "noise"],
                    ["R3", "LTR-019_Water", "1", "makeup water"]])
    return reply(call("bash", command=f"echo step {i}"))
  return turn


def test_replay_of_best_run_is_not_interrupted(env, monkeypatch):
  base, root, z, s = env
  # the shipped thresholds, not the fast ones of the other tests
  monkeypatch.setattr(serve, "FRESH_EVERY", 10)
  monkeypatch.setattr(serve, "STALE_CALLS", 25)
  monkeypatch.setattr(serve, "SKELETON_AFTER_CALLS", 3)
  assert len(BEST_RUN) == 131 and BEST_RUN.index("D") == 5
  agent, out, seen = drive(monkeypatch, s, [history_model(base, z, BEST_RUN)])
  assert not agent.stop_work and not logs(s, "work phase ends")
  assert out.startswith("Summary: deliverables built.")
  with zipfile.ZipFile(z) as f:
    assert "makeup water" in f.read("constraint_register.csv").decode()  # the late full build is what is graded
  print("forced turns:", len([p for p in seen if forced(p)]), "deferrals:", len(logs(s, "correction deferred")))


def test_early_unresponsiveness_never_stops_the_run(env, monkeypatch):
  base, root, z, s = env  # ignores every correction, but builds the deliverable at call 100: before "late"
  seq = "R" * 99 + "D" + "R" * 5
  agent, out, seen = drive(monkeypatch, s, [history_model(base, z, "RRRRRD" + seq)])
  assert agent.unresponsive >= serve.UNRESPONSIVE_LIMIT  # it really did ignore the corrections
  assert not agent.stop_work and out.startswith("Summary")
