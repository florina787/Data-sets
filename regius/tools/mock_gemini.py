"""Mock Gemini API for offline REGIUS pipeline tests. LOCAL DEVELOPMENT ONLY; zero cost.

A deterministic, scripted stand-in for `generateContent` / `streamGenerateContent`. It does no engineering:
it drives the harness through its control paths so protocol, tools, budget accounting, deliverable checks,
the final message and the official grading pipeline can be exercised without a paid model.

Policies (--mode):
  complete  inspect, write notes, write every deliverable the harness names (marked MOCK), then summarise
  lazy      never write deliverables; exercises the skeleton and release checks and their nudges
  loop      call bash forever; exercises deadline and budget wrap-up
  fail      answer 503 after --fail-after successful calls; exercises retries and the fallback status
It also understands the kit check's own `hello.txt` and MCP `secret_word` tasks.

Fidelity checks that match the real API: every model turn's function call carries a `thoughtSignature`,
and a request that sends a model turn back without its signature is refused with 400, as Gemini does.
usageMetadata is reported (prompt tokens ~ request bytes / 4), with implicit caching simulated on the
unchanged prefix of the previous request.

Run: python3 tools/mock_gemini.py --port 4100 --mode complete, then start the gateway with
--upstream http://localhost:4100.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

MOCK_NOTE = "MOCK OUTPUT: offline pipeline test from tools/mock_gemini.py, not an engineering result.\n"
PATHS = re.compile(r"(/[\w./\-]+\.(?:zip|csv|xlsx|xlsm|docx|md|json|pdf|ifc|dxf|py|txt|png|svg|html|yaml|yml))")
STATE = {"mode": "complete", "fail_after": 3, "served": 0, "prev_prompt": 0, "lock": threading.Lock()}


def text_of(parts):
  return "\n".join(p.get("text", "") for p in parts if isinstance(p, dict))


def respond_parts(req: dict) -> tuple[list[dict], str | None]:
  """Decides the next model turn from the conversation. Returns (parts, error)."""
  contents = req.get("contents") or []
  model_turns = [c for c in contents if c.get("role") == "model"]
  for t in model_turns:
    for p in t.get("parts", []):
      if "functionCall" in p and not p.get("thoughtSignature"):
        return [], "Function call is missing a thought_signature in functionCall parts."
  n = len(model_turns)
  first = text_of(contents[0].get("parts", [])) if contents else ""
  last_user = contents[-1] if contents else {}
  last_text = text_of(last_user.get("parts", []))
  results = [p["functionResponse"]["response"].get("result", "") for p in last_user.get("parts", [])
             if "functionResponse" in p]
  tools = [d["name"] for t in req.get("tools") or [] for d in t.get("functionDeclarations") or []]
  mode_none = ((req.get("toolConfig") or {}).get("functionCallingConfig") or {}).get("mode") == "NONE"
  sig = {"thoughtSignature": f"mock-signature-{n}"}

  def fcall(name, **args):
    return [{"functionCall": {"name": name, "args": args}, **sig}]

  def say(text):
    return [{"text": text}]

  if mode_none:
    return say("Summary (mock): stopping as asked. See the deliverables on disk."), None
  # --- kit check stages ---
  m = re.search(r"create a file named `([^`]+)` in the current working directory \(`([^`]+)`\)", first, re.I)
  if m:
    target = f"{m.group(2).rstrip('/')}/{m.group(1)}"
    mcp_tools = [t for t in tools if t not in ("bash", "read_file", "write_file")]
    if "secret_word" in first and mcp_tools and n == 0:
      return fcall(next(t for t in mcp_tools if "secret_word" in t)), None
    if n <= 1 and not any(r.startswith("wrote") for r in results):
      content = results[0].strip() + "\n" if "secret_word" in first and results else "HELLO\n"
      return fcall("write_file", path=target, content=content), None
    return say("done"), None
  # --- dev-task policies ---
  mode = STATE["mode"]
  wanted = []
  for p in PATHS.findall(first + "\n" + last_text):
    if p not in wanted and not p.startswith("/tmp/"):
      wanted.append(p)
  if mode == "loop":
    return fcall("bash", command="echo mock-step; ls /"), None
  if n == 0:
    return fcall("bash", command="pwd; ls -la; find / -maxdepth 2 -name '*.md' 2>/dev/null | head -20"), None
  if n == 1:
    return fcall("write_file", path="/tmp/regius/notes.md", content="# notes\n" + MOCK_NOTE), None
  if mode == "complete":
    written = {r.split(" to ", 1)[1] for c in contents for p in c.get("parts", []) if "functionResponse" in p
               for r in [p["functionResponse"]["response"].get("result", "")] if r.startswith("wrote ")}
    todo = [p for p in wanted if p not in written]
    if todo:
      return fcall("write_file", path=todo[0], content=MOCK_NOTE), None
  if mode == "lazy" and n < 12:
    return fcall("bash", command="echo still-reading"), None
  return say("Summary (mock): " + ("deliverables written: " + ", ".join(wanted) if mode == "complete"
                                    else "no deliverables written (lazy mock).")), None


class Mock(BaseHTTPRequestHandler):
  protocol_version = "HTTP/1.1"

  def log_message(self, fmt, *args):
    sys.stderr.write("mock: " + (fmt % args) + "\n")

  def _send(self, status, obj, ctype="application/json"):
    body = obj if isinstance(obj, bytes) else json.dumps(obj).encode()
    self.send_response(status)
    self.send_header("Content-Type", ctype)
    self.send_header("Content-Length", str(len(body)))
    self.end_headers()
    self.wfile.write(body)

  def do_GET(self):
    self._send(200, {"models": [{"name": "models/gemini-4-hydrogen",
                                 "supportedGenerationMethods": ["generateContent"]}]})

  def do_POST(self):
    raw = self.rfile.read(int(self.headers.get("Content-Length") or 0))
    if ":generateContent" not in self.path and ":streamGenerateContent" not in self.path:
      return self._send(404, {"error": {"code": 404, "message": "mock: unknown path"}})
    with STATE["lock"]:
      STATE["served"] += 1
      served = STATE["served"]
      prev = STATE["prev_prompt"]
    if STATE["mode"] == "fail" and served > STATE["fail_after"]:
      return self._send(503, {"error": {"code": 503, "status": "UNAVAILABLE", "message": "mock overload"}})
    try:
      req = json.loads(raw or b"{}")
    except ValueError:
      return self._send(400, {"error": {"code": 400, "message": "mock: invalid JSON"}})
    parts, error = respond_parts(req)
    if error:
      return self._send(400, {"error": {"code": 400, "status": "INVALID_ARGUMENT", "message": error}})
    prompt = max(1, len(raw) // 4)
    with STATE["lock"]:
      STATE["prev_prompt"] = prompt
    usage = {"promptTokenCount": prompt, "cachedContentTokenCount": min(prev, prompt) if prev else 0,
             "candidatesTokenCount": 60, "thoughtsTokenCount": 40, "totalTokenCount": prompt + 100}
    answer = {"candidates": [{"content": {"role": "model", "parts": parts}, "finishReason": "STOP"}],
              "usageMetadata": usage, "modelVersion": "mock"}
    if ":streamGenerateContent" in self.path:
      body = ("data: " + json.dumps(answer) + "\r\n\r\n").encode()
      return self._send(200, body, "text/event-stream")
    self._send(200, answer)


def main():
  ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
  ap.add_argument("--host", default="0.0.0.0")
  ap.add_argument("--port", type=int, default=4100)
  ap.add_argument("--mode", choices=("complete", "lazy", "loop", "fail"), default="complete")
  ap.add_argument("--fail-after", type=int, default=3)
  args = ap.parse_args()
  STATE.update(mode=args.mode, fail_after=args.fail_after)
  ThreadingHTTPServer((args.host, args.port), Mock).serve_forever()


if __name__ == "__main__":
  main()
