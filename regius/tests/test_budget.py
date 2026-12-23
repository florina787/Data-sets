"""Tests for the REGIUS cost guard (entry/budget.py) and the gateway's hard spend cap."""

import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "entry"))
sys.path.insert(0, str(ROOT / "tools"))
import budget  # noqa: E402
import gemini_gateway as gw  # noqa: E402

HYDROGEN = "gemini-4-hydrogen"


def test_cost_matches_published_rates_with_conservative_cache_write():
  b = budget.Budget(HYDROGEN, None, budget.PRICES[HYDROGEN])
  # 1M uncached input at 1.50 x 1.25 + 1M cached at 0.075 + 1M output at 7.50
  assert b.cost(2_000_000, 1_000_000, 1_000_000) == pytest.approx(1.875 + 0.075 + 7.5)


def test_smoke_run_usage_would_have_cost_about_21_cents():
  b = budget.Budget(HYDROGEN, None, budget.PRICES[HYDROGEN])
  # 68,579 uncached x 1.875 + 253,815 cached x 0.075 + 8,443 output x 7.50 (USD per 1M)
  assert b.cost(322_394, 253_815, 8_443) == pytest.approx(0.2109, abs=1e-4)


def test_from_env_and_overrides():
  b = budget.Budget.from_env(HYDROGEN, {"REGIUS_BUDGET_USD": "5"})
  assert b.limit == 5 and b.prices == budget.PRICES[HYDROGEN]
  b = budget.Budget.from_env("other", {"REGIUS_BUDGET_USD": "5", "REGIUS_PRICE_PER_MTOK": "1,2,0.1"})
  assert b.prices == (1.0, 2.0, 0.1)
  assert budget.Budget.from_env("other", {}).limit is None


def test_unknown_price_or_bad_values_refused():
  with pytest.raises(budget.BudgetError):
    budget.Budget.from_env("unknown-model", {"REGIUS_BUDGET_USD": "5"})
  with pytest.raises(budget.BudgetError):
    budget.Budget.from_env(HYDROGEN, {"REGIUS_BUDGET_USD": "-1"})
  with pytest.raises(budget.BudgetError):
    budget.Budget.from_env(HYDROGEN, {"REGIUS_BUDGET_USD": "5", "REGIUS_PRICE_PER_MTOK": "cheap"})


def test_affordable_output_shrinks_and_reaches_zero():
  b = budget.Budget(HYDROGEN, 1.0, budget.PRICES[HYDROGEN])
  assert b.affordable_output(10_000, 32_000) == 32_000
  b.spent = 0.99
  assert 0 < b.affordable_output(1_000, 32_000) < 32_000
  allowed = b.affordable_output(1_000, 32_000)
  assert b.worst_case(1_000, allowed) + b.spent <= 1.0 + 1e-9
  b.spent = 1.0
  assert b.affordable_output(1_000, 32_000) == 0


def test_gateway_ledger_refuses_over_limit_and_persists(tmp_path):
  path = tmp_path / "ledger.json"
  led = gw.Ledger(0.05, str(path), {})
  body = json.dumps({"contents": [{"parts": [{"text": "x" * 3000}]}],
                     "generationConfig": {"maxOutputTokens": 2000}}).encode()
  r, why = led.reserve(HYDROGEN, body)
  assert r is not None and why == ""
  led.settle(HYDROGEN, r, {"promptTokenCount": 1000, "candidatesTokenCount": 500})
  assert led.spent == pytest.approx((1000 * 1.5 * 1.25 + 500 * 7.5) / 1e6)
  big = json.dumps({"generationConfig": {"maxOutputTokens": 32000}}).encode()
  r, why = led.reserve(HYDROGEN, big)  # 32k output alone is $0.24 > the $0.05 limit
  assert r is None and "exceed" in why
  again = gw.Ledger(0.05, str(path), {})
  assert again.spent == pytest.approx(led.spent)
  assert json.loads(path.read_text())["calls"][0]["cost_usd"] > 0


def test_gateway_ledger_keeps_worst_case_when_usage_unknown(tmp_path):
  led = gw.Ledger(1.0, str(tmp_path / "l.json"), {})
  r, _ = led.reserve(HYDROGEN, json.dumps({"generationConfig": {"maxOutputTokens": 1000}}).encode())
  led.settle(HYDROGEN, r, None)
  assert led.spent == pytest.approx(r.worst) and led.reserved == pytest.approx(0)
  r2, _ = led.reserve(HYDROGEN, b"{}")
  led.settle(HYDROGEN, r2, {})  # HTTP error: not billed
  assert led.spent == pytest.approx(r.worst)


def test_gateway_refuses_unpriced_model_under_budget(tmp_path):
  led = gw.Ledger(5.0, str(tmp_path / "l.json"), {})
  r, why = led.reserve("mystery-model", b"{}")
  assert r is None and "no known price" in why


def test_last_usage_from_sse_tail():
  tail = (b'data: {"candidates": [], "usageMetadata": {"promptTokenCount": 5}}\r\n\r\n'
          b'data: {"candidates": [], "usageMetadata": {"promptTokenCount": 9, "candidatesTokenCount": 3}}\r\n\r\n')
  assert gw.last_usage(tail) == {"promptTokenCount": 9, "candidatesTokenCount": 3}
  assert gw.last_usage(b"no usage here") is None
