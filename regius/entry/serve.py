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
from pathlib import Path
import re
import shlex
import time
import urllib.error
import urllib.request
from typing import Any

import taskbridge
from budget import Budget, BudgetError, estimate_tokens

MODEL = os.environ["MODEL_NAME"]
BASE = (os.environ.get("GOOGLE_GEMINI_BASE_URL") or "https://generativelanguage.googleapis.com").rstrip("/")
KEY = os.environ.get("GEMINI_API_KEY", "")
THINKING = os.environ.get("REGIUS_THINKING_LEVEL", "high")
MAX_OUTPUT_TOKENS = int(os.environ.get("MAX_OUTPUT_TOKENS", "32000"))
WRAP_UP_SEC = 300          # ask for the summary this long before the limit
RESULT_CHARS = int(os.environ.get("REGIUS_RESULT_CHARS", "12000"))  # a longer tool result loses its middle
CUT_KEEP = 1_500           # what an old tool result keeps once the context is full
RETRY_WAITS = (5, 15, 30, 60, 120, 120, 240)
MAX_NUDGES = 4
FRESH_EVERY = 10          # calls between in-run deliverable freshness checks
STALE_CALLS = int(os.environ.get("REGIUS_STALE_CALLS", "25"))  # calls without a rebuild before REGIUS insists
MASK_STEP = 60_000        # after a collapse, the prompt must grow this much more before the next one
BUDGET_HEADER = "X-Regius-Budget-Remaining-Usd"  # sent by tools/gemini_gateway.py in capped dev runs
REVIEW_ROUNDS = int(os.environ.get("REGIUS_REVIEW_ROUNDS", "2"))  # release reviews before accepting flags
TOOL_DIR = "/tmp/regius"
INSPECT_SRC = Path(__file__).with_name("inspect_tool.py")
MAX_MCP_TOOLS = 120
SKELETON_AFTER_CALLS = int(os.environ.get("REGIUS_SKELETON_AFTER_CALLS", "3"))  # then every named deliverable must exist
SKELETON_RECHECK = 5       # re-check this often (in model calls) until the skeleton exists
SKELETON_REMINDERS = 3
# Collapse old tool results only once the prompt reaches this many tokens (0: never). Pilot 1 measured that
# frequent small collapses cost more than they save: each one makes everything after it uncached
# ($1.875/M) to save tokens that were cached ($0.075/M). One large collapse pays back in ~10 calls.
MASK_AT_TOKENS = int(os.environ.get("REGIUS_MASK_AT_TOKENS", "150000"))
MASK_KEEP_RECENT = 6       # tool-result turns kept whole when collapsing
MASK_KEEP_CHARS = 600      # what a collapsed result keeps
MASK_MARK = "characters of this older result hidden to save context"
PROTECT_AT = 0.60          # budget share at which REGIUS switches to PROTECT (finish and verify)
WRAP_BUDGET_AT = 0.85      # budget share at which REGIUS asks for the final summary
MIN_WORK_OUTPUT = 4_000    # below this affordable output allowance, only a summary call is made
MIN_SUMMARY_OUTPUT = 1_000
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

Keep context small: search and read large files with targeted commands (grep, sed -n, head, python \
summaries) instead of dumping them whole; write extracted text to files under /tmp/regius and search those. \
Record key findings (authoritative sources, values with their source, decisions) in /tmp/regius/notes.md as \
you go: older tool results are collapsed during long runs, and the notes file is your memory.

If a deliverable includes a register of requirements, constraints or criteria: it is usually graded on \
recall of the requirements that govern the work, and a governing requirement missing from it can void the \
checks it governs. List every requirement you applied or that governs a quantity you report, one row per \
document and clause, from every adopted project document (criteria, specifications, letters, memoranda, \
RFIs, drawings), and never cite a superseded, cancelled or non-adopted document as the authority. A short \
register is almost always incomplete.

Never invent evidence, code clauses or values; if information is missing, state the assumption you made and \
why. Do not stop to ask questions — nobody will answer; make a reasoned, documented choice.{mcp}"""

MCP_NOTE = """

