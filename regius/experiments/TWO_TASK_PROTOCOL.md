# REGIUS — Experiment 1: two-task paid pilot (protocol; NOT RUN, awaiting approval)

## Question
On real tasks, with the exact model REGIUS would submit, does the harness produce complete, gradable
deliverables within a bounded cost? What does one task actually cost, and which failure categories appear
first? This is the cheapest experiment that yields a real score, cost and failure data. It does not compare
models and it is not an ablation.

## Fixed configuration
| Item | Value |
|---|---|
| Model | `google-cloud/gemini-4-hydrogen` (locally: native Gemini API `gemini-4-hydrogen` through `tools/gemini_gateway.py`) |
| Thinking level | `high` (REGIUS default `REGIUS_THINKING_LEVEL`). The gateway default is `xhigh`; recorded as a deviation |
| Harness | the commit under test on `claude/gallant-hawking-v0joj9` (SHA recorded in the run record) |
| Tasks | `mv-conveyance-study` (Electrical), `heat-rejection-life-cycle-cost` (Mechanical); dataset commit `a10b6d1b5653` |
| Trials | 1 per task, run one after the other (4 CPUs here; each task asks for 4 CPUs and 8 GB) |
| Grading | both `grading = "checks"` (task.toml): deterministic graders, **no LLM judge, no judge cost** |
| Caps | harness `REGIUS_BUDGET_USD=7.50` per task; gateway `--budget-usd 15 --ledger <scratchpad>/ledger-pilot.json --allow gemini-4-hydrogen` |
| Command | `uv run python eval/run.py <entry> --env-file local.env --tasks mv-conveyance-study,heat-rejection-life-cycle-cost --no-export --out <scratchpad>/runs/pilot1` |

## Why these two tasks
- **Different disciplines that dominate the hidden set.** Electrical and Mechanical make up 41 of the 56
  hidden tasks (18 + 23).
- **Checks-graded,** so the score is the official deterministic grade, reproducible locally at no judge cost.
  It also covers both hard-gate and objective scoring (C5).
- **The common deliverable shape.** One `output/submission.zip` holding several file types: the most
  frequent dev-set contract, and the one where failures C1, C2 and C6 (no file, wrong path or format,
  schema or placeholder errors) appear.
- **Computation that can be checked by an independent calculation.** Conveyance and ampacity
  calculations with a costed workbook; equipment selection, bin simulation and life-cycle cost. Both report
  numbers the graders recompute (C7), so REGIUS's verification layer is actually exercised.
- **Text-extractable inputs** (PDF, CSV, XLSX, DXF, DOCX: 71 files / 28 MB and 55 files / 79 MB) rather than
  image-only drawings. This keeps the input cost representative instead of inflated by vision. Neither task
  uses MCP; MCP is covered by the official kit check (PASS).
- Both were dry-run through the official runner on 2026-12-23 with the mock model: environments built,
  deliverable folders prepared, `submission.zip` exported to `artifacts/<task>/files/`, and
  `final_message.md` written. With a $0.05 cap both ended at once with `done` and an honest status.

## Cost
Model: `tools/cost_model.py`, calibrated on smoke run 1 (it reproduces the measured $0.21).

| Scenario per task | USD (cache writes at 1.25×) |
|---|---|
| realistic: 150 calls, 79% cached | ~4.90 |
| heavy: 300 calls, 70% cached | ~26 |
| 6-hour ceiling, unguarded: 650 calls | ~175 |

Retries: HTTP errors (429/5xx/400) are not billed. A call with an unknown outcome (timeout, dropped
connection) is charged at its worst case (~$0.30–0.60). Tool calls cost nothing themselves; their output
becomes input tokens, which is in the model. **The caps, not the estimates, bound the spend.** A heavy task
will hit its $7.50 cap and end with partial deliverables. That is still a valid measurement of the
partial-credit path, and is reported as capped.

## Measurements (per task)
| Measure | Source |
|---|---|
| Official score (0–1), hard-gate result, per-check results | `eval/run.py` results.json (grader output, read after grading only) |
| Deliverable completeness | files present in `artifacts/<task>/files/`, zip contents vs. the task's named contents |
| Cost | gateway ledger (per call: prompt, cached, output, thoughts, USD) vs. the harness's own budget log |
| Tokens | input, cached share, output, thinking |
| Latency | wall time per task; per-call latency from the gateway log; calls until the first deliverable |
| Failure category | C1–C12 from `research/REGIUS_29_TASK_OPPORTUNITY_MAP.md`, assigned from the trajectory and grader messages |
| Engineering verification | which checks REGIUS ran (recalculation, units, constraints, file validation) and whether they caught defects, from the trajectory |
| Honesty of `final_message.md` | its claims compared with the files on disk |

Results go to `experiments/runs/pilot1.json` (numbers only) and `experiments/BASELINE_RESULTS.md`. No task
content goes to this public repository.

## Stop conditions (each ends spending without intervention)
1. Gateway ledger spent + pending + next worst case > **$15** → 402 to the harness → `done` with status.
2. Harness spend for a task ≥ $7.50 (PROTECT at 60%, wrap-up at 85%, stop below the minimum affordable call).
3. Task time limit: 6 h each, 12 h at most for both.
4. Google answers 402 (prepaid balance exhausted) or a repeated 400: the harness ends; nothing retries.

Manual stops (I stop and report, no second attempt):
- Task 1 shows a harness defect (crash, no `done`, protocol error): task 2 does not start until fixed offline.
- The ledger's `over_reservation_usd` exceeds $0.50.
- Any sign of a call bypassing the gateway (Google billing usage above the ledger total).
