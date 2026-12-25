# REGIUS — Failure taxonomy (measured on real graded runs only)

Source: grader output of our own runs (`verifier/metrics.json`), harness logs and the gateway ledger.
n = 3 runs on 2 tasks (electrical, mechanical). Too few for rates; read as categories with examples.

| # | Category | Evidence (run) | Effect on score | Status of countermeasure |
|---|---|---|---|---|
| F1 | **Hard gate failed** (any hard family < 1) | all 3 runs: hard_pass_rate 0 | objective term (60%) withheld on every run | not addressed directly; F2/F3 feed it |
| F2 | **Register recall** (hard requirements missing from the constraint register) | pilot1-t1, pilot2-t1: 1 row filed, 39 hard missing, recall 0 | voids the families those requirements govern | evidence index (ranked), register prompt, release review; untested on score |
| F3 | **Stale deliverable** (work done, file on disk not rebuilt) | pilot2-t1: 18 min of work, minute-0 skeleton graded (127-char report) | everything after minute 0 lost | freshness gate (in-run review), pacing on gateway budget; mock-verified |
| F4 | **Run ended before release** (cap, cut-offs) | pilot1-t1 nudge limit (defect); pilot2-t1 gateway cap | release review never runs | fixed (pilot1); pacing now ends with PROTECT and a summary turn before the cap |
| F5 | **Findings not reported** (planted document discrepancies) | pilot2-t1: findings 0 of 7 (wage mod, soil type, water depth, ...) | 7 soft families at 0 | not addressed; candidate: discrepancy/supersession hints in the index |
| F6 | **Cost roll-up families empty** (take-off, hours, rates, roll-up) | pilot2-t1: S01–S09 all 0 | soft families at 0 | part of F3 |
| F7 | **Output truncation** (reply over the output limit) | pilot1-t1: 6 cut-offs, $1.55; pilot2-t1: 3 | cost, and loops before the fix | fixed: discard and instruct to write in parts |
| F8 | **Cache invalidation by context collapsing** | pilot1-t1 $2.11 (31%); pilot2-t1 $2.01 (34%) | cost only | fixed: threshold (pilot1), hysteresis (pilot2) |

What the grader rewarded even in failing runs: hard families H01, H03, H09, H10, H11 were at 1.0 in pilot2-t1
(the model's engineering on methods, depth, excavation, short circuit, trees was right), but they count
only if every hard family passes.

| F9 | **Deliverable never created, reminders ignored** | fake-model run in the real container, 2026-12-25: 3,050 calls, no file | task scores 0 | fixed: forced writing turn after 3 reminders; bounded at 23 calls (P0 report) |
| F10 | **Freshness requests ignored** | pair-a: 2 requests, no rebuild | stale file graded | fixed: forced writing turn, content-hash verification, bounded give-up (P0 report) |
