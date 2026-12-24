"""Unit tests for the REGIUS v0 harness control loop (regius/entry/serve.py).

A fake task session and a scripted fake model stand in for the evaluator and Gemini; nothing
touches the network. The instructions here are synthetic, not benchmark tasks.
"""

import asyncio
import copy
import importlib
import os
import sys
from pathlib import Path

import pytest

ENTRY = Path(__file__).resolve().parents[1] / "entry"
sys.path.insert(0, str(ENTRY))
os.environ.setdefault("MODEL_NAME", "test-model")
serve = importlib.import_module("serve")


class FakeSession:
  def __init__(self, instruction, files=None, time_left=None):
    self.instruction = instruction
    self.workdir = "/app"
    self.mcp_servers = []
    self.final_message = ""
    self.files = dict(files or {})
    self.logs = []
    self.usages = []
    self._left = time_left
    self.events = []

  def time_left(self):
    return self._left

  async def log(self, text):
    self.logs.append(text)

  async def usage(self, *args):
    self.usages.append(args)

  async def exec(self, command, timeout_sec=120):
    self.events.append(("exec", command.split()[0:3]))
    if command.startswith("for d in "):  # the harness's pre-model folder preparation
      return {"exit_code": 0, "output": ""}
    if command.startswith("for p in "):  # the harness's existence check
      names = command[len("for p in "):].split("; do")[0].split()
      missing = [n.strip("'") for n in names if not self.files.get(n.strip("'"))]
      return {"exit_code": 0, "output": "\n".join(missing)}
    if command.startswith("make "):
      self.files[command.split()[1]] = "x"
      return {"exit_code": 0, "output": ""}
    return {"exit_code": 0, "output": "ran"}

  async def read_file(self, path):
    return self.files.get(path, "").encode()

  async def write_file(self, path, content):
    self.files[path] = content
    return len(content)


def reply(*parts, finish="STOP"):
  return {"candidates": [{"content": {"role": "model", "parts": list(parts)}, "finishReason": finish}],
          "usageMetadata": {"promptTokenCount": 10, "candidatesTokenCount": 2}}


def call(name, **args):
  return {"functionCall": {"name": name, "args": args}}


def script(monkeypatch, replies, seen=None):
  queue = list(replies)

  def fake_post(payload, timeout):
    if seen is not None:
      seen.append(copy.deepcopy(payload))
    item = queue.pop(0)
    if isinstance(item, Exception):
      raise item
    return item

  monkeypatch.setattr(serve, "_post", fake_post)

  async def no_sleep(_):
    return None

  monkeypatch.setattr(serve.asyncio, "sleep", no_sleep)
  return queue


def run(session):
  return asyncio.run(serve.Regius(session).solve())


def test_deliverable_paths_are_read_from_the_instruction():
  s = FakeSession("Write /out/a/report.docx and /out/b/data.xlsx. Scratch in /tmp/x.csv. Again /out/a/report.docx.")
  assert serve.Regius(s).deliverables() == ["/out/a/report.docx", "/out/b/data.xlsx"]


def test_release_when_deliverables_exist(monkeypatch):
  s = FakeSession("Produce /out/result.csv", files={"/out/result.csv": "a,b"})
  script(monkeypatch, [reply({"text": "Done: /out/result.csv"})])
  assert run(s) == "Done: /out/result.csv"
  assert any("release:" in line for line in s.logs)


def test_release_check_blocks_missing_deliverable(monkeypatch):
  s = FakeSession("Produce /out/result.csv")
  seen = []
  script(monkeypatch, [reply({"text": "All done."}),
                       reply(call("bash", command="make /out/result.csv")),
                       reply({"text": "Now really done."})], seen)
  assert run(s) == "Now really done."
  nudge = seen[1]["contents"][-1]["parts"][0]["text"]
  assert "Release check FAILED" in nudge and "/out/result.csv" in nudge


