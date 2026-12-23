"""REGIUS v0 — Engineering Intelligence & Verification System (PLE harness).

Every decision justified. Every dependency traced. Every deliverable verified.

v0 scope (roadmap unit 2, "Mission Control"): one model loop on the native Gemini API with
function calling, the task's MCP tools, deadline-aware wrap-up, retries, usage reporting, and a
deterministic deliverable check that refuses to finish while deliverable paths named in the task
instruction are missing or empty. Nothing here is specific to any task: deliverable paths are read
from whatever instruction the evaluator sends.
"""

from __future__ import annotations

import asyncio
import json
import os
import re
import shlex
import time
import urllib.error
import urllib.request
from typing import Any

import taskbridge

MODEL = os.environ["MODEL_NAME"]
BASE = (os.environ.get("GOOGLE_GEMINI_BASE_URL") or "https://generativelanguage.googleapis.com").rstrip("/")
KEY = os.environ.get("GEMINI_API_KEY", "")
THINKING = os.environ.get("REGIUS_THINKING_LEVEL", "high")
MAX_OUTPUT_TOKENS = int(os.environ.get("MAX_OUTPUT_TOKENS", "32000"))
WRAP_UP_SEC = 300          # ask for the summary this long before the limit
RESULT_CHARS = 20_000      # a longer tool result loses its middle
CUT_KEEP = 1_500           # what an old tool result keeps once the context is full
RETRY_WAITS = (5, 15, 30, 60, 120, 120, 240)
MAX_NUDGES = 4
MAX_MCP_TOOLS = 120
SKELETON_AFTER_CALLS = 6   # model calls allowed before every named deliverable must exist on disk
CONTEXT_FULL = re.compile(r"token count|too long|exceeds the maximum|context", re.I)

SYSTEM = """You are REGIUS, an engineering intelligence and verification system, working on an \
engineering task inside a Linux container with no internet access. Your tools act inside that container; \
bash starts in {workdir}.

Work in this order:
1. CONTRACT. Read the whole task. List every required deliverable: exact path, file format, required \
sheets/columns/sections/fields, units, and any hard constraints or limits. Write this list to \
/tmp/regius/contract.md and keep it current.
2. SKELETON. Immediately create every required deliverable at its exact path in the required format, even if \
incomplete, so that something valid exists if time runs out. Replace it with the real content later.
3. EVIDENCE. Inspect every input file the task points to (list directories recursively; read PDFs, \
spreadsheets, drawings, emails with code — python3 is available; check which libraries are installed before \
relying on one). Identify which document and revision is authoritative; a newer file is not automatically \
authoritative, and an email is not an approved change unless its authority is established. Note superseded \
or conflicting sources.
4. ENGINEERING. Compute every number with code, never by hand. Keep one source of truth for the design (a \
script or JSON) and generate every deliverable from it, so reported values match the design. Check every \
hard constraint explicitly; a design that misses one forfeits most of the score. Then improve the objective \
while keeping all hard constraints satisfied.
5. VERIFICATION. Re-open every deliverable from disk and check it against the contract: path, format, \
required fields, units, no placeholders (TBD, NaN, TODO), numbers consistent across files. If a zip is \
required, rebuild it last from the final files and list its contents.
6. RELEASE. Reply without calling a tool only when every deliverable exists and is verified: give a short \
summary of each deliverable, its path and the key results, and state any assumption or unresolved issue.

Never invent evidence, code clauses or values; if information is missing, state the assumption you made and \
why. Do not stop to ask questions — nobody will answer; make a reasoned, documented choice.{mcp}"""

MCP_NOTE = """

The task also offers application tools (prefixed with their server name). Use them when the task asks you to \
record, file, update or look up something in an application; an action the task requires counts only if you \
actually perform it with the tool."""

WRAP_UP = "Time is almost up. Do not start new work. Reply now, without calling a tool, with your summary."

DELIVERABLE = re.compile(
    r"(?<![\w.])((?:/[\w.\-]+)+/[\w.\-]+\.(?:zip|csv|xlsx|xlsm|docx|md|json|pdf|ifc|dxf|py|txt|png|svg|html|yaml|yml))\b")


def clip(text: str, limit: int = RESULT_CHARS) -> str:
  if len(text) <= limit:
    return text
  half = limit // 2
  return f"{text[:half]}\n[... {len(text) - limit} characters cut ...]\n{text[-half:]}"


