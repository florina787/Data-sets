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
CORRECTION_TURNS = 2       # forced writing turns per correction attempt
CORRECTION_ATTEMPTS = 2    # the first request, then one more explicit retry; then give up
MAX_CORRECTIONS = 4        # correction cycles per run (back-off between them: 25, 50, 100 calls)
STOP_AFTER_CALLS = int(os.environ.get("REGIUS_STOP_AFTER_CALLS", "250"))  # see late()
LATE_SHARE = 0.5           # from this share of budget or time on, work in progress no longer defers a correction
CORRECTION_TOOLS = ["read_file", "write_file", "bash"]  # MCP tools are withheld during a correction
SEARCH_EXTRA = ["/tmp"]     # where working copies of archive members are looked for (besides the output folders)
REGRESSION_RATIO = 0.5
# Review items that are a judgement (the model may rightly keep them), not an objective defect: they are
# reported, but a correction is not counted as failed because they remain.
JUDGEMENT_KEYS = ("|rows", "|uncited", "|nocite", "|superseded", "|empty", "|textnum", "|clausenum", "|uninspected")
UNRESPONSIVE_LIMIT = 2     # work stops only after this many corrections in which no file changed at all     # a deliverable this much less complete than the best checkpoint is restored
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
RFIs, drawings), and never cite a superseded, cancelled or non-adopted document as the authority. In each \
row put the document's identifier as printed on it, the exact clause, section or table number in the clause \
column, and the governing value with its units in the requirement text, so that each row can be checked \
against its source. When the task sets no maximum, more complete is better: build the register early from \
the governing documents and extend it as you work. A short register is almost always incomplete.

Never invent evidence, code clauses or values; if information is missing, state the assumption you made and \
why. Do not stop to ask questions — nobody will answer; make a reasoned, documented choice.{mcp}"""

MCP_NOTE = """