def test_release_with_defects_after_max_nudges(monkeypatch):
  s = FakeSession("Produce /out/result.csv")
  script(monkeypatch, [reply({"text": "done"})] * (serve.MAX_NUDGES + 1))
  out = run(s)
  assert out.startswith("done") and "release check (harness, checked on disk)" in out and "/out/result.csv" in out
  assert any("release with defects" in line for line in s.logs)


def test_skeleton_check_after_n_calls(monkeypatch):
  s = FakeSession("Produce /out/result.csv")
  seen = []
  replies = [reply(call("bash", command="ls")) for _ in range(serve.SKELETON_AFTER_CALLS)]
  replies += [reply(call("bash", command="make /out/result.csv")), reply({"text": "finished"})]
  script(monkeypatch, replies, seen)
  assert run(s) == "finished"
  last_user = seen[serve.SKELETON_AFTER_CALLS]["contents"][-1]["parts"]
  assert any("skeleton check" in p.get("text", "") for p in last_user)


def test_no_skeleton_nudge_when_deliverable_exists(monkeypatch):
  s = FakeSession("Produce /out/result.csv", files={"/out/result.csv": "x"})
  seen = []
  replies = [reply(call("bash", command="ls")) for _ in range(serve.SKELETON_AFTER_CALLS)] + [reply({"text": "ok"})]
  script(monkeypatch, replies, seen)
  run(s)
  assert not any("skeleton check" in p.get("text", "") for payload in seen
                 for c in payload["contents"] for p in c["parts"])


def test_model_turn_is_returned_unchanged_with_signature(monkeypatch):
  s = FakeSession("Produce /out/r.csv", files={"/out/r.csv": "x"})
  seen = []
  part = {"functionCall": {"name": "bash", "args": {"command": "ls"}, "id": "c1"}, "thoughtSignature": "SIG"}
  script(monkeypatch, [reply(part), reply({"text": "ok"})], seen)
  run(s)
  model_turn = seen[1]["contents"][1]
  assert model_turn["parts"][0]["thoughtSignature"] == "SIG"
  answer = seen[1]["contents"][2]["parts"][0]["functionResponse"]
  assert answer["id"] == "c1" and answer["name"] == "bash"


def test_retries_rate_limit_then_succeeds(monkeypatch):
  s = FakeSession("Produce /out/r.csv", files={"/out/r.csv": "x"})
  script(monkeypatch, [serve.ModelError(429, "quota"), serve.ModelError(503, "busy"), reply({"text": "ok"})])
  assert run(s) == "ok"
  assert sum("retry in" in line for line in s.logs) == 2


def test_fatal_model_error_returns_last_message(monkeypatch):
  s = FakeSession("Produce /out/r.csv")
  script(monkeypatch, [reply({"text": "partial notes"}, call("bash", command="ls")), serve.ModelError(400, "bad")])
  out = run(s)  # text beside a tool call is chatter: the honest harness status is returned instead
  assert out.startswith("REGIUS status") and "Missing or empty: /out/r.csv" in out and "model call failed" in out


def test_unknown_tool_and_bad_arguments_are_reported_to_model(monkeypatch):
  s = FakeSession("Produce /out/r.csv", files={"/out/r.csv": "x"})
  seen = []
  script(monkeypatch, [reply(call("nope"), call("read_file")), reply({"text": "ok"})], seen)
  run(s)
  results = [p["functionResponse"]["response"]["result"] for p in seen[1]["contents"][2]["parts"]]
  assert results[0].startswith("error: there is no tool") and results[1].startswith("error: KeyError")


def test_wrap_up_disables_tools(monkeypatch):
  s = FakeSession("Produce /out/r.csv", time_left=10)
  seen = []
  script(monkeypatch, [reply({"text": "summary"})], seen)
  assert run(s) == "summary"
  assert seen[0]["toolConfig"]["functionCallingConfig"]["mode"] == "NONE"


