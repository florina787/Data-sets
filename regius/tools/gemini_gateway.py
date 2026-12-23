"""Local development gateway: serves Google-sponsored Gemini model names to a harness in Docker.

LOCAL DEVELOPMENT ONLY. This is not part of the competition entry. It stands in for the evaluator's model
gateway (or `kit/model_proxy`) on a machine where the Gemini key is injected by an outbound HTTPS proxy:

* `/v1beta/...` and `/v1/...` native Gemini API requests are forwarded unchanged to
  generativelanguage.googleapis.com (streamed). Incoming credentials are dropped; the outbound proxy
  adds the real key, so no key ever passes through this process or the harness.
* `POST .../chat/completions` gets a minimal text-only translation to `generateContent`. It exists
  so the kit's connectivity probe ("Reply with the word OK") works. It does not support tools.

Run: python3 tools/gemini_gateway.py --port 4000, then set MODEL_PROXY_URL=http://localhost:4000 and
MODEL_PROXY_KEY=<any non-empty string> for `kit check` / `eval/run.py`.
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

UPSTREAM = "https://generativelanguage.googleapis.com"
DROP = {"host", "authorization", "x-goog-api-key", "content-length", "connection", "accept-encoding"}
ALLOWED_MODELS: set[str] = set()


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
    headers = {k: v for k, v in self.headers.items() if k.lower() not in DROP}
    req = urllib.request.Request(UPSTREAM + path, body or None, headers, method=self.command)
    try:
      resp = urllib.request.urlopen(req, timeout=1800)
    except urllib.error.HTTPError as exc:
      return self._send(exc.code, exc.read(), exc.headers.get("Content-Type", "application/json"))
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
      return self._send(502, json.dumps({"error": {"code": 502, "message": str(exc)}}).encode())
    with resp:
      self.send_response(resp.status)
      self.send_header("Content-Type", resp.headers.get("Content-Type", "application/json"))
      self.send_header("Transfer-Encoding", "chunked")
      self.end_headers()
      while True:
        chunk = resp.read1(65536)
        if not chunk:
          break
        self.wfile.write(b"%x\r\n%s\r\n" % (len(chunk), chunk))
        self.wfile.flush()
      self.wfile.write(b"0\r\n\r\n")

  def _chat(self, body: bytes) -> None:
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
    try:
      with urllib.request.urlopen(up, timeout=600) as resp:
        data = json.loads(resp.read())
    except urllib.error.HTTPError as exc:
      return self._send(exc.code, exc.read())
    parts = (data.get("candidates") or [{}])[0].get("content", {}).get("parts", [])
    answer = "".join(p.get("text", "") for p in parts if not p.get("thought"))
    usage = data.get("usageMetadata", {})
    out = {"id": "gw", "object": "chat.completion", "model": model,
           "choices": [{"index": 0, "finish_reason": "stop", "message": {"role": "assistant", "content": answer}}],
           "usage": {"prompt_tokens": usage.get("promptTokenCount", 0),
                     "completion_tokens": usage.get("candidatesTokenCount", 0),
                     "total_tokens": usage.get("totalTokenCount", 0)}}
    self._send(200, json.dumps(out).encode())


def main() -> None:
  ap = argparse.ArgumentParser(description="Local Gemini gateway for REGIUS development runs")
  ap.add_argument("--host", default="0.0.0.0")
  ap.add_argument("--port", type=int, default=4000)
  ap.add_argument("--allow", action="append", default=[], help="model name the gateway serves (repeatable)")
  args = ap.parse_args()
  ALLOWED_MODELS.update(args.allow)
  ThreadingHTTPServer((args.host, args.port), Gateway).serve_forever()


if __name__ == "__main__":
  main()
