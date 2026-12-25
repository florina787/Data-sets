"""Per-task reliability status of a fake-model sweep (eval/run.py over the dev tasks). Not scores.

usage: python3 tools/sweep_status.py OUT.csv --tasks all_tasks.txt --logs run1.log,run2.log RUN_DIR [RUN_DIR ...]

Infrastructure (did the task start?) is kept apart from the application (did REGIUS run, stop cleanly and
report the deliverable state?) and from grading (did the grader produce a result?). A fake model scores 0 by
design, so the reward column is not a performance measure.
"""
import csv
import glob
import json
import os
import re
import sys

STARTUP = "task sent:"                                   # kit/relay.py: the task reached the harness
FINAL_REPORTS = (("REGIUS final verification (harness", "final verification"),
                 ("REGIUS release review (harness", "release review"),
                 ("REGIUS status (written by the harness", "harness status"))


def final_report(text: str) -> str:
  """Which harness-written statement of the deliverable state ended the run ('no' if none)."""
  for marker, name in FINAL_REPORTS:
    if marker in text:
      return name
  return "no"


def unbuilt_tasks(log_text: str) -> dict[str, str]:
  out = {}
  for m in re.finditer(r"note: ([a-z0-9-]+): its image did not build: (.*?)(?:\n; it is not run|\Z)", log_text, re.S):
    err = re.findall(r"ERROR: (.*)", m.group(2))
    out[m.group(1)] = (err[-1] if err else "image build failed")[:160]
  return out


def job_status(d: str) -> dict:
  job = os.path.basename(os.path.normpath(d))
  log = os.path.join(d, "agent", "regius.txt")
  txt = open(log, errors="replace").read() if os.path.exists(log) else ""
  res = os.path.join(d, "result.json")
  j = json.load(open(res)) if os.path.exists(res) else {}
  exc = (j.get("exception_info") or {}).get("exception_type") or ""
  gf = glob.glob(os.path.join(d, "verifier", "GRADER_FAILED.txt"))
  rewards = (j.get("verifier_result") or {}).get("rewards")
  stop = re.search(r"serve stop condition: (\S+)", txt)
  req = re.search(r"done after (\d+) request", txt)
  named = re.search(r"deliverable paths named in task=(\d+)(?: output folders=(\d+))?", txt)
  return {
    "task": job.split("__")[0], "job": job,
    "infrastructure": "started" if STARTUP in txt else ("finished without harness log" if j else "not finished"),
    "application_exit": stop.group(1) if stop else ("no stop condition logged" if j else ""),
    "model_requests": req.group(1) if req else "",
    "final_report": final_report(txt),
    "deliverables_recognised": (f"files={named.group(1)} folders={named.group(2) or 0}" if named else ""),
    "tool_world": "yes" if "prepare: tool world" in txt else "no",
    "corrections": len(re.findall(r"mandatory writing turn", txt)),
    "early_stop": "yes" if "work phase ends" in txt else "no",
    "trial_exception": exc,
    "grading": ("judge unavailable (by design: no paid judge)" if gf and "judge" in open(gf[0]).read()
                else "grader failed" if gf else "graded" if rewards is not None else "not graded"),
    "reward_fake_model_not_a_score": (rewards or {}).get("reward", ""),
  }


def collect(run_dirs, tasks, log_texts):
  rows = {}
  for root in run_dirs:
    for d in sorted(glob.glob(os.path.join(root, "attempt*", "jobs", "dev", "*__*/"))):
      r = job_status(d)
      rows[r["task"]] = r
  unbuilt = {}
  for t in log_texts:
    unbuilt.update(unbuilt_tasks(t))
  for t in tasks:
    if t not in rows:
      rows[t] = {"task": t, "job": "", "infrastructure": ("not run: " + unbuilt[t]) if t in unbuilt else "not run",
                 "application_exit": "", "model_requests": "", "final_report": "", "deliverables_recognised": "",
                 "tool_world": "", "corrections": "", "early_stop": "", "trial_exception": "", "grading": "",
                 "reward_fake_model_not_a_score": ""}
  return [rows[t] for t in sorted(rows)]


def main(argv):
  out, rest = argv[0], argv[1:]
  tasks, logs, dirs = [], [], []
  it = iter(rest)
  for a in it:
    if a == "--tasks":
      tasks = [x.strip() for x in open(next(it)) if x.strip()]
    elif a == "--logs":
      logs = [open(p, errors="replace").read() for p in next(it).split(",") if os.path.exists(p)]
    else:
      dirs.append(a)
  rows = collect(dirs, tasks, logs)
  with open(out, "w", newline="") as fh:
    w = csv.DictWriter(fh, fieldnames=list(rows[0]))
    w.writeheader()
    w.writerows(rows)
  started = sum(r["infrastructure"] == "started" for r in rows)
  print(f"{len(rows)} tasks: {started} started, {len(rows) - started} not started or not run")
  return 0


if __name__ == "__main__":
  sys.exit(main(sys.argv[1:]))
