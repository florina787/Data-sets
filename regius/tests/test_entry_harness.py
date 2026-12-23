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

  def time_left(self):
    return self._left

  async def log(self, text):
    self.logs.append(text)

  async def usage(self, *args):
    self.usages.append(args)

  async def exec(self, command, timeout_sec=120):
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
  assert run(s) == "done"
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
  assert run(s) == "partial notes"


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
