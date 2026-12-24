# REGIUS — Honest assessment and winning strategy (2026-12-24)

Evidence base: 3 real graded runs (`experiments/BASELINE_RESULTS.csv`), $16.32 spent of an approved $16.86.
Rules: the Kaggle pages, re-read 2026-12-23 (`docs/COMPETITION_FACTS.md`). Deadline 2027-01-05 23:59 UTC.

## 1. What currently prevents REGIUS from winning
1. **No hard gate has ever passed** (0 of 3 runs). Where the score is 0.4·p + 0.6·[all hard]·O, the 60%
   objective term has never been earned. Measured scores: 0.134, 0.386, 0.113. Prizes need a Stage 2 mean of
   at least 0.138, on the Pareto frontier.
2. **The deliverable is not kept current.** In pilot2 the model worked for 18 minutes and never rebuilt the
   zip, so the skeleton from minute 0 was graded. The release review only ran at the end, so a run that
   ends early (cap, time, crash) is never reviewed.
3. **Register recall is 0 on the Electrical task** (1 row filed, 39 hard rows missing, twice). Both
   checked tasks state that missing hard register rows void the families they govern.
4. **We cannot afford to measure.** Hydrogen spends ~$6 in 20–25 minutes of a 6-hour budget. 29 tasks ×
   even $6 = $175 per full dev run; repeated runs and ablations multiply that. One run per arm is noise
   (the same task gave 0.134 and 0.113).
5. **No Stage 1 material yet:** no second model (15 points), no full dev score, no figures, no entry
   repository.

## 2. What genuinely differentiates REGIUS (today)
Measured value so far: **none proven on score.** Candidates with evidence of mechanism, not of effect:
- the deliverable inspector: on saved real outputs it raised 10 correct flags on the 0.134 run (1-row
  register, 178-character report, empty cells), i.e. it sees the actual failure;
- honest final messages (harness-written status, open flags stated);
- measured cache economics: collapsing old results cost 31–34% of two runs, a non-obvious finding for
  long-context agents that is worth writing up.

## 3. Infrastructure, not differentiation
Protocol bridge (official), budget gateway and ledger, mock model, cost model, retry and cut-off handling,
tests. Necessary, and invisible to the score.

## 4. Five highest-impact improvements (ranked by expected score per dollar)
1. **Deliverable freshness gate (zero cost to build).** Inspect the deliverable during the run, not only
   at release. Detect when it has not been rebuilt for N calls while work continues, and require a rebuild.
   Run the review at PROTECT/wrap-up too. Addresses failure 2 directly.
2. **Register-first workflow with authority ranking (zero cost to build).** Rank documents as governing,
   reference or superseded (folder names, CANCELLED/SUPERSEDED markers, citations from the task's governing
   documents). Have the model draft the register from governing documents early, then extend it.
   Addresses failure 3.
3. **Budget-aware pacing in development runs (zero cost).** The official runner does not pass
   `REGIUS_BUDGET_USD`. The gateway should advertise the remaining budget in a response header so the
   harness can protect and wrap up instead of being cut off. This makes every capped dev run end with a
   reviewed, current deliverable.
4. **Context economics (zero cost).** Collapse with hysteresis, so there is no collapse-per-call above the
   threshold. Stop scripts living in model turns. Measured waste: $2.01–2.11 per run.
5. **A cheaper second model for breadth and cross-model evidence.** One paid probe of Gemini 3.8 Flash
   price and latency, or self-hosted Gemma 4 26B on the Cloud credit (infrastructure plan, option A). This
   is the only way to afford 29-task coverage and the 15-point cross-model criterion.

## 5. Public tasks that best expose the weaknesses
- `mv-conveyance-study`: register recall 0, findings 0/7, cost roll-up families 0, stale deliverable.
  It is our fixed regression task.
- `heat-rejection-life-cycle-cost`: registers fine-ish (52 rows), hard gates still 0. Tests whether
  verification of the numbers helps.
- The register-bearing tasks (about 11 of 29, opportunity map C3); image-only tasks
  (`data-hall-device-takeoff`, `data-hall-mep-routing*`) for vision; DER tasks for MCP actions.

## 6. Experiments that can show measurable improvement
- **Offline (zero cost):** precision of review flags and miner output on saved real deliverables and
  projects. Hand-checked miner sample (2026-12-24, n = 40, Electrical project): 88% real requirement
  statements, 72% with usable clause IDs, but only ~10% task-relevant, because one reference manual is 71%
  of the index. Authority ranking must raise the relevant share; re-measure on the same sample.
- **Paired paid runs:** the same task, the same cap, 2 runs per arm, the baseline commit vs the new commit.
  Primary outcome: deliverable state at the end (register rows, report length, flags), official score
  second.

## 7. Best path to the Stage 1 score
The rubric rewards insight and failure analysis (25) and engineering reasoning (25) more than raw score.
Our real data already contains publishable, non-obvious findings: a stale-skeleton failure, register recall
0 despite a register instruction, truncation loops, and the cache cost of context collapsing. The path:
fix the top 3 items, run one paired experiment, add a second model on a few tasks, and write the
failure analysis honestly with three figures from the CSVs.

## 8. Possible without more paid credits
Items 1–4 above; authority ranking and its re-measured precision; the failure taxonomy; figures from the
3 real runs; a write-up draft; the entry-repository layout (creation needs approval); offline replay of
every check on saved outputs.

## 9. Smallest convincing experiment
`mv-conveyance-study` only, $6.50 cap, Hydrogen, 2 runs on the new commit, compared with the 2 existing
runs (0.134, 0.113). Success criteria, fixed in advance: the zip on disk at the end has a register of
≥ 10 rows and a report of ≥ 2,000 characters in both runs, and the mean official score is above 0.124.
Cost ≤ $13. Still n = 2: reported as indicative, not significant.

## 10. Must be done before submission (2027-01-05)
1. Owner decision on **final artifacts for 29 tasks**. With Hydrogen this costs ~$175 at a $6 cap per
   task, and much more if tasks may use their 6 hours. Kaggle allows generating artifacts with another
   model if documented; the owner's rule is the declared model. This is the largest budget item.
2. Private entry repository with `submission.yaml` at the root (approval needed), plus the ple-submission
   GitHub App.
3. `kit check` and `kit artifacts` passing on that repository; commit SHA in the Writeup.
4. Writeup ≤ 2,000 words with architecture, score-vs-cost and failure-breakdown figures from real data,
   plus a cover image.