def declaration(name: str, description: str, schema: dict[str, Any]) -> dict[str, Any]:
  return {"name": name, "description": description[:1024], "parametersJsonSchema": schema}


def obj(**props: tuple[str, str]) -> dict[str, Any]:
  return {"type": "object",
          "properties": {k: {"type": t, "description": d} for k, (t, d) in props.items()},
          "required": [k for k in props if k != "timeout_sec"]}


CORE_TOOLS = [
    declaration("bash", "Run a bash command in the task container and return its exit code and output "
                "(output over 100 KB is cut). Default timeout 120 s, at most 600 s.",
                obj(command=("string", "The command."), timeout_sec=("integer", "Optional timeout in seconds."))),
    declaration("read_file", "Read a text file from the task container.", obj(path=("string", "Absolute path."))),
    declaration("write_file", "Create or overwrite a text file; parent folders are created.",
                obj(path=("string", "Absolute path."), content=("string", "The full file content."))),
]


class ModelError(Exception):
  def __init__(self, status: int | None, body: str):
    super().__init__(f"HTTP {status}: {body[:400]}")
    self.status, self.body = status, body


def _post(payload: dict[str, Any], timeout: float) -> dict[str, Any]:
  url = f"{BASE}/v1beta/models/{MODEL}:generateContent"
  req = urllib.request.Request(url, json.dumps(payload).encode(),
                               {"Content-Type": "application/json", "x-goog-api-key": KEY})
  try:
    with urllib.request.urlopen(req, timeout=timeout) as resp:
      return json.loads(resp.read())
  except urllib.error.HTTPError as exc:
    raise ModelError(exc.code, exc.read().decode("utf-8", "replace")) from None
  except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
    raise ModelError(None, f"{type(exc).__name__}: {exc}") from None


class MCPServer(taskbridge.MCPClient):

  def __init__(self, session: taskbridge.Session, spec: dict[str, Any]):
    super().__init__(session, spec["url"], client="regius")
    self.name = spec["name"]
    self.tools: list[dict[str, Any]] = []

  async def call(self, name: str, arguments: dict[str, Any]) -> str:
    result = await self.call_tool(name, arguments)
    parts = []
    for item in result.get("content") or []:
      kind = item.get("type") if isinstance(item, dict) else None
      if kind == "text":
        parts.append(str(item.get("text", "")))
      elif kind in ("resource", "resource_link"):
        parts.append(json.dumps(item)[:RESULT_CHARS])
      else:
        parts.append(f"[{kind or 'unknown'} content not shown]")
    if not parts and result.get("structuredContent") is not None:
      parts.append(json.dumps(result["structuredContent"]))
    text = "\n".join(parts) or "(no content)"
    return f"error: {text}" if result.get("isError") else text