def test_context_full_shortens_old_results(monkeypatch):
  s = FakeSession("Produce /out/r.csv", files={"/out/r.csv": "x"})
  r = serve.Regius(s)
  r.contents = [{"role": "user", "parts": [{"functionResponse": {"name": "bash", "response": {"result": "y" * 10000}}}]}]
  assert r.shorten()
  assert len(r.contents[0]["parts"][0]["functionResponse"]["response"]["result"]) < 2000


def test_clip_keeps_both_ends():
  text = "A" * 30000 + "Z"
  out = serve.clip(text, 100)
  assert out.startswith("A") and out.endswith("Z") and "characters cut" in out


# ---------- cost guard, skeleton preparation and context collapsing ----------

def usage_reply(*parts, prompt=100_000, cached=0, out=2_000):
  r = reply(*parts)
  r["usageMetadata"] = {"promptTokenCount": prompt, "cachedContentTokenCount": cached, "candidatesTokenCount": out}
  return r


def test_folders_prepared_before_first_model_call(monkeypatch):
  s = FakeSession("Produce /out/pkg/submission.zip", files={"/out/pkg/submission.zip": "x"})
  seen = []

  def fake_post(payload, timeout):
    s.events.append(("model",))
    seen.append(copy.deepcopy(payload))
    return reply({"text": "ok"})

  monkeypatch.setattr(serve, "_post", fake_post)
  run(s)
  kinds = [e[0] if e[0] == "model" else e[1][1] for e in s.events]
  assert kinds.index("d") < kinds.index("model")  # "for d in ..." ran before any model call
  note = seen[0]["contents"][0]["parts"][1]["text"]
  assert "REGIUS pre-check" in note and "/out/pkg/submission.zip" in note


def test_skeleton_reminders_repeat_until_file_exists(monkeypatch):
  s = FakeSession("Produce /out/result.csv")
  seen = []
  n = serve.SKELETON_AFTER_CALLS + serve.SKELETON_RECHECK
  replies = [reply(call("bash", command="ls")) for _ in range(n)]
  replies += [reply(call("bash", command="make /out/result.csv")), reply({"text": "finished"})]
  script(monkeypatch, replies, seen)
  assert run(s) == "finished"
  reminders = [line for line in s.logs if "skeleton check" in line]
  assert len(reminders) == 2


def test_budget_protect_then_stop_never_exceeds_limit(monkeypatch):
  monkeypatch.setenv("REGIUS_BUDGET_USD", "1.0")
  monkeypatch.setattr(serve, "MODEL", "gemini-4-hydrogen")
  s = FakeSession("Produce /out/r.csv", files={"/out/r.csv": "x"})
  seen = []
  script(monkeypatch, [usage_reply(call("bash", command="ls")) for _ in range(10)], seen)
  agent = serve.Regius(s)
  result = asyncio.run(agent.solve())
  assert agent.budget.spent <= 1.0
  assert any("PROTECT mode" in line for line in s.logs)
  assert any("budget stop" in line for line in s.logs)
  assert any("PROTECT mode now" in p.get("text", "") for c in seen[-1]["contents"] for p in c["parts"])
  limits = [p["generationConfig"]["maxOutputTokens"] for p in seen]
  assert limits[-1] < serve.MAX_OUTPUT_TOKENS  # the output allowance shrinks to what the budget allows
  assert "budget" in result or result == ""


def test_budget_refuses_model_without_price(monkeypatch):
  monkeypatch.setenv("REGIUS_BUDGET_USD", "5")
  monkeypatch.setattr(serve, "MODEL", "some-unpriced-model")
  s = FakeSession("Produce /out/r.csv")
  script(monkeypatch, [])
  assert "did not start" in run(s)


def test_no_budget_means_no_output_cap(monkeypatch):
  monkeypatch.delenv("REGIUS_BUDGET_USD", raising=False)
  s = FakeSession("Produce /out/r.csv", files={"/out/r.csv": "x"})
  seen = []
  script(monkeypatch, [usage_reply({"text": "ok"})], seen)
  run(s)
  assert seen[0]["generationConfig"]["maxOutputTokens"] == serve.MAX_OUTPUT_TOKENS


