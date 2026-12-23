"""Per-task cost scenarios for REGIUS on Gemini 4 Hydrogen (estimates, not measurements).

Prompt size grows by `growth` tokens per call from the first prompt `p0`. The harness's result
collapsing keeps old tool results at ~600 characters, so growth per call stays small. `cached` is the
share of the prompt served from Gemini's implicit cache. Output counts visible and thinking tokens.
Anchors (smoke run 1, measured): 20 calls, 322,394 input tokens (79% cached), 8,443 output, 667 s.
Usage: python3 tools/cost_model.py
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "entry"))
from budget import PRICES  # noqa: E402

IN, OUT, CACHED = PRICES["gemini-4-hydrogen"]


def task_cost(calls, p0, growth, cached, out, write_factor=1.25, unknown_calls=0, max_out=32000):
  """USD for one task; unknown_calls are charged at the harness's worst case (no usage returned)."""
  total_in = sum(p0 + growth * n for n in range(calls))
  usd = (total_in * (1 - cached) * IN * write_factor + total_in * cached * CACHED + calls * out * OUT) / 1e6
  last = p0 + growth * calls
  usd += unknown_calls * (last * IN * write_factor + max_out * OUT) / 1e6
  return usd, total_in


SCENARIOS = {
  # name: calls, first prompt, growth/call, cached share, output tokens/call, unknown-outcome calls
  "smoke-run check (20 calls)": (20, 9_600, 680, 0.79, 422, 0),
  "realistic (150 calls)": (150, 10_000, 500, 0.79, 1_500, 0),
  "heavy (300 calls)": (300, 10_000, 600, 0.70, 3_000, 2),
  "6-hour ceiling, unguarded (650 calls)": (650, 10_000, 700, 0.50, 4_000, 5),
}

if __name__ == "__main__":
  print(f"{'scenario':42s} {'input Mtok':>10s} {'USD @1.25 writes':>17s} {'USD @1.0':>9s}")
  for name, (n, p0, g, c, o, u) in SCENARIOS.items():
    hi, tin = task_cost(n, p0, g, c, o, 1.25, u)
    lo, _ = task_cost(n, p0, g, c, o, 1.0, u)
    print(f"{name:42s} {tin / 1e6:10.2f} {hi:17.2f} {lo:9.2f}")