The task also offers application tools (prefixed with their server name). Use them when the task asks you to \
record, file, update or look up something in an application; an action the task requires counts only if you \
actually perform it with the tool."""

WRAP_UP = "Time is almost up. Do not start new work. Reply now, without calling a tool, with your summary."
WRAP_UP_BUDGET = ("The cost budget is almost used up. Do not start new work. Reply now, without calling a tool, "
                  "with your summary of each deliverable and its state.")
PROTECT = ("REGIUS budget guard: {pct:.0f}% of the cost budget is used. Switch to PROTECT mode now: stop exploring, "
           "bring every required deliverable to a complete, verified state at its exact path, then summarise.")


class BudgetExhausted(Exception):
  pass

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
      data = json.loads(resp.read())
      remaining = resp.headers.get(BUDGET_HEADER)
      if remaining is not None and isinstance(data, dict):
        try:
          data["_regius_budget_remaining"] = float(remaining)
        except ValueError:
          pass
      return data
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


def review_flags(path: str, rep: dict[str, Any]) -> list[str]:
  """Turns an inspection report into generic red flags. Task-independent; each is a prompt to check."""
  flags = []
  name = os.path.basename(path)
  if rep.get("not_a_valid_zip"):
    flags.append(f"{name}: is not a valid zip archive - build it with zipfile/zip from the final files")
  if rep.get("zip_corrupt_member"):
    flags.append(f"{name}: zip member {rep['zip_corrupt_member']} is corrupt")
  for part in rep.get("parts", []):
    label = part.get("table") or part.get("file") or "?"
    if part.get("error"):
      flags.append(f"{label}: {part['error']}")
    if part.get("placeholders"):
      flags.append(f"{label}: {part['placeholders']} placeholder value(s) (TBD/TODO/...)")
    if part.get("table") is not None:
      if part.get("rows", 0) <= 1:
        flags.append(f"{label}: only {part.get('rows', 0)} data row(s) - is it complete?")
      if part.get("empty_cells"):
        flags.append(f"{label}: {part['empty_cells']} empty cell(s) under the header")
      if part.get("numbers_stored_as_text"):
        flags.append(f"{label}: {part['numbers_stored_as_text']} number(s) stored as text")
    if part.get("characters") is not None and part["characters"] < 500:
      flags.append(f"{label}: only {part['characters']} characters - is it complete?")
    reg = part.get("register")
    if reg:
      if reg.get("rows_missing_document_or_clause"):
        flags.append(f"{label}: {reg['rows_missing_document_or_clause']} register row(s) without document or clause")
      if reg.get("rows_citing_superseded_words"):
        flags.append(f"{label}: {reg['rows_citing_superseded_words']} register row(s) cite a document described "
                     "as superseded/cancelled - cite the document in force instead")
      uncited = [d for d, _ in reg.get("documents_with_requirements_never_cited", [])]
      if uncited:
        flags.append(f"{label}: {reg.get('rows', 0)} rows. Project documents containing requirement language that "
                     f"the register never cites (check each: governing -> add its requirements; reference-only, "
                     f"superseded or cancelled -> leave out): " + "; ".join(uncited[:15]))
  return flags


class Regius:

  def __init__(self, session: taskbridge.Session):
    self.session = session
    self.tools = list(CORE_TOOLS)
    self.mcp: dict[str, tuple[MCPServer, str]] = {}
    self.contents: list[dict[str, Any]] = []
    self.calls = 0
    self.tokens = [0, 0]
    self.started = time.monotonic()
    self.budget: Budget | None = None
    self.last_prompt = (0, 0)  # (tokens reported, request characters) of the last call
    self.unknown_calls: list[str] = []
    self.summary_written = False
    self.mined = False  # requirement candidates written to TOOL_DIR in the task container
    self.reviews = 0
    self.open_flags: list[str] = []
    self.remote_budget: list[float] = []  # [remaining at first answer, latest remaining] from the gateway
    self.mask_at = MASK_AT_TOKENS
    self.mask_pending = False
    self.fresh = {"mtime": {}, "changed_at": 0, "nagged_at": 0}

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

  def project_root(self, paths: list[str]) -> str:
    m = re.search(r"working in `([^`]+)`", self.session.instruction)
    if m:
      return m.group(1)
    for p in paths:
      if "/output/" in p:
        return p.split("/output/")[0]
    if paths:
      return os.path.dirname(os.path.dirname(paths[0])) or "/"
    return self.session.workdir or "/"

  async def mine(self, paths: list[str]) -> str:
    """Copies the inspector into the container and extracts normative statements and supersession hints."""
    try:
      await self.session.write_file(f"{TOOL_DIR}/inspect_tool.py", INSPECT_SRC.read_text())
      await self.session.write_file(f"{TOOL_DIR}/instruction.md", self.session.instruction)
      root = self.project_root(paths)
      r = await self.session.exec(f"python3 {TOOL_DIR}/inspect_tool.py mine {shlex.quote(root)} {TOOL_DIR} "
                                  f"{TOOL_DIR}/instruction.md", 300)
      summary = json.loads((r.get("output") or "").strip().splitlines()[-1])
    except (taskbridge.TaskError, OSError, ValueError, IndexError) as exc:
      await self.log(f"requirement mining skipped: {str(exc)[:200]}")
      return ""
    self.mined = True
    await self.log(f"mined {summary.get('requirement_statements')} requirement statements from "
                   f"{summary.get('documents_with_requirements')} of {summary.get('documents_scanned')} documents; "
                   f"{summary.get('supersession_hint_lines')} supersession hints")
    return (f" REGIUS evidence index (machine-extracted, unverified): {summary.get('requirement_statements')} "
            f"normative statements from {summary.get('documents_with_requirements')} documents are in "
            f"{TOOL_DIR}/requirement_candidates.tsv (document, line, clause_guess, statement); documents ranked by "
            f"authority (named in the task, cited by other documents; superseded/reference labelled) in "
            f"{TOOL_DIR}/requirement_documents.tsv; {summary.get('supersession_hint_lines')} lines mentioning "
            f"supersession or cancellation in {TOOL_DIR}/supersession_hints.tsv. Use them to find governing "
            f"requirements and to settle which documents are in force; confirm each in its source before relying on it.")

  async def review(self) -> list[str]:
    """Deterministic release review of every named deliverable: returns red flags to check (not verdicts)."""
    flags: list[str] = []
    cands = f"{TOOL_DIR}/requirement_candidates.tsv" if self.mined else ""
    for path in self.deliverables():
      try:
        r = await self.session.exec(
          f"python3 {TOOL_DIR}/inspect_tool.py inspect {shlex.quote(path)} {cands}".strip(), 120)
        rep = json.loads((r.get("output") or "").strip().splitlines()[-1])
      except (taskbridge.TaskError, ValueError, IndexError):
        continue
      flags += review_flags(path, rep)
    return flags

  async def prepare(self) -> str:
    """Before any model call: create the folders of the named deliverables and check they are writable.

    Writes no deliverable content: a placeholder written by the harness would hold no engineering result.
    Returns a short note for the model, or "" when the task names no deliverable path.
    """
    paths = self.deliverables()
    if not paths:
      return ""
    folders = sorted({os.path.dirname(p) for p in paths})
    test = " ".join(shlex.quote(f) for f in folders)
    cmd = (f"for d in {test}; do mkdir -p \"$d\" 2>/dev/null && touch \"$d/.regius_write_test\" 2>/dev/null "
           f"&& rm -f \"$d/.regius_write_test\" || echo \"$d\"; done")
    try:
      r = await self.session.exec(cmd, 30)
      bad = [line for line in r.get("output", "").splitlines() if line.strip()]
    except taskbridge.TaskError as exc:
      await self.log(f"prepare: could not check deliverable folders: {exc}")
      return ""
    await self.log(f"prepare: {len(paths)} deliverable path(s); {len(folders) - len(bad)} folder(s) ready, "
                   f"{len(bad)} not writable")
    mined = await self.mine(paths)
    note = ("REGIUS pre-check: the task names these deliverables: " + ", ".join(paths)
            + f". Their folders exist and are writable. Create each file early (within your first "
            f"{SKELETON_AFTER_CALLS} steps), then improve it in place.")
    if bad:
      note += " NOT writable: " + ", ".join(bad) + "."
    return note + mined

  def _request_chars(self, payload: dict[str, Any]) -> int:
    text = json.dumps(payload)
    signatures = sum(len(p.get("thoughtSignature", "")) for c in self.contents for p in c.get("parts", []))
    return len(text) - signatures

  def _prompt_estimate(self, chars: int) -> int:
    tokens, last_chars = self.last_prompt
    if tokens:
      return tokens + estimate_tokens(max(0, chars - last_chars))
    return estimate_tokens(chars)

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
    chars = self._request_chars(payload)
    prompt = self._prompt_estimate(chars)
    worst = self.budget.worst_case(prompt, MAX_OUTPUT_TOKENS) if self.budget is not None else 0.0
    if self.budget is not None and self.budget.limit is not None:
      allowed = self.budget.affordable_output(prompt, MAX_OUTPUT_TOKENS)
      if allowed < (MIN_SUMMARY_OUTPUT if wrap_up else MIN_WORK_OUTPUT):
        raise BudgetExhausted(f"next call could cost up to ${self.budget.worst_case(prompt, MAX_OUTPUT_TOKENS):.3f}; "
                              f"{self.budget.summary()}")
      payload["generationConfig"]["maxOutputTokens"] = allowed
      worst = self.budget.worst_case(prompt, allowed)
    waits = iter(RETRY_WAITS)
    while True:
      left = self.session.time_left()
      budget = 1700.0 if left is None else max(30.0, min(1700.0, left - (0 if wrap_up else WRAP_UP_SEC)))
      try:
        data = await asyncio.wait_for(asyncio.to_thread(_post, payload, budget), budget + 10)
        self.last_prompt = (int((data.get("usageMetadata") or {}).get("promptTokenCount", 0) or 0), chars)
        return data
      except asyncio.TimeoutError:
        self.charge_unknown(worst, "abandoned at the deadline")
        raise ModelError(None, "call ran into the wrap-up deadline") from None
      except ModelError as exc:
        if exc.status is None:  # no HTTP answer: the provider may still have served (and billed) it
          self.charge_unknown(worst, "no HTTP answer")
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

  def charge_unknown(self, worst: float, why: str) -> None:
    """A call whose outcome is unknown counts at its worst case, so the guard never undercounts."""
    if self.budget is not None and worst:
      self.budget.spent += worst
      self.unknown_calls.append(why)

  async def status(self) -> str:
    """An honest, harness-written status used as the final message when the model wrote none."""
    paths = self.deliverables()
    missing = await self.missing() if paths else []
    present = [p for p in paths if p not in missing]
    return ("REGIUS status (written by the harness, not an engineering conclusion): the run ended before the "
            "model wrote its final summary. Deliverables on disk: " + (", ".join(present) or "none")
            + ". Missing or empty: " + (", ".join(missing) or "none") + ".")

  def shorten(self) -> bool:
    long = [p for c in self.contents for p in c.get("parts", [])
            if "functionResponse" in p and len(p["functionResponse"]["response"].get("result", "")) > 2 * CUT_KEEP]
    for p in long[: max(1, len(long) // 2)]:
      r = p["functionResponse"]["response"]
      r["result"] = r["result"][:CUT_KEEP] + "\n[... cut to save context; run the tool again if needed]"
    return bool(long)

  def mask_old_results(self) -> int:
    """Collapses long tool results older than the newest MASK_KEEP_RECENT tool turns.

    Done rarely and all at once (when the prompt reaches MASK_AT_TOKENS), because every collapse
    invalidates the implicit prompt cache from the first changed turn onwards.
    """
    turns = [c for c in self.contents
             if c.get("role") == "user" and any("functionResponse" in p for p in c.get("parts", []))]
    n = 0
    for c in turns[:-MASK_KEEP_RECENT] if MASK_KEEP_RECENT else turns:
      for p in c["parts"]:
        r = p.get("functionResponse", {}).get("response")
        text = r.get("result") if isinstance(r, dict) else None
        if isinstance(text, str) and len(text) > 2 * MASK_KEEP_CHARS and MASK_MARK not in text:
          r["result"] = (text[:MASK_KEEP_CHARS] + f"\n[... {len(text) - MASK_KEEP_CHARS} {MASK_MARK}; "
                         "rerun the tool or check /tmp/regius/notes.md if you need them]")
          n += 1
    return n

  def budget_fraction(self) -> float | None:
    """Share of the cost budget used: the harness's own limit, else the gateway's advertised remainder."""
    if self.budget is not None and self.budget.limit is not None:
      return self.budget.fraction_used()
    if self.remote_budget and self.remote_budget[0] > 0:
      return max(0.0, 1.0 - self.remote_budget[1] / self.remote_budget[0])
    return None

  async def freshness(self) -> str:
    """In-run check: has any named deliverable been rewritten recently? Returns a reminder or ""."""
    paths = self.deliverables()
    if not paths:
      return ""
    cmd = "stat -c '%Y %n' " + " ".join(shlex.quote(p) for p in paths) + " 2>/dev/null"
    try:
      r = await self.session.exec(cmd, 30)
    except taskbridge.TaskError:
      return ""
    mtimes = {}
    for line in (r.get("output") or "").splitlines():
      stamp, _, name = line.partition(" ")
      if stamp.isdigit():
        mtimes[name] = int(stamp)
    if mtimes != self.fresh["mtime"]:
      self.fresh["mtime"], self.fresh["changed_at"] = mtimes, self.calls
      return ""
    idle = self.calls - self.fresh["changed_at"]
    if idle < STALE_CALLS or self.calls - self.fresh["nagged_at"] < STALE_CALLS:
      return ""
    self.fresh["nagged_at"] = self.calls
    flags = await self.review()
    await self.log(f"freshness: deliverables not rewritten for {idle} calls; {len(flags)} review flag(s)")
    text = (f"REGIUS freshness check: the deliverables have not been rewritten for {idle} model calls. The file "
            "on disk is what gets graded if the run ends now. Rebuild every deliverable from your current "
            "results (partial is fine), then continue.")
    if flags:
      text += " Current state of the file on disk:\n- " + "\n- ".join(flags[:6])
    return text

  async def report_usage(self, data: dict[str, Any]) -> None:
    u = data.get("usageMetadata") or {}
    out = int(u.get("candidatesTokenCount", 0)) + int(u.get("thoughtsTokenCount", 0))
    inp = int(u.get("promptTokenCount", 0))
    if self.budget is not None:
      self.budget.charge(u)
    remaining = data.get("_regius_budget_remaining")
    if isinstance(remaining, float):
      if not self.remote_budget:
        self.remote_budget = [remaining, remaining]
      self.remote_budget[1] = remaining
    self.tokens[0] += inp
    self.tokens[1] += out
    await self.session.usage(MODEL, inp, out, int(u.get("cachedContentTokenCount", 0)))

  # ---------- main loop ----------
  async def solve(self) -> str:
    try:
      self.budget = Budget.from_env(MODEL)
    except BudgetError as exc:
      await self.log(f"budget configuration refused: {exc}")
      return f"REGIUS did not start: {exc}"
    note = await self.prepare()
    has_mcp = await self.connect_mcp()
    self.system = SYSTEM.format(workdir=self.session.workdir, mcp=MCP_NOTE if has_mcp else "")
    paths = self.deliverables()
    await self.log(f"model={MODEL} tools={len(self.tools)} deliverable paths named in task={len(paths)} "
                   f"budget: {self.budget.summary()}")
    first = [{"text": self.session.instruction}] + ([{"text": note}] if note else [])
    # what the evaluator receives if the run is cancelled before the model writes a summary
    self.session.final_message = ("REGIUS status (written by the harness, not an engineering conclusion): the run "
                                  "was stopped before the model wrote its final summary. Named deliverables: "
                                  + (", ".join(paths) or "none") + ".")
    self.contents = [{"role": "user", "parts": first}]
    nudges, skeleton_ok, reminders, protected = 0, not paths, 0, False
    while True:
      left = self.session.time_left()
      out_of_time = left is not None and left < WRAP_UP_SEC
      used = self.budget_fraction()
      out_of_budget = used is not None and used >= WRAP_BUDGET_AT
      wrap_up = out_of_time or out_of_budget
      ask = WRAP_UP if out_of_time else WRAP_UP_BUDGET
      if wrap_up and self.contents[-1]["parts"][-1].get("text") not in (WRAP_UP, WRAP_UP_BUDGET):
        self.contents.append({"role": "user", "parts": [{"text": ask}]})
      try:
        data = await self.call_model(wrap_up)
      except BudgetExhausted as exc:
        if not wrap_up:  # one cheaper summary call, if the budget allows it
          self.contents.append({"role": "user", "parts": [{"text": WRAP_UP_BUDGET}]})
          try:
            data = await self.call_model(True)
          except (BudgetExhausted, ModelError):
            data = None
          if data is not None:
            self.calls += 1
            await self.report_usage(data)
            parts = ((data.get("candidates") or [{}])[0].get("content") or {}).get("parts") or []
            text = "".join(p.get("text", "") for p in parts if not p.get("thought"))
            if text.strip():
              self.session.final_message = text
        await self.log(f"budget stop: {exc}")
        return (self.session.final_message if self.summary_written else None) or (await self.status() + f" Stopped at the cost budget "
                                              f"({self.budget.summary()}).")
      except ModelError as exc:
        await self.log(f"model unavailable: {exc}")
        return (self.session.final_message if self.summary_written else None) or (await self.status() + f" The model call failed: {str(exc)[:200]}")
      self.calls += 1
      await self.report_usage(data)
      cand = (data.get("candidates") or [{}])[0]
      content = cand.get("content") or {"role": "model", "parts": []}
      content.setdefault("role", "model")
      parts = content.get("parts") or []
      text = "".join(p.get("text", "") for p in parts if not p.get("thought"))
      calls = [p["functionCall"] for p in parts if "functionCall" in p]
      if cand.get("finishReason") == "MAX_TOKENS" and not wrap_up:
        # A truncated reply cannot be continued (a cut tool call is unusable) and would add tens of
        # thousands of tokens to every later prompt: drop it and ask for smaller pieces.
        nudges += 1
        if nudges > MAX_NUDGES:
          await self.log(f"release after {nudges - 1} consecutive replies without progress (output limit)")
          return (self.session.final_message if self.summary_written else None) or await self.status()
        ask = ("Your previous reply hit the output limit and was discarded. Never put large content in one "
               "reply: write big files in parts of under 20 KB (several write_file calls, or a short script "
               "that builds the file from the input data), and keep each reply short.")
        await self.log(f"nudge {nudges}: output limit reached; truncated reply discarded")
        self.contents.append({"role": "user", "parts": [{"text": ask}]})
        continue
      if text.strip() and not calls:  # text beside tool calls is working chatter, not a summary
        self.session.final_message = text
        self.summary_written = True
      if parts:
        self.contents.append(content)  # returned unchanged: keeps thought signatures
      if wrap_up:
        await self.log(f"wrap-up ({'time' if out_of_time else 'budget'}): {self.calls} model calls, "
                       f"{self.budget.summary()}")
        return (self.session.final_message if self.summary_written else None) or await self.status()
      if not calls:
        missing = await self.missing()
        if not missing and text.strip() and self.reviews < REVIEW_ROUNDS:
          flags = await self.review()
          self.open_flags = flags
          if flags:
            self.reviews += 1
            await self.log(f"release review {self.reviews}: {len(flags)} flag(s): " + " | ".join(flags)[:600])
            self.contents.append({"role": "user", "parts": [{"text": (
              "REGIUS release review (deterministic inspection of your deliverables; each flag is something to "
              "check, not a verdict):\n- " + "\n- ".join(flags) + "\nFix every real defect, rebuild the "
              "deliverable from your source of truth, re-check it, then reply with your summary again. If a flag "
              "is intended, say why in the summary.")}]})
            continue
        if not missing and text.strip():
          if self.reviews >= REVIEW_ROUNDS:  # re-inspect: the flags may have been fixed since the last round
            self.open_flags = await self.review()
          if self.open_flags and self.reviews >= REVIEW_ROUNDS:
            self.session.final_message += ("\n\nREGIUS release review (harness, deterministic): flags still open "
                                           "after review: " + "; ".join(self.open_flags)[:3000])
          await self.log(f"release: {len(paths)} named deliverables present; {self.calls} model calls, "
                         f"tokens in/out {self.tokens[0]}/{self.tokens[1]}, {time.monotonic() - self.started:.0f} s, "
                         f"{self.budget.summary()}")
          return self.session.final_message
        if nudges >= MAX_NUDGES:
          await self.log(f"release with defects after {nudges} nudges; missing: {missing}")
          if not self.summary_written:
            return await self.status()
          if missing:  # the model's summary may claim more than exists: state the checked facts
            self.session.final_message += ("\n\nREGIUS release check (harness, checked on disk): missing or empty "
                                           "at release: " + ", ".join(missing) + ".")
          return self.session.final_message
        nudges += 1
        if missing:
          ask = ("Release check FAILED. These deliverables named in the task are missing or empty: "
                 + ", ".join(missing) + ". Create them at exactly these paths, verify them, then summarise.")
        else:
          ask = "Continue the task, and finish with your summary."
        await self.log(f"nudge {nudges}: {ask[:200]}")
        self.contents.append({"role": "user", "parts": [{"text": ask}]})
        continue
      nudges = 0  # tool use is progress: the nudge limit counts consecutive replies without it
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
      due = self.calls >= SKELETON_AFTER_CALLS and (self.calls - SKELETON_AFTER_CALLS) % SKELETON_RECHECK == 0
      if not skeleton_ok and due and reminders < SKELETON_REMINDERS:
        missing = await self.missing()
        skeleton_ok = not missing
        if missing:
          reminders += 1
          await self.log(f"skeleton check {reminders}: {len(missing)} named deliverable(s) not on disk yet")
          responses.append({"text": "REGIUS skeleton check: these required deliverables do not exist yet: "
                            + ", ".join(missing) + ". Before further analysis, create each one now at that exact "
                            "path in the required format (placeholder content is acceptable for now; replace it "
                            "before release), so that a valid file exists if time or the model runs out."})
      used = self.budget_fraction()
      if not protected and used is not None and used >= PROTECT_AT:
        protected = True
        await self.log(f"PROTECT mode: {100 * used:.0f}% of the budget used")
        responses.append({"text": PROTECT.format(pct=100 * used)})
        self.fresh["nagged_at"] = -STALE_CALLS  # the next freshness check may insist at once
      if skeleton_ok and self.calls % FRESH_EVERY == 0:
        reminder = await self.freshness()
        if reminder:
          responses.append({"text": reminder})
      self.contents.append({"role": "user", "parts": responses})
      if self.mask_pending:  # first prompt size after a collapse sets the next threshold (hysteresis)
        self.mask_at = max(MASK_AT_TOKENS, self.last_prompt[0] + MASK_STEP)
        self.mask_pending = False
      elif MASK_AT_TOKENS and self.last_prompt[0] >= self.mask_at:
        n = self.mask_old_results()
        if n:
          self.mask_pending = True
          await self.log(f"context: collapsed {n} older tool result(s)")


async def solve(session: taskbridge.Session) -> str:
  """Runs REGIUS; an unexpected harness error still ends with a `done` frame and an honest message."""
  agent = Regius(session)
  try:
    return await agent.solve()
  except (taskbridge.Cancelled, asyncio.CancelledError):
    raise
  except Exception as exc:  # pylint: disable=broad-except
    await session.log(f"[REGIUS] harness error: {type(exc).__name__}: {str(exc)[:300]}")
    if agent.summary_written:
      return session.final_message
    try:
      return await agent.status() + f" Harness error: {type(exc).__name__}."
    except Exception:  # pylint: disable=broad-except
      return f"REGIUS stopped on a harness error ({type(exc).__name__}) before writing a summary."


if __name__ == "__main__":
  taskbridge.run(solve)
