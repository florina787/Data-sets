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