def test_old_results_collapse_only_when_prompt_is_large(monkeypatch):
  s = FakeSession("Produce /out/r.csv", files={"/out/r.csv": "x"})
  big = "B" * 5000

  async def fake_exec(command, timeout_sec=120):
    return {"exit_code": 0, "output": "" if command.startswith(("for d in", "for p in")) else big}

  monkeypatch.setattr(s, "exec", fake_exec)
  seen = []
  small, large = serve.MASK_AT_TOKENS // 2, serve.MASK_AT_TOKENS
  replies = [usage_reply(call("bash", command="cat x"), prompt=small) for _ in range(15)]
  replies += [usage_reply(call("bash", command="cat x"), prompt=large)]
  replies += [usage_reply(call("bash", command="cat x"), prompt=small) for _ in range(3)] + [reply({"text": "ok"})]
  script(monkeypatch, replies, seen)
  run(s)
  first_masked = next(i for i, p in enumerate(seen) if serve.MASK_MARK in json_text(p))
  assert first_masked == 16  # no collapse below the threshold, however many calls; one right after it
  # after the collapse the conversation is sent unchanged again (cache-friendly)
  a, b = seen[first_masked + 1], seen[first_masked + 2]
  assert a["contents"] == b["contents"][:len(a["contents"])]
  last = seen[-1]["contents"]
  results = [p["functionResponse"]["response"]["result"] for c in last for p in c["parts"] if "functionResponse" in p]
  assert all(serve.MASK_MARK not in r for r in results[-serve.MASK_KEEP_RECENT:])
  assert serve.MASK_MARK in results[0]


def json_text(payload):
  import json
  return json.dumps(payload)


def test_budget_refusal_402_is_not_retried(monkeypatch):
  s = FakeSession("Produce /out/r.csv")
  script(monkeypatch, [serve.ModelError(402, "local budget exhausted")])
  out = run(s)
  assert not any("retry in" in line for line in s.logs)  # a refusal is final: no retry loop
  assert out.startswith("REGIUS status") and "Missing or empty: /out/r.csv" in out


def test_unknown_outcome_is_charged_at_worst_case(monkeypatch):
  monkeypatch.setenv("REGIUS_BUDGET_USD", "5.0")
  monkeypatch.setattr(serve, "MODEL", "gemini-4-hydrogen")
  s = FakeSession("Produce /out/r.csv", files={"/out/r.csv": "x"})
  script(monkeypatch, [serve.ModelError(None, "connection reset"), reply({"text": "ok"})])
  agent = serve.Regius(s)
  asyncio.run(agent.solve())
  assert agent.unknown_calls and agent.budget.spent > 0  # a call that may have been billed is counted


def test_truncated_reply_is_discarded_not_continued(monkeypatch):
  s = FakeSession("Produce /out/r.csv", files={"/out/r.csv": "x"})
  seen = []
  cut = reply(call("write_file", path="/out/r.csv", content="x" * 50_000), finish="MAX_TOKENS")
  script(monkeypatch, [cut, reply({"text": "done"})], seen)
  assert run(s) == "done"
  sent = json_text(seen[1])
  assert "x" * 1000 not in sent  # the truncated turn is not resent
  assert "was discarded" in sent and "under 20 KB" in sent


def test_nudge_limit_counts_only_consecutive_turns_without_progress(monkeypatch):
  s = FakeSession("Produce /out/r.csv", files={"/out/r.csv": "x"})
  cut = reply({"text": "partial"}, finish="MAX_TOKENS")
  step = reply(call("bash", command="ls"))
  script(monkeypatch, [cut, step] * (serve.MAX_NUDGES + 2) + [reply({"text": "done"})])
  assert run(s) == "done"  # 6 cut-offs in total, never 2 in a row: the run is not ended early
