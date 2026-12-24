# REGIUS — Baseline results: paid pilot 1 (2026-12-24)

First real, graded runs of REGIUS. Approved by the owner: Gemini 4 Hydrogen, 2 checks-graded tasks, ≤ $7.50
per task, ≤ $15 total. Numbers come from the official `eval/run.py` grade and the gateway's cost ledger.
Data: `runs/pilot1.json`.

| Task | Discipline | Score | Cost | Calls | Time | Ended by |
|---|---|---|---|---|---|---|
| `mv-conveyance-study` | Electrical | **0.134** | $6.91 | 152 | 25 min | harness defect (early stop after output-limit cut-offs) |
| `heat-rejection-life-cycle-cost` | Mechanical | **0.386** | $3.44 | 116 | 25 min | normal release, deliverable verified on disk |
| **Total** | | mean 0.260 (n = 2, not a dev-set score) | **$10.36** | 268 | 50 min | |

**Not comparable:** the harness was fixed between the two tasks, and each task ran once. Two tasks say nothing
reliable about the 29-task score.

## What the pilot taught (measured)
1. **Both tasks failed every hard gate** (`hard_pass_rate` 0). The 60% objective term was therefore 0, and
   both scores come only from the partial-credit term. Task 1's constraint register had 1 row where ~40
   required rows were expected. Hard-gate compliance, in particular the constraint register (failure
   pattern C3), is the largest available gain. It is an engineering-workflow problem, not a cost problem.
2. **Three harness defects, fixed after task 1** (commit `5c30a60`, tests added):
   - replies truncated at the 32k output limit were kept and "continued": 6 cut-offs cost $1.55 and added
     ~90k tokens to every later prompt;
   - the nudge counter never reset, so the run stopped with ~4.5 of its 6 hours unused;
   - collapsing old results every 12 calls broke the implicit cache 11 times: $2.11 extra (31% of the run).
   Task 2, on the fixed harness, had 0 cut-offs, a normal release, and $0.67 of cache misses (4 misses,
   not caused by collapsing).
3. **Cost structure:** input (mostly cached context) was 63–72% of cost and output 28–37%. Cached share
   was 89–93%. Prompts reach 150–240k tokens within ~25 minutes.
4. **The tasks used only ~7% of their 6-hour limit.** The agent stopped early by its own judgment (task 2)
   or by the defect (task 1). Longer, more thorough work is affordable within the time limit but not
   within a small budget.
5. Budget guard: no overshoot (`over_reservation_usd` 0), nothing pending, total $10.36 ≤ $15.
   Deviation: `eval/run.py` does not pass `REGIUS_BUDGET_USD` into the serve container, so per-task caps
   were enforced at the gateway (task 1 at $7.50; task 2 at task 1's spend + $7.50).

## Engineering verification observed
- Task 2's final message matched the zip contents (8 files: 3 DXF, 3 XLSX, register, design basis).
- No evidence of fabricated tool use: "EnergyPlus-based" refers to curves reimplemented from the supplied
  EnergyPlus source, not a run of EnergyPlus.
- REGIUS's deterministic checks (folder preparation, skeleton, release) worked. No independent
  recalculation or hard-constraint self-check exists yet, and that is exactly where the points were lost.

## Change after pilot 1: hard-gate support (built and tested offline; score effect NOT measured)

Generic and task-independent. It holds no task answers and reads nothing from graders. Code:
`entry/inspect_tool.py` (stdlib only) and `review()` / `review_flags()` in `entry/serve.py`.
1. **Evidence index before the first model call.** Normative statements with a clause guess
   ("shall", "must", "not exceed", ...; data files only on strong wording) and lines mentioning
   supersession or cancellation are extracted from all project documents into `/tmp/regius/*.tsv` in the
   task container. On the pilot projects: 12,785 statements from 31 of 63 documents with 90 supersession
   hints, and 5,913 from 24 of 38 with 69, in ~9 s.
2. **Release review.** Before accepting a release, every named deliverable is inspected:
   - an invalid zip, or members that cannot be parsed;
   - placeholders, empty cells, numbers stored as text, near-empty tables or documents;
   - for a requirements register: rows without document or clause, rows citing a superseded or cancelled
     document, and project documents with requirement language the register never cites.

   Flags go back to the model for at most 2 rounds (`REGIUS_REVIEW_ROUNDS`). Flags still open are appended
   to `final_message.md`.
3. **Register guidance in the system prompt.** Registers are graded on recall; cite every governing
   clause, never a superseded or cancelled authority.

Replayed offline on the pilot deliverables (what the review would have said, not a score):
- `mv-conveyance-study`: 10 flags. The 1-row register and its uncited governing documents, the 1-row
  Findings, the 178-character report, and empty cells in Items and Segments.
- `heat-rejection-life-cycle-cost`: 1 flag. Project documents with requirement language that the 52-row
  register never cites (the reviewer must judge which govern).

Verification: 68 unit tests. A mock run in both real task containers: mining, 2 review rounds, and the
open flag stated in the final message. Official `kit check --cancel-test` against the mock: all stages PASS.
Cost of the check: no model calls of its own. Each review round costs one or more model turns.
