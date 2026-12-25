# REGIUS — Experiment log (real runs only; mock runs are not listed as results)

| Run | Date (UTC) | What changed | Result | Lesson |
|---|---|---|---|---|
| smoke1 | 2026-12-21 | first real run, free tier | 0.000 (quota, 20 calls) | pipeline works; free tier cannot finish a task |
| pilot1-t1 | 2026-12-24 00:02 | baseline REGIUS v0 | 0.134, $6.91 | truncated replies kept and "continued"; nudge counter never reset; small collapses broke the cache ($2.11) |
| pilot1-t2 | 2026-12-24 00:33 | the three fixes | 0.386, $3.44 | normal release; hard gates still 0 |
| pilot2-t1 | 2026-12-24 01:19 | evidence index + release review | **0.113**, $5.96 (cap) | **no improvement.** The cap ended the run before release, so the review never ran; the skeleton zip was never rebuilt; collapse-every-call above 150k cost $2.01 |

Not a controlled comparison: one run per arm, and the harness changed between runs. pilot1-t1 vs pilot2-t1
(same task) differ by −0.021. That is within what one would expect from run-to-run variation and must not
be read as an effect.

## Offline measurements (no model calls)

**Evidence-index precision**, Electrical project. Random sample of 40 statements, seed 7. Rated by
Claude, not by an engineer: one rater, an estimate.

| Index | Real requirement statement | Relevant to the task (electrical duct bank, earthwork, cost) |
|---|---|---|
| Unranked (commit 240517b) | ~35/40 | ~4/40 (30 of 40 came from one FAA airfield manual in `reference/`) |
| Ranked, labelled documents excluded (this commit) | ~30/40 | ~25/40 (the rest: a structural UFC) |

Ranking moved 9,058 of 12,785 statements (71%) out of the unlabelled part. In both projects, the documents
named in the task instruction now head the list.

**Pacing inside a real task container** (mock model looping, gateway cap $0.50): the gateway header arrived
through the official egress relay, PROTECT came at 60% and the summary turn at 85%, then `done`.

## Paired runs, 2026-12-25 (approved; $13 cap; commit e19a36c)
| Run | Result | Cost | Ended by |
|---|---|---|---|
| pair-a | 0.082 | $2.35 | Google 402 "prepayment credits depleted" after 109 calls (8 min) |
| pair-b | 0.000, void | $0.00 | the same 402 on the first call |

The experiment did not take place as designed: the provider balance ran out first. Our ledger shows
US$18.66 in total, roughly one CA$25 top-up, so the second CA$25 top-up was not yet usable by the API at 21:13 UTC.
Finding from pair-a: the freshness check fired twice (calls 30 and 60) with the correct 10 flags. **The model
ignored both** and kept reading documents (71 `python3 -c` reads, no rebuild). The minute-1 file was graded.
A reminder appended to a tool result is not enough. Next: enforce it (force a write turn after an ignored request).
Success criteria not met (register 1 row, report 134 characters). The run was not finished, so it says nothing
about score effect.

## Public dev grader read (2026-12-25, owner's instruction: understand scoring, never hardcode)
`mv-conveyance-study`'s public grader (`tests/.../grading/register.py`) was read. **Its task-specific contents
(the expected documents, clauses and values) are not used anywhere in REGIUS.** Later REGIUS results on this task
should be read knowing that the grader was seen.

General scoring rule learned (applies to register-graded tasks):
- a row matches when its document column names the document, its clause column holds the exact clause number,
  and the requirement/value text holds the governing number;
- extra rows are neutral, and rows citing superseded documents are counted as wrong;
- each missing hard row forfeits the register term for the items it governs.

Generic change (commit after 9dff02a): the system prompt now asks for identifier, exact clause number and value
with units per row, and an early, exhaustive register. The review flags clause cells without a number
(a judgement flag). Effect unmeasured.
