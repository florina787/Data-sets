# REGIUS — Master roadmap and task board (2026-12-25; deadline 2027-01-05 23:59 UTC, 11 days)

Sources: `research/COMPETITION_STRATEGY.md` (sourced facts), `experiments/BASELINE_RESULTS.csv` (real runs),
`reports/P0_VERIFICATION_REPORT.md`.

## A. Score evidence, actual
- Real graded runs, all Gemini 4 Hydrogen, all checks-graded:
  - mv-conveyance-study (electrical): 0.134, 0.113 (cap), 0.082 (provider credit ran out at minute 8);
  - heat-rejection-life-cycle-cost (mechanical): 0.386.
- **No aggregate dev score and no hidden-set score exist.** The hard gate never passed (0 of 4 runs).
- Total spent: US$18.66.

## B. Ranked blockers
| # | Blocker | Why it decides the outcome | Unblocks with | Cost |
|---|---|---|---|---|
| 1 | **Budget for final artifacts**: 29 tasks must be run and committed | No artifacts, no entry. About $5–8 a task on Hydrogen (~$150–230); Neon ~$11–18 (~$310–520); Helium ~$3.4 (~$100) | Owner's decision on funding and model | paid |
| 2 | **Model choice unproven on our harness** | Benchmark: Neon 0.525 vs Hydrogen 0.437 under public harnesses | E1 probe | paid |
| 3 | **Unknown whether REGIUS's loop beats a public harness** | Harness moves a score by up to 0.23 | E2 paired run against the official `agy-gemini` sample | paid |
| 4 | Hard gate never passes; register recall 0 on the electrical task | 60% of each item's score withheld | P0 done; register-first workflow; E3 | zero, then paid |
| 5 | Private entry repository at root with Apache/MIT licence, ple-submission app | Required to submit | Owner's go-ahead (`docs/ENTRY_REPO_PLAN.md`) | zero |
| 6 | Write-up and 3 figures from real data | Stage 1 gate (top 100) | After E1–E3 | zero |
| 7 | Judge-graded memo tasks (most hidden mechanical/civil tasks) | Most of the hidden mechanical and civil tasks are judge-graded; nothing tuned for them | A memo-quality review (sourcing, structure) | zero |

## C. Task board
| Pri | Item | Expected impact | Complexity | Cost | Status / evidence |
|---|---|---|---|---|---|
| P0 | Mandatory write-after-review, content-hash freshness, zip freshness, checkpoints, honest final verification | removes the stale/missing-deliverable failure (F3, F4) | medium | zero | **done**; 85 tests; container run; kit PASS |
| P0 | Budget pacing from the gateway; collapse hysteresis | ends every capped run with a summary; −$2/run | low | zero | done (e19a36c) |
| P1 | Authority-ranked evidence index | register recall (F2) | medium | zero | done, n = 40 sample; recall unmeasured |
| P1 | 29-task fake-model sweep: every container, deliverable parsing, crashes | reliability on all tasks | low | zero | running |
| P1 | Register-first step: build the register from governing documents before design | F2, the hard gate | low | zero | next |
| P1 | Memo/judge deliverable review (source citation per claim, assumptions, conclusions consistent with numbers) | judge-graded tasks | medium | zero | planned |
| P2 | Deterministic calculation checks (units, arithmetic re-computation from the workbook, formula liveness) | F1 numeric failures | medium | zero | planned; only checks a real task needs |
| P2 | Evidence graph (source → requirement → calculation → deliverable) as a machine-readable file the model maintains | write-up insight; traceability | medium | zero | planned after P1 |
| — | Four discipline agents, dashboards | no evidence of value | — | — | not planned |

## D. Paid experiments (each needs approval and a confirmed provider balance)
| Id | Question | Design | Max cost |
|---|---|---|---|
| E1 | Does Neon (or Helium, if Kaggle confirms it) beat Hydrogen on REGIUS? | 2 tasks (mv-conveyance-study, heat-rejection-life-cycle-cost) × 2 models × 1 run, same commit and cap | ~$40 |
| E2 | Does REGIUS beat the official `agy-gemini` sample, same model? | the same 2 tasks, best model from E1 | ~$40 |
| E3 | Does P0 change the end state? | mv-conveyance-study × 2 runs; criteria fixed in EXPERIMENT_LOG | ~$13–30 |
| E4 | Final artifacts | 29 tasks, chosen model and harness, 1 run | blocker 1 |

## E. Schedule (realistic)
- Dec 25–26: P0 (done), the 29-task sweep, register-first step, memo review. Zero cost.
- Dec 27: owner decides funding and model; E1 and E2 if approved.
- Dec 28–29: fixes from E1–E3; E3.
- Dec 30 – Jan 2: E4 final artifacts (29 tasks, about 3–8 h of wall time with 2 tasks at a time); entry repository; `kit check`
  and `kit artifacts`.
- Jan 3–4: write-up, 3 figures from the CSVs, cross-model table if E1 has it.
- Jan 5: submit, with one day of margin.