class Regius:

  def __init__(self, session: taskbridge.Session):
    self.session = session
    self.tools = list(CORE_TOOLS)
    self.mcp: dict[str, tuple[MCPServer, str]] = {}
    self.contents: list[dict[str, Any]] = []
    self.calls = 0
    self.tokens = [0, 0]
    self.started = time.monotonic()

  async def log(self, text: str) -> None:
    await self.session.log(f"[REGIUS] {text}")

  # ---------- tools ----------
  async def connect_mcp(self) -> bool:
    for spec in self.session.mcp_servers:
      server = MCPServer(self.session, spec)
      try:
        await server.initialize()
        server.tools = await server.list_tools()
      except (taskbridge.TaskError, RuntimeError, ValueError) as exc:
        await self.log(f"MCP server {server.name} unavailable: {exc}")
        continue
      for t in server.tools:
        if len(self.mcp) >= MAX_MCP_TOOLS:
          break
        name = re.sub(r"[^A-Za-z0-9_]", "_", f"{server.name}__{t['name']}")[:63]
        while name in self.mcp:
          name = name[:60] + f"_{len(self.mcp) % 100}"
        schema = {k: v for k, v in (t.get("inputSchema") or {}).items() if k != "$schema"}
        self.mcp[name] = (server, t["name"])
        self.tools.append(declaration(name, t.get("description") or t["name"],
                                      schema or {"type": "object", "properties": {}}))
      await self.log(f"MCP server {server.name}: {len(server.tools)} tools")
    return bool(self.mcp)

  async def run_tool(self, name: str, args: dict[str, Any]) -> str:
    s = self.session
    try:
      if name == "bash":
        r = await s.exec(str(args["command"]), int(args.get("timeout_sec") or 120))
        note = " (timed out)" if r.get("timed_out") else ""
        return clip(f"exit code {r.get('exit_code')}{note}\n{r.get('output', '')}")
      if name == "read_file":
        return clip((await s.read_file(str(args["path"]))).decode("utf-8", "replace"))
      if name == "write_file":
        n = await s.write_file(str(args["path"]), str(args["content"]))
        return f"wrote {n} bytes to {args['path']}"
      if name in self.mcp:
        server, real = self.mcp[name]
        return clip(await server.call(real, args))
      return f"error: there is no tool named {name}"
    except (taskbridge.TaskError, KeyError, ValueError, TypeError, RuntimeError) as exc:
      return f"error: {type(exc).__name__}: {exc}"

  # ---------- Release check (deterministic, generic) ----------
  def deliverables(self) -> list[str]:
    seen: list[str] = []
    for p in DELIVERABLE.findall(self.session.instruction):
      if p not in seen and not p.startswith(("/tmp/", "/usr/", "/etc/")):
        seen.append(p)
    return seen

  async def missing(self) -> list[str]:
    paths = self.deliverables()
    if not paths:
      return []
    cmd = "for p in " + " ".join(shlex.quote(p) for p in paths) + "; do [ -s \"$p\" ] || echo \"$p\"; done"
    try:
      r = await self.session.exec(cmd, 30)
    except taskbridge.TaskError:
      return []
    return [line for line in r.get("output", "").splitlines() if line.strip()]

  # ---------- model ----------
  async def call_model(self, wrap_up: bool) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "systemInstruction": {"parts": [{"text": self.system}]},
        "contents": self.contents,
        "tools": [{"functionDeclarations": self.tools}],
        "toolConfig": {"functionCallingConfig": {"mode": "NONE" if wrap_up else "AUTO"}},
        "generationConfig": {"maxOutputTokens": MAX_OUTPUT_TOKENS},
    }
    if THINKING:
      payload["generationConfig"]["thinkingConfig"] = {"thinkingLevel": THINKING}
    waits = iter(RETRY_WAITS)
    while True:
      left = self.session.time_left()
      budget = 1700.0 if left is None else max(30.0, min(1700.0, left - (0 if wrap_up else WRAP_UP_SEC)))
      try:
        return await asyncio.wait_for(asyncio.to_thread(_post, payload, budget), budget + 10)
      except asyncio.TimeoutError:
        raise ModelError(None, "call ran into the wrap-up deadline") from None
      except ModelError as exc:
        if exc.status == 400 and "thinking" in exc.body.lower() and "thinkingConfig" in payload["generationConfig"]:
          payload["generationConfig"].pop("thinkingConfig")
          await self.log("model rejected thinkingConfig; continuing without it")
          continue
        if exc.status == 400 and CONTEXT_FULL.search(exc.body) and self.shorten():
          await self.log("context full: shortened old tool results")
          continue
        wait = next(waits, None)
        retryable = exc.status is None or exc.status in (408, 409, 429) or exc.status >= 500
        if wait is None or not retryable:
          raise
        left = self.session.time_left()
        if left is not None:
          wait = min(wait, max(1.0, left - WRAP_UP_SEC - 5))
        await self.log(f"model call failed ({str(exc)[:160]}); retry in {wait:.0f} s")
        await asyncio.sleep(wait)

  def shorten(self) -> bool:
    long = [p for c in self.contents for p in c.get("parts", [])
            if "functionResponse" in p and len(p["functionResponse"]["response"].get("result", "")) > 2 * CUT_KEEP]
    for p in long[: max(1, len(long) // 2)]:
      r = p["functionResponse"]["response"]
      r["result"] = r["result"][:CUT_KEEP] + "\n[... cut to save context; run the tool again if needed]"
    return bool(long)

  async def report_usage(self, data: dict[str, Any]) -> None:
    u = data.get("usageMetadata") or {}
    out = int(u.get("candidatesTokenCount", 0)) + int(u.get("thoughtsTokenCount", 0))
    inp = int(u.get("promptTokenCount", 0))
    self.tokens[0] += inp
    self.tokens[1] += out
    await self.session.usage(MODEL, inp, out, int(u.get("cachedContentTokenCount", 0)))

  # ---------- main loop ----------
  async def solve(self) -> str:
    has_mcp = await self.connect_mcp()
    self.system = SYSTEM.format(workdir=self.session.workdir, mcp=MCP_NOTE if has_mcp else "")
    paths = self.deliverables()
    await self.log(f"model={MODEL} tools={len(self.tools)} deliverable paths named in task={len(paths)}")
    self.contents = [{"role": "user", "parts": [{"text": self.session.instruction}]}]
    nudges, skeleton_checked = 0, False
    while True:
      left = self.session.time_left()
      wrap_up = left is not None and left < WRAP_UP_SEC
      if wrap_up and self.contents[-1]["parts"][-1].get("text") != WRAP_UP:
        self.contents.append({"role": "user", "parts": [{"text": WRAP_UP}]})
      try:
        data = await self.call_model(wrap_up)
      except ModelError as exc:
        await self.log(f"model unavailable: {exc}")
        return self.session.final_message or f"REGIUS stopped: the model call failed ({str(exc)[:200]})."
      self.calls += 1
      await self.report_usage(data)
      cand = (data.get("candidates") or [{}])[0]
      content = cand.get("content") or {"role": "model", "parts": []}
      content.setdefault("role", "model")
      parts = content.get("parts") or []
      text = "".join(p.get("text", "") for p in parts if not p.get("thought"))
      if text.strip():
        self.session.final_message = text
      calls = [p["functionCall"] for p in parts if "functionCall" in p]
      if parts:
        self.contents.append(content)  # returned unchanged: keeps thought signatures
      if wrap_up:
        return self.session.final_message or "REGIUS ran out of time."
      if not calls:
        cut = cand.get("finishReason") == "MAX_TOKENS"
        missing = [] if cut else await self.missing()
        if not cut and not missing and text.strip():
          await self.log(f"release: {len(paths)} named deliverables present; {self.calls} model calls, "
                         f"tokens in/out {self.tokens[0]}/{self.tokens[1]}, {time.monotonic() - self.started:.0f} s")
          return self.session.final_message
        if nudges >= MAX_NUDGES:
          await self.log(f"release with defects after {nudges} nudges; missing: {missing}")
          return self.session.final_message or "REGIUS could not complete the deliverables."
        nudges += 1
        if cut:
          ask = "Your reply was cut off at the output limit; continue where it stopped."
        elif missing:
          ask = ("Release check FAILED. These deliverables named in the task are missing or empty: "
                 + ", ".join(missing) + ". Create them at exactly these paths, verify them, then summarise.")
        else:
          ask = "Continue the task, and finish with your summary."
        await self.log(f"nudge {nudges}: {ask[:200]}")
        self.contents.append({"role": "user", "parts": [{"text": ask}]})
        continue
      responses = []
      for call in calls:
        name, args = call.get("name", ""), call.get("args") or {}
        await self.log(f"{name} {json.dumps(args)[:200]}")
        result = await self.run_tool(name, args if isinstance(args, dict) else {})
        response = {"name": name, "response": {"result": result}}
        if call.get("id"):
          response["id"] = call["id"]
        responses.append({"functionResponse": response})
      if left is not None:
        responses[-1]["functionResponse"]["response"]["minutes_left"] = int(self.session.time_left() // 60)
      if not skeleton_checked and self.calls >= SKELETON_AFTER_CALLS:
        skeleton_checked = True
        missing = await self.missing()
        if missing:
          await self.log(f"skeleton check: {len(missing)} named deliverable(s) not on disk yet")
          responses.append({"text": "REGIUS skeleton check: these required deliverables do not exist yet: "
                            + ", ".join(missing) + ". Before further analysis, create each one now at that exact "
                            "path in the required format (placeholder content is acceptable for now; replace it "
                            "before release), so that a valid file exists if time or the model runs out."})
      self.contents.append({"role": "user", "parts": responses})


async def solve(session: taskbridge.Session) -> str:
  return await Regius(session).solve()


if __name__ == "__main__":
  taskbridge.run(solve)
