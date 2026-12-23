# REGIUS — Technical Readiness Report (2026-12-23)

**Bottom line:** the harness is protocol-compliant and passes every official `kit check` stage that can run
without a paid model, including `--cancel-test`. It has **no measured engineering score**: every scored
run is blocked on paid Gemini access. Working tool calls are not engineering readiness.

## Verified facts (run in this environment)

| Check | Command / evidence | Result |
|---|---|---|
| Unit tests | `python3 -m pytest -q` (3 consecutive runs, rechecked 2026-12-23 after the guard fixes) | **58 passed**, stable |
| Official kit check (kit `40357c9`) against the mock model, at zero cost | `uv run python -m kit check <entry> --env-file local.env --cancel-test` with the gateway on `--upstream` pointed at `tools/mock_gemini.py` | submission.yaml PASS, build PASS (bundle 110 MiB), model PASS, listen PASS, smoke PASS, mcp PASS (5 requests), **cancel PASS ("done within 10 s of the cancel")** |
| Repository layout | same check | WARN: the entry sits below a git root; it must be its own repository (blocker B3) |
| Dev-task pipeline, offline | `eval/run.py … --tasks <one structural task> --no-export` with the `lazy` mock | status ok, 7 s. Pre-check found and prepared 1 deliverable path; skeleton checks and 4 release nudges fired; `final_message.md` exported. Score 0 as expected (the mock writes nothing) |
| Pilot tasks dry run (mock, 2026-12-23) | `eval/run.py … --tasks mv-conveyance-study,heat-rejection-life-cycle-cost` | both environments built; `submission.zip` exported under `files/`; with a $0.05 gateway cap both ended at once with `done` and an honest status (402 passes through the official egress relay, no retry) |
| Containers cannot bypass the gateway | GET to the Gemini API from a Docker container | 403 PERMISSION_DENIED: no key is injected outside the sandbox proxy |
| Thought-signature handling | the mock returns 400 when a signature is missing, as real Gemini does; the kit check passed | signatures preserved |
| Budget guard | `COST_AND_BILLING.md` §9 | all audited properties covered by tests |
| Earlier real-model run (Hydrogen, free tier) | `BASELINE_REPORT.md` | protocol ok; score 0.000 because of the 20-requests/day quota |

## Fixed in this cycle because of these checks
- A final message could repeat the model's text written beside tool calls. It now uses only a summary
  given without tool calls, or else an honest status written by the harness.
- When the model's summary claims more than exists, a releasing-with-defects message now appends the
  missing deliverables as checked on disk.
- An unexpected harness exception sent `error` and lost the final message. It now sends `done` with the
  status, so deliverables already written are still graded.
- Gateway: settlement on client disconnect; worst-case charging on broken streams and after a crash.

## Estimates (not measurements)
- $2–8 per dev task on Gemini 4 Hydrogen; a single 29-task run is roughly $60–230 (`COST_AND_BILLING.md` §4).
- Context reduction from result collapsing: −60% input tokens at 100 calls, from replaying smoke-run data.

## Untested assumptions
- That REGIUS's skeleton and release gates raise the score: plausible (failure pattern C1 was observed),
  **not measured**.
- Behaviour on long real tasks: hours-long runs, real MCP applications (CAD, spreadsheets), 6-hour deadline
  wrap-up and the egress proxy's 30-minute idle limit on non-streaming calls.
- Gemini Helium eligibility on Kaggle (Kaggle says 8 models; the kit lists 12).

## Blockers
| # | Blocker | Needs |
|---|---|---|
| B1 | No paid Gemini access (402, $0 prepaid); the credit cannot fund Gemini | Owner's decision: approve a capped prepaid top-up, or keep only offline work |
| B2 | No starter baseline, model comparison, ablation or figures with real data | B1 (or option A in `INFRASTRUCTURE_CREDIT_PLAN.md` for Gemma-based cross-model data) |
| B3 | The entry must be the root of its own GitHub repository (and this repo is public, GPL-3.0, and must not hold competition data) | Owner's go-ahead to create a private entry repository |
| B4 | The 17 judge-graded dev tasks need a judge endpoint (Claude Opus 5.5) for local scoring | Paid access, or score the 12 checks-graded tasks only |

## Recommended next experiment (protocol: `TWO_TASK_PROTOCOL.md`)
With a **$15 cap** (gateway `--budget-usd 15` plus `REGIUS_BUDGET_USD`): run 2 checks-graded dev tasks from
different disciplines on Gemini 4 Hydrogen, once each. That gives the first real score, cost-per-task and
failure categories, and it decides whether a full model comparison is affordable. It requires the owner
to approve a prepaid top-up (minimum usually $5; $15–20 is recommended for this experiment).
