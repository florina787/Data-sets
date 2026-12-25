"""The sweep-status extractor on synthetic job folders and logs (no real task content)."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import sweep_status as ss  # noqa: E402


def job(root, name, log=None, result=None, grader_failed=None):
  d = root / "attempt1" / "jobs" / "dev" / name
  (d / "agent").mkdir(parents=True)
  if log is not None:
    (d / "agent" / "regius.txt").write_text(log)
  if result is not None:
    (d / "result.json").write_text(json.dumps(result))
  if grader_failed:
    (d / "verifier").mkdir()
    (d / "verifier" / "GRADER_FAILED.txt").write_text(grader_failed)


def test_startup_uses_the_relay_event_not_a_harness_line(tmp_path):
  ok = "Harbor session\ntask sent: workdir /w, 600 s left, 0 MCP server(s)\nharness: [REGIUS] model=m\n" \
       "done after 5 request(s)\nserve stop condition: done\n"
  job(tmp_path, "alpha__1", ok, {"verifier_result": {"rewards": {"reward": 0.0}}})
  # no "prepare:" line (task named no path): still started
  job(tmp_path, "beta__2", "harness: [REGIUS] prepare: 1 deliverable path(s)\n", {"exception_info": {"exception_type": "X"}})
  rows = {r["task"]: r for r in ss.collect([str(tmp_path)], ["alpha", "beta", "gamma"], [])}
  assert rows["alpha"]["infrastructure"] == "started" and rows["alpha"]["model_requests"] == "5"
  assert rows["beta"]["infrastructure"] == "finished without harness log"
  assert rows["beta"]["application_exit"] == "no stop condition logged" and rows["beta"]["trial_exception"] == "X"
  assert rows["gamma"]["infrastructure"] == "not run"


def test_final_reports_are_detected():
  assert ss.final_report("x\n\nREGIUS final verification (harness, deterministic, checked on disk): a.") == "final verification"
  assert ss.final_report("Summary\n\nREGIUS release review (harness, deterministic): flags still open") == "release review"
  assert ss.final_report("REGIUS status (written by the harness, not an engineering conclusion): ...") == "harness status"
  assert ss.final_report("Summary: all done.") == "no"
  assert ss.final_report("the model wrote 'REGIUS final verification' itself") == "no"  # needs the harness marker


def test_unbuilt_images_are_not_run_with_their_reason(tmp_path):
  log = ("note: delta: its image did not build: Dockerfile:6\n----\nERROR: failed to build: pip install failed\n"
         "; it is not run\nnote: eps: its image did not build: Dockerfile:2\nERROR: pull failed\n; it is not run\n")
  rows = {r["task"]: r for r in ss.collect([], ["delta", "eps"], [log])}
  assert rows["delta"]["infrastructure"] == "not run: failed to build: pip install failed"
  assert rows["eps"]["infrastructure"] == "not run: pull failed"


def test_judge_unavailable_is_grading_infrastructure(tmp_path):
  job(tmp_path, "zeta__3", "task sent: x\nserve stop condition: done\n", {"exception_info": {"exception_type": "RewardFileNotFoundError"}},
      "GRADER FAILED: the in-grader judge did not answer: judge_status='unavailable'")
  r = ss.collect([str(tmp_path)], ["zeta"], [])[0]
  assert r["grading"].startswith("judge unavailable") and r["application_exit"] == "done"
