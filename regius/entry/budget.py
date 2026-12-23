"""REGIUS cost guard: conservative USD accounting for Gemini API calls.

Prices are USD per 1M tokens (input, output including thinking, cached input). They come from the
Gemini API pricing page (aistudio.google.com/docs/pricing, read 2026-12-23) and must be rechecked
before relying on them. A model with no known price can only run under a budget if its price is given
in REGIUS_PRICE_PER_MTOK ("input,output,cached").

The guard is conservative on purpose:
* uncached input is charged at 1.25x the input rate (the cache-write rate the pricing page announces
  for Gemini 4 models from 2027-01-12), whether or not it applies to a given call;
* the next call is reserved at its worst case (whole prompt uncached, the full output allowance) and
  is not made unless that worst case still fits inside the budget.
"""

from __future__ import annotations

import os
from typing import Any

PRICES: dict[str, tuple[float, float, float]] = {
    "gemini-4-hydrogen": (1.50, 7.50, 0.075),
}
CACHE_WRITE_FACTOR = 1.25
CHARS_PER_TOKEN = 3.0  # deliberately low (more tokens per character than typical English)


class BudgetError(ValueError):
  pass


def price_for(model: str, override: str | None = None) -> tuple[float, float, float] | None:
  if override:
    try:
      inp, out, cached = (float(x) for x in override.split(","))
    except ValueError as exc:
      raise BudgetError(f"REGIUS_PRICE_PER_MTOK must be 'input,output,cached', got {override!r}") from exc
    return inp, out, cached
  return PRICES.get(model.split("/")[-1])


def estimate_tokens(chars: int) -> int:
  return int(chars / CHARS_PER_TOKEN) + 1


class Budget:
  """Tracks spend against an optional limit. With limit None it only accounts."""

  def __init__(self, model: str, limit_usd: float | None = None,
               prices: tuple[float, float, float] | None = None, spent_usd: float = 0.0):
    if limit_usd is not None and limit_usd <= 0:
      raise BudgetError("the budget must be a positive number of USD")
    if limit_usd is not None and prices is None:
      raise BudgetError(f"no known price for {model}; set REGIUS_PRICE_PER_MTOK to run it under a budget")
    self.model, self.limit, self.prices, self.spent = model, limit_usd, prices, spent_usd

  @classmethod
  def from_env(cls, model: str, env: dict[str, str] | None = None) -> "Budget":
    env = os.environ if env is None else env
    raw = (env.get("REGIUS_BUDGET_USD") or "").strip()
    limit = float(raw) if raw else None
    return cls(model, limit, price_for(model, env.get("REGIUS_PRICE_PER_MTOK")))

  # ---- accounting ----
  def cost(self, prompt_tokens: int, cached_tokens: int, output_tokens: int) -> float:
    if self.prices is None:
      return 0.0
    inp, out, cached = self.prices
    uncached = max(0, prompt_tokens - cached_tokens)
    return (uncached * inp * CACHE_WRITE_FACTOR + cached_tokens * cached + output_tokens * out) / 1e6

  def charge(self, usage: dict[str, Any]) -> float:
    """Adds the cost of one response's `usageMetadata` and returns it."""
    c = self.cost(int(usage.get("promptTokenCount", 0) or 0),
                  int(usage.get("cachedContentTokenCount", 0) or 0),
                  int(usage.get("candidatesTokenCount", 0) or 0) + int(usage.get("thoughtsTokenCount", 0) or 0))
    self.spent += c
    return c

  # ---- limits ----
  def worst_case(self, prompt_tokens: int, max_output_tokens: int) -> float:
    return self.cost(prompt_tokens, 0, max_output_tokens)

  @property
  def remaining(self) -> float | None:
    return None if self.limit is None else self.limit - self.spent

  def fraction_used(self) -> float:
    return 0.0 if not self.limit else self.spent / self.limit

  def affordable_output(self, prompt_tokens: int, wanted: int) -> int:
    """The largest output allowance (<= wanted) whose worst case still fits the budget; 0 if none."""
    if self.limit is None:
      return wanted
    left = self.limit - self.spent - self.worst_case(prompt_tokens, 0)
    if left <= 0:
      return 0
    per_token = self.prices[1] / 1e6
    return max(0, min(wanted, int(left / per_token)))

  def summary(self) -> str:
    cap = "no limit" if self.limit is None else f"limit ${self.limit:.2f}"
    return f"spent ${self.spent:.4f} ({cap})"