The task also offers application tools (prefixed with their server name). Use them when the task asks you to \
record, file, update or look up something in an application; an action the task requires counts only if you \
actually perform it with the tool."""

WRAP_UP = "Time is almost up. Do not start new work. Reply now, without calling a tool, with your summary."
WRAP_UP_BUDGET = ("The cost budget is almost used up. Do not start new work. Reply now, without calling a tool, "
                  "with your summary of each deliverable and its state.")
WRAP_UP_CORRECTION = ("Mandatory corrections left the deliverables unchanged, so the work phase has ended. Reply "
                      "now, without calling a tool, with your summary; say plainly which deliverables are "
                      "incomplete and which defects remain.")
PROTECT = ("REGIUS budget guard: {pct:.0f}% of the cost budget is used. Switch to PROTECT mode now: stop exploring, "
           "bring every required deliverable to a complete, verified state at its exact path, then summarise.")


class BudgetExhausted(Exception):
  pass

DELIVERABLE = re.compile(
    r"(?<![\w.])((?:/[\w.\-]+)+/[\w.\-]+\.(?:zip|csv|xlsx|xlsm|docx|md|json|pdf|ifc|dxf|py|txt|png|svg|html|yaml|yml))\b")
# Output folders written relative to the workspace: `output/solution.py`, `submission/model.ifc`, "under `output/`"
OUT_DIR_NAMES = r"(?:output|outputs|submission|submissions|deliverables?|results?)"
REL_DELIVERABLE = re.compile(r"(?<![\w./\-])(?:\./)?(" + OUT_DIR_NAMES + r"/[\w.\-/]*[\w\-]\.(?:zip|csv|xlsx|xlsm|"
                             r"docx|md|json|pdf|ifc|dxf|py|txt|png|svg|html|yaml|yml))\b")
EMPTY_DIR_MARK = "(no deliverable saved in this folder yet)"
# Tool worlds: deliverables are saved through the task's tool servers into the shared workspace, and actions
# (such as sent mail) are kept in each app's storage. The grader reads what changed there.
WORLD_ROOTS = ["/app/files", "/filesystem", "/.apps_data"]
SAVED_AS = re.compile(r"\b(?:saved|save (?:it|this|them)|filed|file (?:it|this))\s+as\s+"
                      r"(?:[`\"\u201c]([^`\"\u201d\n]{3,120})[`\"\u201d]|([A-Za-z0-9][\w.\-/]{2,120}[\w)]))", re.I)
OUT_DIR = re.compile(r"\b(?:under|in|into|to)\s+`(?:\./)?(" + OUT_DIR_NAMES + r")/?`", re.I)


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


def uninspected_part(part: dict[str, Any]) -> bool:
  """The inspector could only see that the file exists (an unsupported format): no content was checked."""
  return set(part) <= {"file", "bytes"}


def coverage(st: dict[str, Any] | None) -> dict[str, int]:
  """How much of the deliverable state REGIUS actually checked: files inspected in content, files seen only to
  exist (format not supported), and missing files."""
  out = {"deliverables": 0, "inspected": 0, "existence_only": 0, "missing": 0}
  for e in (st or {}).get("files", {}).values():
    out["deliverables"] += 1
    rep = e.get("report") or {"exists": e.get("exists", False)}
    parts = rep.get("parts") or []
    if not rep.get("exists", e.get("exists", False)):
      out["missing"] += 1
    elif parts and all(uninspected_part(p) for p in parts):
      out["existence_only"] += 1
    else:
      out["inspected"] += 1
  return out


def review_items(path: str, rep: dict[str, Any], stale: list[dict] | None = None) -> list[dict[str, Any]]:
  """Turns an inspection report into generic review items. Task-independent; each is a prompt to check.

  Each item: key (stable, to tell later whether it was fixed), critical (blocks completion), text, and
  optionally measure/better (a number that must move up or down for the defect to count as improved).
  """
  items: list[dict[str, Any]] = []
  name = os.path.basename(path)

  def add(key, critical, text, measure=None, better=None):
    items.append({"key": f"{name}|{key}", "critical": critical, "text": text, "measure": measure, "better": better})

  if not rep.get("exists", True):
    add("missing", True, f"{name}: does not exist")
    return items
  if rep.get("parse_failure"):
    add("parse_failure", True, f"{name}: could not be inspected ({rep['parse_failure']})")
  if rep.get("not_a_valid_zip"):
    add("zip_invalid", True, f"{name}: is not a valid zip archive - build it with zipfile/zip from the final files")
  if rep.get("zip_corrupt_member"):
    add("zip_corrupt", True, f"{name}: zip member {rep['zip_corrupt_member']} is corrupt")
  for st in stale or []:
    add(f"stale:{st['member']}", True, f"{name}: not rebuilt after {st['newer_file']} changed (member "
        f"{st['member']} differs) - rebuild the archive from the final files")
  for part in rep.get("parts", []):
    label = part.get("table") or part.get("file") or "?"
    if uninspected_part(part):
      add(f"{label}|uninspected", False, f"{label}: REGIUS cannot inspect this format (only that it exists, "
          f"{part.get('bytes', 0)} bytes) - open or parse it yourself and check its content before release")
    if part.get("error"):
      add(f"{label}|error", True, f"{label}: {part['error']}")
    if part.get("placeholders"):
      add(f"{label}|placeholders", True, f"{label}: {part['placeholders']} placeholder value(s) (TBD/TODO/...)",
          part["placeholders"], "down")
    if part.get("table") is not None:
      if part.get("rows", 0) <= 1:
        add(f"{label}|rows", True, f"{label}: only {part.get('rows', 0)} data row(s) - is it complete?",
            part.get("rows", 0), "up")
      if part.get("empty_cells"):
        add(f"{label}|empty", False, f"{label}: {part['empty_cells']} empty cell(s) under the header",
            part["empty_cells"], "down")
      if part.get("numbers_stored_as_text"):
        add(f"{label}|textnum", False, f"{label}: {part['numbers_stored_as_text']} number(s) stored as text",
            part["numbers_stored_as_text"], "down")
    if part.get("characters") is not None and part["characters"] < 500:
      add(f"{label}|short", True, f"{label}: only {part['characters']} characters - is it complete?",
          part["characters"], "up")
    reg = part.get("register")
    if reg:
      if reg.get("rows_missing_document_or_clause"):
        add(f"{label}|nocite", True, f"{label}: {reg['rows_missing_document_or_clause']} register row(s) without "
            "document or clause", reg["rows_missing_document_or_clause"], "down")
      if reg.get("rows_clause_without_number"):
        add(f"{label}|clausenum", False, f"{label}: {reg['rows_clause_without_number']} register row(s) whose clause "
            "cell has no clause, section or table number - cite the exact number", reg["rows_clause_without_number"],
            "down")
      if reg.get("rows_citing_superseded_words"):
        add(f"{label}|superseded", True, f"{label}: {reg['rows_citing_superseded_words']} register row(s) cite a "
            "document described as superseded/cancelled - cite the document in force instead",
            reg["rows_citing_superseded_words"], "down")
      uncited = [d for d, _ in reg.get("documents_with_requirements_never_cited", [])]
      if uncited:
        add(f"{label}|uncited", True, f"{label}: {reg.get('rows', 0)} rows. Project documents containing requirement "
            "language that the register never cites (check each: governing -> add its requirements; "
            "reference-only, superseded or cancelled -> leave out): " + "; ".join(uncited[:15]), len(uncited), "down")
  return items


def review_flags(path: str, rep: dict[str, Any], stale: list[dict] | None = None) -> list[str]:
  return [i["text"] for i in review_items(path, rep, stale)]


def completeness(rep: dict[str, Any]) -> float:
  """A size-of-content measure used only to tell whether a write made a deliverable much less complete."""
  if not rep or not rep.get("exists", True):
    return 0.0
  total = float(len(rep.get("zip_members") or []))
  for part in rep.get("parts", []):
    total += part.get("rows", 0) or 0
    total += (part.get("characters", 0) or 0) / 200.0
  return total


def judge(before: list[dict], after: list[dict], targets: list[dict], changed: bool) -> dict[str, Any]:
  """Did a correction turn fix what it was asked to fix? A changed file alone is not a correction."""
  if not changed:
    return {"outcome": "unchanged", "resolved": [], "improved": [], "remaining": targets, "new": []}
  now = {i["key"]: i for i in after}
  resolved, improved, remaining = [], [], []
  for t in targets:
    a = now.get(t["key"])
    if a is None:
      resolved.append(t)
    elif t.get("measure") is not None and a.get("measure") is not None and (
        (t["better"] == "up" and a["measure"] > t["measure"]) or (t["better"] == "down" and a["measure"] < t["measure"])):
      improved.append(a)
    else:
      remaining.append(a)
  seen = {i["key"] for i in before}
  new = [i for i in after if i["critical"] and i["key"] not in seen]
  if not remaining and not improved and not new:
    outcome = "corrected"
  elif resolved or improved:
    outcome = "partial"
  else:
    outcome = "not_corrected"
  return {"outcome": outcome, "resolved": resolved, "improved": improved, "remaining": remaining, "new": new}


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
    self.dir_files: list[str] = []  # files found in output folders the task names without naming files
    self.world_snapshot = False             # tool world: the world's state was recorded before the agent acted
    self.world_apps: dict[str, int] = {}    # app storage folders changed since the snapshot (recorded actions)
    self.reviews = 0
    self.open_flags: list[str] = []
    self.remote_budget: list[float] = []  # [remaining at first answer, latest remaining] from the gateway
    self.mask_at = MASK_AT_TOKENS
    self.mask_pending = False
    self.fresh = {"hash": {}, "changed_at": 0, "nagged_at": 0}
    self.corr: dict[str, Any] | None = None   # an active mandatory correction
    self.corrections = 0
    self.unresolved: list[str] = []           # defects a failed correction left open
    self.stop_work = False                    # corrections changed nothing, repeatedly: summarise and stop
    self.unresponsive = 0                     # failed corrections in which no deliverable changed at all
    self.failed_corrections = 0
    self.next_check = 0                       # no new correction before this call (back-off)
    self.work_seen = 0.0                      # newest working-file time seen
    self.work_changed_at = 0                  # call at which working files last changed
    self.best: dict[str, Any] | None = None   # best checkpoint so far: label, completeness, hashes
    self.checkpoints: list[dict[str, Any]] = []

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
  def named_deliverables(self) -> list[str]:
    """File paths the task names: absolute ones, and output-folder paths relative to the workspace."""
    seen: list[str] = []
    for p in DELIVERABLE.findall(self.session.instruction):
      if p not in seen and not p.startswith(("/tmp/", "/usr/", "/etc/")):
        seen.append(p)
    base = self.session.workdir or "/app"
    for rel in REL_DELIVERABLE.findall(self.session.instruction):
      p = os.path.normpath(os.path.join(base, rel))
      if p not in seen and not any(q.endswith("/" + rel) for q in seen):
        seen.append(p)
    return seen

  def output_dirs(self) -> list[str]:
    """Output folders the task names without naming the files in them ("save ... under `output/`")."""
    base = self.session.workdir or "/app"
    named = self.named_deliverables()
    out = []
    for d in OUT_DIR.findall(self.session.instruction):
      p = os.path.normpath(os.path.join(base, d))
      if p not in out and not any(q.startswith(p + "/") for q in named):
        out.append(p)
    return out

  def tool_world(self) -> bool:
    """The task gives tool servers and names no deliverable path or output folder: its results are whatever the
    agent creates or changes in the shared workspace and the apps' storage."""
    return bool(self.session.mcp_servers) and not self.named_deliverables() and not self.output_dirs()

  def world_targets(self) -> list[str]:
    """Names the task asks a document to be saved or filed as (extension usually left to the app)."""
    out = []
    for quoted, bare in SAVED_AS.findall(self.session.instruction):
      name = (quoted or bare).strip().rstrip(".")
      if name not in out:
        out.append(name)
    return out

  def target_found(self, name: str) -> bool:
    stem = os.path.splitext(os.path.basename(name))[0].lower()
    return any(os.path.splitext(os.path.basename(p))[0].lower() == stem for p in self.dir_files)

  def deliverables(self) -> list[str]:
    """Named files, plus the files found so far in named output folders (see refresh_dir_files)."""
    named = self.named_deliverables()
    return named + [p for p in self.dir_files if p not in named]

  async def refresh_dir_files(self) -> None:
    if self.world_snapshot:
      try:
        r = await self.session.exec(f"python3 {TOOL_DIR}/inspect_tool.py world-diff --base {TOOL_DIR}/world.json "
                                    f"--skip {TOOL_DIR}", 120)
        d = json.loads((r.get("output") or "").strip().splitlines()[-1])
        self.dir_files = [p for p in d.get("documents", []) if not p.startswith(TOOL_DIR)][:40]
        self.world_apps = d.get("app_changes") or {}
      except (taskbridge.TaskError, ValueError, IndexError, AttributeError):
        pass
      return
    dirs = self.output_dirs()
    if not dirs:
      return
    cmd = ("find " + " ".join(shlex.quote(d) for d in dirs) + " -maxdepth 3 -type f ! -name '.*' "
           "! -path '*/__pycache__/*' 2>/dev/null | sort | head -40")
    try:
      r = await self.session.exec(cmd, 30)
      self.dir_files = [line.strip() for line in r.get("output", "").splitlines() if line.strip().startswith("/")]
    except taskbridge.TaskError:
      pass

  async def missing(self) -> list[str]:
    await self.refresh_dir_files()
    if self.world_snapshot:
      gone = [f"{n} (to be saved through the task's tools; no new or changed file with that name yet)"
              for n in self.world_targets() if not self.target_found(n)]
      if not gone and not self.dir_files and not self.world_apps:
        gone = ["no document saved and no action recorded in the task's workspace or apps yet"]
      return gone
    empty_dirs = [d + "/ (no files saved there yet)" for d in self.output_dirs()
                  if not any(p.startswith(d + "/") for p in self.dir_files)]
    paths = self.deliverables()
    if not paths:
      return empty_dirs
    cmd = "for p in " + " ".join(shlex.quote(p) for p in paths) + "; do [ -s \"$p\" ] || echo \"$p\"; done"
    try:
      r = await self.session.exec(cmd, 30)
    except taskbridge.TaskError:
      return empty_dirs
    return [line for line in r.get("output", "").splitlines() if line.strip()] + empty_dirs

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
    st = await self.deliverable_state()
    return [i["text"] for i in self.items_of(st)] if st else []

  # ---------- deliverable state, checkpoints and mandatory correction ----------
  async def deliverable_state(self) -> dict[str, Any] | None:
    await self.refresh_dir_files()
    # an empty named output folder stands as one missing file, so that the review and corrections see it
    paths = self.deliverables() + [d + "/" + EMPTY_DIR_MARK for d in self.output_dirs()
                                   if not any(p.startswith(d + "/") for p in self.dir_files)]
    if self.world_snapshot:
      base = WORLD_ROOTS[0]
      paths += [f"{base}/{n} (not saved yet)" for n in self.world_targets() if not self.target_found(n)]
      if not paths and not self.world_apps:
        paths = [f"{base}/{EMPTY_DIR_MARK}"]
    if not paths:
      return None
    cands = f"{TOOL_DIR}/requirement_candidates.tsv" if self.mined else ""
    search = sorted({os.path.dirname(p) for p in paths} | {self.session.workdir or "/app"} | set(SEARCH_EXTRA))
    cmd = (f"python3 {TOOL_DIR}/inspect_tool.py state --cands {shlex.quote(cands) if cands else chr(39) * 2} "
           f"--search {shlex.quote(','.join(search))} --skip {TOOL_DIR}/checkpoints -- "
           + " ".join(shlex.quote(p) for p in paths))
    try:
      r = await self.session.exec(cmd, 180)
      st = json.loads((r.get("output") or "").strip().splitlines()[-1])
      return st if isinstance(st.get("files"), dict) else None
    except (taskbridge.TaskError, ValueError, IndexError, AttributeError):
      return None

  @staticmethod
  def items_of(st: dict[str, Any] | None) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    for path, e in (st or {}).get("files", {}).items():
      rep = e.get("report") or {"exists": e.get("exists", False)}
      items += review_items(path, rep, e.get("stale_members"))
    return items

  @staticmethod
  def hashes(st: dict[str, Any]) -> dict[str, str]:
    return {p: e.get("sha256", "") for p, e in st.get("files", {}).items()}

  @staticmethod
  def total_completeness(st: dict[str, Any]) -> float:
    return sum(completeness(e.get("report") or {}) for e in st.get("files", {}).values())

  async def save_checkpoint(self, st: dict[str, Any], why: str) -> None:
    """Keeps a recoverable copy of the deliverables after a meaningful update, with a manifest."""
    paths = [p for p, e in st["files"].items() if e.get("exists")]
    if not paths:
      return
    label = f"c{len(self.checkpoints) + 1:02d}"
    store = f"{TOOL_DIR}/checkpoints"
    try:
      r = await self.session.exec(f"python3 {TOOL_DIR}/inspect_tool.py checkpoint --store {store} --label {label} -- "
                                  + " ".join(shlex.quote(p) for p in paths), 120)
      json.loads((r.get("output") or "").strip().splitlines()[-1])
    except (taskbridge.TaskError, ValueError, IndexError):
      return
    entry = {"label": label, "call": self.calls, "why": why, "completeness": round(self.total_completeness(st), 1),
             "critical_defects": sum(1 for i in self.items_of(st) if i["critical"]), "sha256": self.hashes(st)}
    self.checkpoints.append(entry)
    if self.best is None or entry["completeness"] >= self.best["completeness"]:
      self.best = entry
    try:
      await self.session.write_file(f"{store}/manifest.json", json.dumps(
        {"best": self.best["label"], "checkpoints": self.checkpoints}, indent=1))
    except taskbridge.TaskError:
      pass
    await self.log(f"checkpoint {label} ({why}): completeness {entry['completeness']}, "
                   f"{entry['critical_defects']} critical defect(s)")

  async def guard_regression(self, st: dict[str, Any]) -> tuple[dict[str, Any], str]:
    """Never lets a skeleton or a much smaller file replace a more complete saved deliverable."""
    if not self.best or self.hashes(st) == self.best["sha256"]:
      return st, ""
    now = self.total_completeness(st)
    if now >= REGRESSION_RATIO * self.best["completeness"]:
      return st, ""
    paths = list(self.best["sha256"])
    try:
      await self.session.exec(f"python3 {TOOL_DIR}/inspect_tool.py restore --store {TOOL_DIR}/checkpoints "
                              f"--label {self.best['label']} -- " + " ".join(shlex.quote(p) for p in paths), 120)
    except taskbridge.TaskError:
      return st, ""
    await self.log(f"regression: completeness {now:.1f} < {REGRESSION_RATIO} x {self.best['completeness']}; "
                   f"restored checkpoint {self.best['label']}")
    restored = await self.deliverable_state() or st
    return restored, (f"REGIUS restored checkpoint {self.best['label']}: your last write made the deliverables much "
                      f"less complete (completeness {now:.1f} against {self.best['completeness']}). Edit the restored "
                      "files; never replace finished content with a skeleton.")

  def correction_text(self, attempt: int) -> str:
    c = self.corr
    files = sorted({t["key"].split("|")[0] for t in c["targets"]})
    paths = [p for p in self.deliverables() if os.path.basename(p) in files] or self.deliverables()
    defects = "\n- " + "\n- ".join(t["text"] for t in c["targets"][:12])
    if attempt == 1:
      return ("REGIUS mandatory correction (enforced by the harness): the deliverables on disk have critical defects "
              f"and have not been rewritten for {c['idle']} model calls. Your next turns are writing turns: only "
              "read_file, write_file and bash are available, and the harness checks the files' contents afterwards. "
              f"Rebuild {', '.join(paths)} now from your current results (partial content is fine; skeletons are "
              f"not) and fix these defects:{defects}\nIf the deliverable is a zip, rebuild the zip after changing its "
              "files. Research comes after the files are written.")
    return ("REGIUS mandatory correction, final attempt: the deliverables were not corrected. Do exactly this, now, in "
            "this turn: (1) write_file a Python script that builds every file from the data you already have; "
            f"(2) run it with bash; (3) rebuild {', '.join(paths)} so the archive contains the new files. Defects to "
            f"fix:{defects}\nIf this attempt does not change and improve the files, the harness keeps the best saved "
            "version and ends the work phase.")

  async def start_correction(self, st: dict[str, Any], idle: int) -> str:
    items = self.items_of(st)
    targets = [i for i in items if i["critical"]]
    self.corrections += 1
    self.corr = {"targets": targets, "before": items, "hashes": self.hashes(st), "attempt": 1,
                 "turns_left": CORRECTION_TURNS, "idle": idle, "started": self.calls,
                 "completeness": self.total_completeness(st), "changed_ever": False}
    await self.log(f"correction {self.corrections}: mandatory writing turn; {len(targets)} critical defect(s): "
                   + " | ".join(t["text"] for t in targets)[:400])
    return self.correction_text(1)

  async def after_correction_turn(self, wrote: bool) -> str:
    """Checks what a forced writing turn changed. Returns the message for the model."""
    c = self.corr
    st = await self.deliverable_state()
    if st is None:  # cannot verify: do not hold the model in a loop it cannot leave
      self.corr = None
      await self.log("correction: deliverable state unavailable; correction ended unverified")
      return "REGIUS could not inspect the deliverables; continue the task."
    st, restored = await self.guard_regression(st)
    items = self.items_of(st)
    changed = self.hashes(st) != c["hashes"] and not restored
    v = judge(c["before"], items, c["targets"], changed)
    c["changed_ever"] = c["changed_ever"] or changed
    if v["outcome"] == "not_corrected" and changed:
      grew = self.total_completeness(st) > c["completeness"]
      only_judgement = all(t["key"].endswith(JUDGEMENT_KEYS) for t in v["remaining"])
      if grew or only_judgement:  # the deliverable was brought up to date: that is what the turn is for
        v["outcome"] = "updated"
    await self.log(f"correction {self.corrections} attempt {c['attempt']}: {v['outcome']}; resolved "
                   f"{len(v['resolved'])}, improved {len(v['improved'])}, remaining {len(v['remaining'])}, "
                   f"new {len(v['new'])}")
    if v["outcome"] in ("corrected", "partial", "updated"):
      self.corr = None
      self.fresh.update(hash=self.hashes(st), changed_at=self.calls)
      await self.save_checkpoint(st, f"correction {self.corrections} {v['outcome']}")
      open_ = v["remaining"] + v["new"]
      self.open_flags = [i["text"] for i in open_]
      msg = (f"REGIUS correction verified on disk ({v['outcome']}): {len(v['resolved'])} defect(s) resolved, "
             f"{len(v['improved'])} improved.")
      if open_:
        msg += " Still open, fix them as you continue:\n- " + "\n- ".join(i["text"] for i in open_[:10])
      return (restored + "\n" if restored else "") + msg
    reason = {"unchanged": "no deliverable changed (same content hash" + ("; you did not call a tool" if not wrote
                           else "; a write elsewhere or a touch does not count") + ")",
              "not_corrected": "the files changed but none of the listed defects was fixed or improved"}[v["outcome"]]
    stale = [i["text"] for i in items if "|stale:" in i["key"]]
    if stale:
      reason += "; the archive is out of date: " + "; ".join(stale[:3])
    c["turns_left"] -= 1
    if c["turns_left"] > 0:
      return (restored + "\n" if restored else "") + (f"REGIUS correction not verified: {reason}. This is still a "
                                                      "mandatory writing turn.")
    if c["attempt"] < CORRECTION_ATTEMPTS:
      c["attempt"] += 1
      c["turns_left"] = CORRECTION_TURNS
      return (restored + "\n" if restored else "") + f"REGIUS correction not verified: {reason}.\n" + self.correction_text(2)
    # bounded: give up on this correction and keep the best saved version. Work stops only when corrections
    # repeatedly changed nothing at all; otherwise the run continues and the next check comes later (back-off).
    self.corr = None
    self.unresolved = [t["text"] for t in v["remaining"] + v["new"]] or [t["text"] for t in c["targets"]]
    if not c["changed_ever"]:
      self.unresponsive += 1
    self.failed_corrections += 1
    self.next_check = self.calls + STALE_CALLS * 2 ** (self.failed_corrections - 1)
    if self.unresponsive >= UNRESPONSIVE_LIMIT and self.late():
      self.stop_work = True
      await self.log(f"correction {self.corrections} failed after {CORRECTION_ATTEMPTS} attempts; {self.unresponsive} "
                     "corrections changed nothing; work phase ends")
      return (restored + "\n" if restored else "") + (f"REGIUS correction failed again ({reason}). The harness keeps "
              "the best saved version and ends the work phase.")
    await self.log(f"correction {self.corrections} failed after {CORRECTION_ATTEMPTS} attempts; work continues "
                   f"(unresponsive corrections: {self.unresponsive}; next check from call {self.next_check})")
    return (restored + "\n" if restored else "") + (f"REGIUS correction failed ({reason}). Continue the task, but "
            "keep the deliverables on disk current: the next check will insist again.")

  async def finish(self, message: str | None) -> str:
    """Final verification on disk: restores the best checkpoint after a regression and states open defects,
    so the final message cannot claim completion that the files do not show."""
    message = message or ""
    st = await self.deliverable_state()
    if st is None:
      return message
    st, restored = await self.guard_regression(st)
    critical = [i["text"] for i in self.items_of(st) if i["critical"]]
    cov = coverage(st)
    await self.log(f"verification coverage: {cov['deliverables']} deliverable(s): {cov['inspected']} inspected in "
                   f"content, {cov['existence_only']} existence only (format not supported), {cov['missing']} missing"
                   + ("; tool world: app actions recorded but not verifiable: "
                      + ", ".join(sorted(self.world_apps)) if self.world_apps else ""))
    notes = []
    if restored:
      notes.append(f"the last write made the deliverables much less complete, so checkpoint {self.best['label']} "
                   "was restored")
    if self.stop_work:
      notes.append(f"{self.unresponsive} mandatory corrections left the deliverables unchanged, so work was stopped")
    elif self.unresolved:
      notes.append("a mandatory correction failed")
    if critical and "REGIUS release review (harness" not in message:
      notes.append("critical deliverable defects still open: " + "; ".join(critical)[:2500])
    if self.world_snapshot:
      found = [n for n in self.world_targets() if self.target_found(n)]
      lost = [n for n in self.world_targets() if not self.target_found(n)]
      notes.append(
        f"tool world: {len(self.dir_files)} document(s) created or changed in the workspace (inspected)"
        + (f"; named targets found: {', '.join(found)}" if found else "")
        + (f"; named targets NOT found: {', '.join(lost)}" if lost else "")
        + ("; app actions recorded (content not verified by REGIUS): "
           + ", ".join(f"{k} ({v} file(s))" for k, v in sorted(self.world_apps.items())) if self.world_apps
           else "; no app action recorded"))
    if notes:
      message += "\n\nREGIUS final verification (harness, deterministic, checked on disk): " + "; ".join(notes) + "."
    self.session.final_message = message
    return message

  async def prepare(self) -> str:
    """Before any model call: create the folders of the named deliverables and check they are writable.

    Writes no deliverable content: a placeholder written by the harness would hold no engineering result.
    Returns a short note for the model, or "" when the task names no deliverable path.
    """
    paths = self.deliverables()
    dirs = self.output_dirs()
    if not paths and not dirs and self.tool_world():
      return await self.prepare_world()
    if not paths and not dirs:
      return ""
    folders = sorted({os.path.dirname(p) for p in paths} | set(dirs))
    test = " ".join(shlex.quote(f) for f in folders)
    cmd = (f"for d in {test}; do mkdir -p \"$d\" 2>/dev/null && touch \"$d/.regius_write_test\" 2>/dev/null "
           f"&& rm -f \"$d/.regius_write_test\" || echo \"$d\"; done")
    try:
      r = await self.session.exec(cmd, 30)
      bad = [line for line in r.get("output", "").splitlines() if line.strip()]
    except taskbridge.TaskError as exc:
      await self.log(f"prepare: could not check deliverable folders: {exc}")
      return ""
    await self.log(f"prepare: {len(paths)} deliverable path(s), {len(dirs)} output folder(s); "
                   f"{len(folders) - len(bad)} folder(s) ready, "
                   f"{len(bad)} not writable")
    mined = await self.mine(paths or [d + "/x" for d in dirs])
    named = (["these deliverables: " + ", ".join(paths)] if paths else []) + (
      ["these output folders: " + ", ".join(d + "/" for d in dirs)] if dirs else [])
    note = ("REGIUS pre-check: the task names " + "; and ".join(named)
            + f". Their folders exist and are writable. Create each deliverable early (within your first "
            f"{SKELETON_AFTER_CALLS} steps), at its exact path or in the named folder, then improve it in place.")
    if bad:
      note += " NOT writable: " + ", ".join(bad) + "."
    return note + mined

  async def prepare_world(self) -> str:
    """Tool world: record the world's state before any model call, so its results can be found and checked."""
    mined = await self.mine([])
    roots = WORLD_ROOTS + ([self.session.workdir] if self.session.workdir else [])
    try:
      if not self.mined:  # mining failed, so the inspector may not be in the container yet
        await self.session.write_file(f"{TOOL_DIR}/inspect_tool.py", INSPECT_SRC.read_text())
      r = await self.session.exec(f"python3 {TOOL_DIR}/inspect_tool.py world-snapshot --out {TOOL_DIR}/world.json "
                                  f"--roots {shlex.quote(','.join(roots))}", 300)
      snap = json.loads((r.get("output") or "").strip().splitlines()[-1])
      self.world_snapshot = True
    except (taskbridge.TaskError, OSError, ValueError, IndexError) as exc:
      await self.log(f"prepare: tool world, snapshot failed ({str(exc)[:200]}); results cannot be verified")
      return mined
    targets = self.world_targets()
    await self.log(f"prepare: tool world; snapshot of {snap.get('files')} files in {snap.get('roots')}; "
                   f"{len(targets)} named target(s)")
    note = ("REGIUS pre-check: this task's results are what you save or do through its tools; they are read from "
            "the shared workspace and the apps' storage.")
    if targets:
      note += " Save these under exactly these names: " + ", ".join(targets) + "."
    return note + " Save a first version early, then improve it in place." + mined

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
        "toolConfig": {"functionCallingConfig": {"mode": "NONE" if wrap_up else "AUTO"}},  # tools unchanged: cache
        "generationConfig": {"maxOutputTokens": MAX_OUTPUT_TOKENS},
    }
    if self.corr is not None and not wrap_up:  # mandatory writing turn: a tool call is required
      payload["toolConfig"] = {"functionCallingConfig": {"mode": "ANY", "allowedFunctionNames": CORRECTION_TOOLS}}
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
    missing = await self.missing()
    paths = self.deliverables()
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

  def share_used(self) -> float:
    """The larger of budget share and time share used (0 when neither is known)."""
    shares = [self.budget_fraction() or 0.0]
    left = self.session.time_left()
    if left is not None:
      elapsed = time.monotonic() - self.started
      shares.append(elapsed / max(1.0, elapsed + left))
    return max(shares)

  def late(self) -> bool:
    """Late enough that a legitimately slow run would have built its deliverable: the stop rule applies."""
    return self.share_used() >= PROTECT_AT or self.calls >= STOP_AFTER_CALLS

  def note_work(self, st: dict[str, Any]) -> None:
    latest = float((st.get("workspace") or {}).get("latest_mtime") or 0.0)
    if latest > self.work_seen:
      if self.work_seen:
        self.work_changed_at = self.calls
      self.work_seen = latest

  async def maybe_stop(self) -> None:
    """Honest, bounded exit for a run that never produces its deliverable: only after corrections changed
    nothing, and only once it is late (budget, time or call count), so a slow but real build is not cut."""
    if self.stop_work or self.unresponsive < UNRESPONSIVE_LIMIT or not self.late():
      return
    st = await self.deliverable_state()
    if st is None or not any(i["critical"] for i in self.items_of(st)):
      return
    self.stop_work = True
    await self.log(f"stop: {self.unresponsive} corrections changed nothing and the run is late "
                   f"({100 * self.share_used():.0f}% of budget/time, {self.calls} calls); work phase ends")

  async def freshness(self) -> str:
    """In-run check by content hash: checkpoints meaningful updates, restores regressions, and starts a
    mandatory correction when the deliverables are stale and have critical defects. Returns a message or ""."""
    st = await self.deliverable_state()
    if st is None:
      return ""
    st, restored = await self.guard_regression(st)
    hashes = self.hashes(st)
    if hashes != self.fresh["hash"]:
      first = not self.fresh["hash"]
      self.fresh["hash"], self.fresh["changed_at"] = hashes, self.calls
      if not restored and any(hashes.values()):
        await self.save_checkpoint(st, "first state" if first else "update")
      return restored
    self.note_work(st)
    idle = self.calls - self.fresh["changed_at"]
    if idle < STALE_CALLS or self.calls - self.fresh["nagged_at"] < STALE_CALLS or self.calls < self.next_check:
      return restored
    self.fresh["nagged_at"] = self.calls
    items = self.items_of(st)
    await self.log(f"freshness: deliverables not rewritten for {idle} calls; {len(items)} review flag(s)")
    working = self.calls - self.work_changed_at < STALE_CALLS and self.work_changed_at > 0
    if working and self.share_used() < LATE_SHARE:
      await self.log(f"freshness: correction deferred, working files changed {self.calls - self.work_changed_at} "
                     "calls ago")
      return restored
    if any(i["critical"] for i in items) and self.corrections < MAX_CORRECTIONS:
      return await self.start_correction(st, idle)
    text = (f"REGIUS freshness check: the deliverables have not been rewritten for {idle} model calls. The file "
            "on disk is what gets graded if the run ends now. Rebuild every deliverable from your current "
            "results (partial is fine), then continue.")
    if items:
      text += " Current state of the file on disk:\n- " + "\n- ".join(i["text"] for i in items[:6])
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
    result = await self.work()
    return await self.finish(result)

  async def work(self) -> str:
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
                   f"output folders={len(self.output_dirs())} "
                   f"budget: {self.budget.summary()}")
    first = [{"text": self.session.instruction}] + ([{"text": note}] if note else [])
    # what the evaluator receives if the run is cancelled before the model writes a summary
    self.session.final_message = ("REGIUS status (written by the harness, not an engineering conclusion): the run "
                                  "was stopped before the model wrote its final summary. Named deliverables: "
                                  + (", ".join(paths + [d + "/" for d in self.output_dirs()]) or "none") + ".")
    self.contents = [{"role": "user", "parts": first}]
    nudges, skeleton_ok, reminders, protected = 0, not paths and not self.output_dirs() and not self.world_snapshot, 0, False
    while True:
      left = self.session.time_left()
      out_of_time = left is not None and left < WRAP_UP_SEC
      used = self.budget_fraction()
      out_of_budget = used is not None and used >= WRAP_BUDGET_AT
      wrap_up = out_of_time or out_of_budget or self.stop_work
      ask = WRAP_UP if out_of_time else (WRAP_UP_CORRECTION if self.stop_work and not out_of_budget else WRAP_UP_BUDGET)
      if wrap_up and self.contents[-1]["parts"][-1].get("text") not in (WRAP_UP, WRAP_UP_BUDGET, WRAP_UP_CORRECTION):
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
      if self.corr is not None and not wrap_up and not calls:  # a refusal is not a summary during a correction
        if parts:
          self.contents.append(content)
        msg = await self.after_correction_turn(wrote=False)
        self.contents.append({"role": "user", "parts": [{"text": msg}]})
        continue
      if text.strip() and not calls:  # text beside tool calls is working chatter, not a summary
        self.session.final_message = text
        self.summary_written = True
      if parts:
        self.contents.append(content)  # returned unchanged: keeps thought signatures
      if wrap_up:
        await self.log(f"wrap-up ({'time' if out_of_time else 'budget' if out_of_budget else 'failed correction'}): "
                       f"{self.calls} model calls, "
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
      if self.corr is not None:  # verify the forced writing turn before anything else
        responses.append({"text": await self.after_correction_turn(wrote=True)})
        self.contents.append({"role": "user", "parts": responses})
        continue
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
      elif (not skeleton_ok and due and self.corr is None and self.corrections < MAX_CORRECTIONS
            and self.calls >= self.next_check):
        # the reminders were ignored: creating the files becomes a mandatory writing turn
        missing = await self.missing()
        skeleton_ok = not missing
        st = await self.deliverable_state() if missing else None
        if st is not None:
          await self.log(f"skeleton: {len(missing)} deliverable(s) still missing after {reminders} reminders")
          responses.append({"text": await self.start_correction(st, self.calls)})
      used = self.budget_fraction()
      protected_now = False
      if not protected and used is not None and used >= PROTECT_AT:
        protected = True
        await self.log(f"PROTECT mode: {100 * used:.0f}% of the budget used")
        responses.append({"text": PROTECT.format(pct=100 * used)})
        self.fresh["nagged_at"] = -STALE_CALLS  # the next freshness check may insist at once
        protected_now = True
      if self.corr is None and self.calls % FRESH_EVERY == 0:
        await self.maybe_stop()
      if skeleton_ok and (self.calls % FRESH_EVERY == 0 or protected_now):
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
