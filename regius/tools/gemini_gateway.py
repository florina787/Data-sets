"""Local development gateway: serves Google-sponsored Gemini model names to a harness in Docker.

LOCAL DEVELOPMENT ONLY. This is not part of the competition entry. It stands in for the evaluator's model
gateway (or `kit/model_proxy`) on a machine where the Gemini key is injected by an outbound HTTPS proxy:

* `/v1beta/...` and `/v1/...` native Gemini API requests are forwarded unchanged to
  generativelanguage.googleapis.com (streamed). Incoming credentials are dropped; the outbound proxy
  adds the real key, so no key ever passes through this process or the harness.
* `POST .../chat/completions` gets a minimal text-only translation to `generateContent`. It exists
  so the kit's connectivity probe ("Reply with the word OK") works. It does not support tools.

Budget (hard cap): with --budget-usd N --ledger FILE the gateway keeps a persistent spend ledger (token counts
and costs only, no content). Before forwarding a generation request it reserves the request's worst case
(prompt fully uncached at 1.25x, the request's full output allowance) and refuses with HTTP 402 when
spent + reservation would exceed N. After each response it charges the reported usage. List and
countTokens calls are not charged. A model without a known price is refused while a budget is set.

Run: python3 tools/gemini_gateway.py --port 4000, then set MODEL_PROXY_URL=http://localhost:4000 and
MODEL_PROXY_KEY=<any non-empty string> for `kit check` / `eval/run.py`.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import threading
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

UPSTREAM = "https://generativelanguage.googleapis.com"
DROP = {"host", "authorization", "x-goog-api-key", "content-length", "connection", "accept-encoding"}
ALLOWED_MODELS: set[str] = set()
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "entry"))
from budget import CACHE_WRITE_FACTOR, estimate_tokens, price_for  # noqa: E402

DEFAULT_OUTPUT_ALLOWANCE = 65_536  # reserved when a request sets no maxOutputTokens


# Reservation estimate: 2 characters per token, deliberately pessimistic (English text and JSON run about
# 3-4; digits and dense tables lower). The settled cost always uses the API's own token counts.
RESERVE_CHARS_PER_TOKEN = 2.0

class Ledger:
  """Persistent spend ledger with a hard limit. Thread-safe; records token counts and costs only."""

  def __init__(self, limit_usd: float | None, path: str | None, prices: dict[str, tuple[float, float, float]]):
    self.limit, self.path, self.prices = limit_usd, path, prices
    self.lock = threading.Lock()
    self.reserved = 0.0
    self.next_id = 0
    self.data = {"limit_usd": limit_usd, "spent_usd": 0.0, "calls": [], "pending": {}}
    if path and os.path.exists(path):
      try:
        with open(path) as fh:
          old = json.load(fh)
        spent = float(old.get("spent_usd", 0.0))
      except (OSError, ValueError, TypeError, AttributeError) as exc:
        raise SystemExit(f"gateway: the spend ledger {path} is unreadable ({exc}); refusing to start") from None
      self.data["spent_usd"] = spent
      self.data["calls"] = list(old.get("calls", []))
      # calls that were in flight when the gateway stopped: their outcome is unknown, so keep the worst case
      for key, worst in (old.get("pending") or {}).items():
        self.data["spent_usd"] += float(worst)
        self.data["calls"].append({"t": round(time.time()), "model": "?", "cost_usd": round(float(worst), 6),
                                   "note": f"in flight at shutdown ({key}); worst case kept"})
      self._write()

  @property
  def spent(self) -> float:
    return self.data["spent_usd"]

  def remaining(self) -> float | None:
    """Budget not yet spent or reserved; None without a limit. Advertised to the harness for pacing."""
    if self.limit is None:
      return None
    with self.lock:
      return max(0.0, self.limit - self.data["spent_usd"] - self.reserved)

  def price(self, model: str):
    return self.prices.get(model) or price_for(model)

  def reserve(self, model: str, body: bytes) -> tuple[float | None, str]:
    """Returns (reservation, "") if the call may go ahead, or (None, reason) if it must be refused."""
    if self.limit is None:
      return Reservation(0.0, ""), ""
    p = self.price(model)
    if p is None:
      return None, f"no known price for {model}; refusing while a budget is set"
    try:
      req = json.loads(body or b"{}")
    except ValueError:
      req = {}
    gen = req.get("generationConfig") or {}
    out = int(gen.get("maxOutputTokens") or req.get("max_completion_tokens") or req.get("max_tokens")
              or DEFAULT_OUTPUT_ALLOWANCE)
    sig = sum(len(part.get("thoughtSignature", "")) for c in req.get("contents", []) or []
              for part in (c.get("parts") or []) if isinstance(part, dict))
    prompt = int(max(0, len(body) - sig) / RESERVE_CHARS_PER_TOKEN) + 1
    worst = (prompt * p[0] * CACHE_WRITE_FACTOR + out * p[1]) / 1e6
    with self.lock:
      if self.spent + self.reserved + worst > self.limit:
        return None, (f"local budget: spent ${self.spent:.4f} + pending ${self.reserved:.4f} + this call's worst "
                      f"case ${worst:.4f} would exceed the ${self.limit:.2f} limit")
      self.reserved += worst
      self.next_id += 1
      key = f"{os.getpid()}-{self.next_id}"
      self.data["pending"][key] = worst
      self._write()
    return Reservation(worst, key), ""

  def settle(self, model: str, reservation: "Reservation", usage: dict | None) -> None:
    """Charges a finished call. usage None means the outcome is unknown: the worst case is kept."""
    p = self.price(model)
    cost = 0.0
    u = usage or {}
    if p is not None:
      prompt = int(u.get("promptTokenCount", 0) or 0)
      cached = int(u.get("cachedContentTokenCount", 0) or 0)
      out = int(u.get("candidatesTokenCount", 0) or 0) + int(u.get("thoughtsTokenCount", 0) or 0)
      cost = ((prompt - cached) * p[0] * CACHE_WRITE_FACTOR + cached * p[2] + out * p[1]) / 1e6
      if usage is None:  # an answer without usage: keep the worst case to stay safe
        cost = reservation.worst
    over = cost - reservation.worst if reservation.key and cost > reservation.worst else 0.0
    with self.lock:
      self.reserved -= reservation.worst
      self.data["pending"].pop(reservation.key, None)
      self.data["spent_usd"] += cost
      self.data["calls"].append({"t": round(time.time()), "model": model, "cost_usd": round(cost, 6),
                                 "prompt": u.get("promptTokenCount"), "cached": u.get("cachedContentTokenCount"),
                                 "output": u.get("candidatesTokenCount"), "thoughts": u.get("thoughtsTokenCount")})
      if over:  # the estimate was too low: record it, so the overshoot is visible and bounded
        self.data["calls"][-1]["over_reservation_usd"] = round(over, 6)
        self.data["over_reservation_usd"] = round(self.data.get("over_reservation_usd", 0.0) + over, 6)
      self._write()

  def _write(self) -> None:
    """Atomic write (temp file + rename), so a crash never leaves a half-written ledger."""
    if self.path:
      tmp = self.path + ".tmp"
      with open(tmp, "w") as fh:
        json.dump(self.data, fh, indent=1)
        fh.flush()
        os.fsync(fh.fileno())
      os.replace(tmp, self.path)


class Reservation:
  def __init__(self, worst: float, key: str):
    self.worst, self.key = worst, key


LEDGER = Ledger(None, None, {})


def model_of(path: str) -> str:
  return path.split("/models/", 1)[1].split(":", 1)[0].split("?", 1)[0] if "/models/" in path else ""


def charged(path: str) -> bool:
  return ":generateContent" in path or ":streamGenerateContent" in path


class Gateway(BaseHTTPRequestHandler):
  protocol_version = "HTTP/1.1"

  def log_message(self, fmt, *args):  # one line per request, no bodies (they may hold task content)
    sys.stderr.write("gateway: " + (fmt % args) + "\n")

  def _body(self) -> bytes:
    n = int(self.headers.get("Content-Length") or 0)
    return self.rfile.read(n) if n else b""

  def _send(self, status: int, payload: bytes, ctype: str = "application/json") -> None:
    self.send_response(status)
    self.send_header("Content-Type", ctype)
    self.send_header("Content-Length", str(len(payload)))
    self.end_headers()
    self.wfile.write(payload)

  def _model_allowed(self, path: str) -> bool:
    if not ALLOWED_MODELS or "/models/" not in path:
      return True
    model = path.split("/models/", 1)[1].split(":", 1)[0].split("?", 1)[0]
    return model in ALLOWED_MODELS

  def do_GET(self):
    self._forward(b"")

  def do_POST(self):
    body = self._body()
    if self.path.rstrip("/").endswith("/chat/completions"):
      return self._chat(body)
    self._forward(body)

  def _forward(self, body: bytes) -> None:
    path = self.path
    if not (path.startswith("/v1beta/") or path.startswith("/v1/")):
      return self._send(404, b'{"error": "unknown path"}')
    if not self._model_allowed(path):
      return self._send(403, b'{"error": {"code": 403, "message": "model not allowed by this gateway"}}')
    model, reservation = model_of(path), Reservation(0.0, "")
    if charged(path):
      reservation, reason = LEDGER.reserve(model, body)
      if reservation is None:
        self.log_message("refused: %s", reason)
        return self._send(402, json.dumps({"error": {"code": 402, "status": "LOCAL_BUDGET_EXHAUSTED",
                                                     "message": reason}}).encode())
    headers = {k: v for k, v in self.headers.items() if k.lower() not in DROP}
    req = urllib.request.Request(UPSTREAM + path, body or None, headers, method=self.command)
    try:
      resp = urllib.request.urlopen(req, timeout=1800)
    except urllib.error.HTTPError as exc:
      if charged(path):
        LEDGER.settle(model, reservation, {})  # an HTTP error is not billed
      return self._send(exc.code, exc.read(), exc.headers.get("Content-Type", "application/json"))
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
      if charged(path):
        LEDGER.settle(model, reservation, None)  # unknown outcome: keep the worst case
      return self._send(502, json.dumps({"error": {"code": 502, "message": str(exc)}}).encode())
    usage, tail, complete, client_ok = None, b"", False, True
    try:
      with resp:
        self.send_response(resp.status)
        self.send_header("Content-Type", resp.headers.get("Content-Type", "application/json"))
        self.send_header("Transfer-Encoding", "chunked")
        left = LEDGER.remaining() if charged(path) else None
        if left is not None:  # lets the harness pace itself; the remainder of the run's budget, not the account's
          self.send_header("X-Regius-Budget-Remaining-Usd", f"{left:.4f}")
        self.end_headers()
        while True:
          chunk = resp.read1(65536)  # an upstream failure here leaves `complete` False
          if not chunk:
            complete = True
            break
          if charged(path):
            tail = (tail + chunk)[-262144:]
            usage = last_usage(tail) or usage
          if client_ok:
            try:
              self.wfile.write(b"%x\r\n%s\r\n" % (len(chunk), chunk))
              self.wfile.flush()
            except OSError:  # the client went away: keep reading so the real usage is known
              client_ok = False
        if client_ok:
          self.wfile.write(b"0\r\n\r\n")
    except OSError as exc:
      self.log_message("upstream stream failed: %s", exc)
    finally:
      if charged(path):
        # a stream that did not finish may be billed in full: keep the worst case
        LEDGER.settle(model, reservation, usage if complete else None)

  def _chat(self, body: bytes) -> None:
    model = ""
    try:
      model = json.loads(body or b"{}").get("model", "")
    except (ValueError, AttributeError):
      pass
    reservation, reason = LEDGER.reserve(model, body)
    if reservation is None:
      return self._send(402, json.dumps({"error": {"code": 402, "message": reason}}).encode())
    try:
      self._chat_inner(body)
    finally:
      LEDGER.settle(model, reservation, self._chat_usage)

  _chat_usage = None

  def _chat_inner(self, body: bytes) -> None:
    self._chat_usage = {}  # nothing sent upstream yet: nothing billed
    try:
      req = json.loads(body or b"{}")
      model = req["model"]
      text = "\n\n".join(str(m.get("content") or "") for m in req.get("messages", []))
    except (ValueError, KeyError, TypeError) as exc:
      return self._send(400, json.dumps({"error": {"message": f"bad request: {exc}"}}).encode())
    native = json.dumps({"contents": [{"role": "user", "parts": [{"text": text}]}]}).encode()
    path = f"/v1beta/models/{model}:generateContent"
    if not self._model_allowed(path):
      return self._send(403, b'{"error": {"message": "model not allowed by this gateway"}}')
    up = urllib.request.Request(UPSTREAM + path, native, {"Content-Type": "application/json"})
    self._chat_usage = None  # sent: unknown cost until the answer arrives
    try:
      with urllib.request.urlopen(up, timeout=600) as resp:
        data = json.loads(resp.read())
    except urllib.error.HTTPError as exc:
      self._chat_usage = {}
      return self._send(exc.code, exc.read())
    self._chat_usage = data.get("usageMetadata") or {}
    parts = (data.get("candidates") or [{}])[0].get("content", {}).get("parts", [])
    answer = "".join(p.get("text", "") for p in parts if not p.get("thought"))
    usage = data.get("usageMetadata", {})
    out = {"id": "gw", "object": "chat.completion", "model": model,
           "choices": [{"index": 0, "finish_reason": "stop", "message": {"role": "assistant", "content": answer}}],
           "usage": {"prompt_tokens": usage.get("promptTokenCount", 0),
                     "completion_tokens": usage.get("candidatesTokenCount", 0),
                     "total_tokens": usage.get("totalTokenCount", 0)}}
    self._send(200, json.dumps(out).encode())


def last_usage(buf: bytes) -> dict | None:
  """The last usageMetadata object in a JSON or SSE response tail (cumulative in Gemini responses)."""
  i = buf.rfind(b'"usageMetadata"')
  if i < 0:
    return None
  start = buf.find(b"{", i)
  depth = 0
  for j in range(start, len(buf)):
    if buf[j:j + 1] == b"{":
      depth += 1
    elif buf[j:j + 1] == b"}":
      depth -= 1
      if depth == 0:
        try:
          return json.loads(buf[start:j + 1])
        except ValueError:
          return None
  return None


def main() -> None:
  ap = argparse.ArgumentParser(description="Local Gemini gateway for REGIUS development runs")
  ap.add_argument("--host", default="0.0.0.0")
  ap.add_argument("--port", type=int, default=4000)
  ap.add_argument("--allow", action="append", default=[], help="model name the gateway serves (repeatable)")
  ap.add_argument("--upstream", default="https://generativelanguage.googleapis.com", help="model API origin (a mock server for offline tests)")
  ap.add_argument("--budget-usd", type=float, default=None, help="hard spend limit in USD (persistent via --ledger)")
  ap.add_argument("--ledger", default=None, help="JSON file that keeps spend across restarts (no content)")
  ap.add_argument("--price", action="append", default=[], metavar="MODEL=IN,OUT,CACHED",
                  help="USD per 1M tokens; overrides the built-in table")
  args = ap.parse_args()
  if args.budget_usd is not None and not args.ledger:
    ap.error("--budget-usd needs --ledger so the limit survives restarts")
  prices = {}
  for item in args.price:
    name, _, vals = item.partition("=")
    prices[name] = tuple(float(x) for x in vals.split(","))
  global LEDGER, UPSTREAM
  UPSTREAM = args.upstream.rstrip("/")
  LEDGER = Ledger(args.budget_usd, args.ledger, prices)
  ALLOWED_MODELS.update(args.allow)
  if args.budget_usd is not None:
    sys.stderr.write(f"gateway: budget ${args.budget_usd:.2f}, already spent ${LEDGER.spent:.4f}\n")
  ThreadingHTTPServer((args.host, args.port), Gateway).serve_forever()


if __name__ == "__main__":
  main()
