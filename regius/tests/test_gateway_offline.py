"""Offline tests of the local Gemini gateway against the mock Gemini server (no network, zero cost).

Covers forwarding, SSE usage capture, the hard budget cap, refusal before any upstream call, the model
allowlist, unbilled upstream errors, client disconnects, crash-safe ledger persistence and the chat
translation used by the kit's connectivity probe.
"""

import json
import socket
import sys
import threading
import time
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "entry"))
sys.path.insert(0, str(ROOT / "tools"))
import gemini_gateway as gw  # noqa: E402
import mock_gemini as mock  # noqa: E402

MODEL = "gemini-4-hydrogen"


def serve(handler):
  srv = ThreadingHTTPServer(("127.0.0.1", 0), handler)
  threading.Thread(target=srv.serve_forever, daemon=True).start()
  return srv


@pytest.fixture()
def stack(tmp_path, monkeypatch):
  mock.STATE.update(mode="complete", fail_after=3, served=0, prev_prompt=0)
  up = serve(mock.Mock)
  monkeypatch.setattr(gw, "UPSTREAM", f"http://127.0.0.1:{up.server_port}")
  monkeypatch.setattr(gw, "ALLOWED_MODELS", {MODEL})
  ledger = gw.Ledger(1.0, str(tmp_path / "ledger.json"), {})
  monkeypatch.setattr(gw, "LEDGER", ledger)
  gate = serve(gw.Gateway)
  yield f"http://127.0.0.1:{gate.server_port}", ledger, tmp_path / "ledger.json"
  gate.shutdown()
  up.shutdown()


def settled(ledger, calls=1):
  """The gateway settles after the answer has gone out: wait for that."""
  for _ in range(100):
    with ledger.lock:  # the gateway updates memory and file under this lock
      if len(ledger.data["calls"]) >= calls and not ledger.data["pending"]:
        return True
    time.sleep(0.02)
  return False


def post(url, body, stream=False):
  path = f"/v1beta/models/{MODEL}:" + ("streamGenerateContent?alt=sse" if stream else "generateContent")
  req = urllib.request.Request(url + path, json.dumps(body).encode(), {"Content-Type": "application/json"})
  try:
    with urllib.request.urlopen(req, timeout=10) as r:
      return r.status, r.read()
  except urllib.error.HTTPError as exc:
    return exc.code, exc.read()


REQ = {"contents": [{"role": "user", "parts": [{"text": "Write /out/a.csv"}]}],
       "generationConfig": {"maxOutputTokens": 1000}}


def test_forward_charges_reported_usage(stack):
  url, ledger, path = stack
  status, body = post(url, REQ)
  assert status == 200 and "functionCall" in body.decode()
  assert settled(ledger)
  assert ledger.spent > 0 and ledger.reserved == pytest.approx(0)
  saved = json.loads(path.read_text())
  assert saved["pending"] == {} and saved["calls"][-1]["prompt"] > 0


def test_stream_usage_is_captured(stack):
  url, ledger, _ = stack
  status, body = post(url, REQ, stream=True)
  assert status == 200 and body.startswith(b"data: ")
  assert settled(ledger)
  assert ledger.data["calls"][-1]["output"] == 60 and ledger.spent > 0


def test_budget_refusal_happens_before_any_upstream_call(stack):
  url, ledger, _ = stack
  ledger.limit = 0.001  # 1000 output tokens alone cost $0.0075
  served = mock.STATE["served"]
  status, body = post(url, REQ)
  assert status == 402 and b"local budget" in body
  assert mock.STATE["served"] == served  # nothing reached the model
  assert ledger.spent == 0


def test_model_allowlist(stack):
  url, _, _ = stack
  req = urllib.request.Request(url + "/v1beta/models/gemini-3.1-pro-preview:generateContent", b"{}",
                               {"Content-Type": "application/json"})
  with pytest.raises(urllib.error.HTTPError) as err:
    urllib.request.urlopen(req, timeout=10)
  assert err.value.code == 403


def test_upstream_error_is_not_billed(stack):
  url, ledger, _ = stack
  mock.STATE.update(mode="fail", fail_after=0)
  status, _ = post(url, REQ)
  assert status == 503 and settled(ledger) and ledger.spent == 0 and ledger.reserved == pytest.approx(0)


def test_client_disconnect_still_settles(stack):
  url, ledger, _ = stack
  host, port = url.rsplit(":", 1)
  body = json.dumps(REQ).encode()
  s = socket.create_connection(("127.0.0.1", int(port)))
  s.sendall((f"POST /v1beta/models/{MODEL}:generateContent HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\n"
             f"Content-Length: {len(body)}\r\n\r\n").encode() + body)
  s.close()  # gone before the answer
  for _ in range(50):
    if ledger.data["calls"]:
      break
    time.sleep(0.05)
  assert ledger.data["calls"] and ledger.reserved == pytest.approx(0) and not ledger.data["pending"]


def test_in_flight_call_survives_gateway_crash(tmp_path):
  path = str(tmp_path / "ledger.json")
  led = gw.Ledger(5.0, path, {})
  r, _ = led.reserve(MODEL, json.dumps(REQ).encode())  # reserved, then the process dies
  again = gw.Ledger(5.0, path, {})
  assert again.spent == pytest.approx(r.worst)
  assert again.data["pending"] == {} and "in flight" in again.data["calls"][-1]["note"]


def test_unreadable_ledger_refuses_to_start(tmp_path):
  path = tmp_path / "ledger.json"
  path.write_text("{not json")
  with pytest.raises(SystemExit):
    gw.Ledger(5.0, str(path), {})


def test_chat_translation_for_kit_probe(stack):
  url, ledger, _ = stack
  body = {"model": MODEL, "messages": [{"role": "user", "content": "Reply with the word OK."}],
          "max_completion_tokens": 512}
  req = urllib.request.Request(url + "/v1/chat/completions", json.dumps(body).encode(),
                               {"Content-Type": "application/json"})
  with urllib.request.urlopen(req, timeout=10) as r:
    out = json.loads(r.read())
  assert out["object"] == "chat.completion" and out["usage"]["prompt_tokens"] > 0
  assert settled(ledger)
  assert ledger.spent > 0


def test_mock_rejects_missing_thought_signature():
  req = {"contents": [{"role": "user", "parts": [{"text": "x"}]},
                      {"role": "model", "parts": [{"functionCall": {"name": "bash", "args": {}}}]},
                      {"role": "user", "parts": [{"functionResponse": {"name": "bash", "response": {}}}]}]}
  _, error = mock.respond_parts(req)
  assert error and "thought_signature" in error


def test_overshoot_beyond_reservation_is_recorded(tmp_path):
  led = gw.Ledger(5.0, str(tmp_path / "l.json"), {})
  r, _ = led.reserve(MODEL, json.dumps(REQ).encode())
  led.settle(MODEL, r, {"promptTokenCount": 500000, "candidatesTokenCount": 5000})
  assert led.data["over_reservation_usd"] > 0 and led.data["calls"][-1]["over_reservation_usd"] > 0


def test_many_calls_never_exceed_the_cap(stack):
  url, ledger, path = stack
  ledger.limit = 0.02
  codes = [post(url, REQ)[0] for _ in range(40)]
  assert settled(ledger, codes.count(200))
  assert 402 in codes and codes[-1] == 402  # stops for good once the cap is reached
  saved = json.loads(path.read_text())
  assert saved["spent_usd"] <= 0.02 + saved.get("over_reservation_usd", 0.0)
  assert ledger.spent <= 0.02
