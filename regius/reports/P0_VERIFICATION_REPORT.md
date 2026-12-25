# P0 — Mandatory write-after-review: verification report (2026-12-25, zero cost)

**Why.** In run pair-a (Gemini 4 Hydrogen), the model ignored two freshness requests, and the file it wrote in
minute 1 was what got graded. With the fake model, a run that never creates its deliverable went 3,050 calls
with nothing on disk.

**What it does** (`entry/serve.py`, `entry/inspect_tool.py`). No claim of score effect: none is measured.

1. **State by content.** Every check runs one `inspect_tool.py state` command in the container. It returns, per
   deliverable: SHA-256, modification time, size, the full inspection, and archive freshness (a zip member whose
   same-named file elsewhere is newer and differs). A changed timestamp alone never counts.
2. **Triggers.** (a) The deliverables are unchanged for 25 calls and have critical defects. (b) A named
   deliverable is still missing after the 3 skeleton reminders.
3. **Mandatory writing turn.**
   - The next request sets `functionCallingConfig` to `ANY`, with `allowedFunctionNames = read_file, write_file,
     bash`: a tool call is required and MCP tools are withheld.
   - The tool declarations are unchanged, to keep the prompt cache.
   - The message lists the exact files and defects.
   - A text-only reply during a correction counts as a failed turn, not as a summary.
   - Limitation: `bash` can still read. So enforcement relies on verifying the result in a bounded window, not
     on the type of tool.
4. **Verification.** After each forced turn the harness re-hashes and re-inspects the files, then judges each
   targeted defect: resolved, improved (its measure moved the right way), or remaining. It also notes new
   critical defects.
   - "corrected" or "partial" ends the correction: a checkpoint is saved and open defects are told to the model.
   - "unchanged" or "not_corrected" uses up a turn.
5. **Bounds.** 2 forced turns per attempt, 2 attempts (the second with step-by-step instructions), at most 3
   corrections per run. After a second failure the harness stops work and asks for one summary turn without
   tools.
6. **Protecting completed work.**
   - A checkpoint (copy plus `checkpoints/manifest.json`) is saved at every content change, at most every 10
     calls.
   - A write that cuts completeness below 50% of the best checkpoint is rolled back to that checkpoint, and the
     model is told.
7. **Truthful final message.** It is re-verified on disk at every exit (release, budget, time, model error):
   critical defects, a failed correction or a restore are stated in the final message.

**Regression tests:** `tests/test_correction.py` (12) and `test_pacing_freshness.py`. Full suite: **85 passed**,
run twice in a row.

| Scenario | Result |
|---|---|
| model ignores the review | 4 forced turns, then a summary turn without tools; defects stated |
| write to the wrong file | "unchanged", not credited |
| `touch` only | "unchanged", not credited |
| report updated, zip not rebuilt | "unchanged"; the message names the stale member |
| register grown, governing document still missing | "partial"; the missing document named; stated at release |
| successful rebuild | "corrected"; checkpoint and manifest written |
| skeleton overwrites a 31-row register | restored from checkpoint; the model told |
| budget runs out during a forced turn | budget wins (summary turn); defects stated; work checkpointed |
| refusal, then timeout, during a forced turn | refusal = failed turn, not a summary; honest status after timeout |
| deliverable never created | forced turn after 3 reminders; bounded; "does not exist" stated |
| missing deliverable then created | "corrected" or "partial"; work continues |

**Integration with the fake model, in the real `mv-conveyance-study` container.** The fake model never writes a
file:
- reminders 1–3, then the forced turn, 2 attempts, stop at **23 calls** (before: 3,050);
- final message: "a mandatory correction failed twice; critical deliverable defects still open:
  submission.zip: does not exist".

**Official `kit check --cancel-test`:** all stages PASS on the final code.

**Not covered yet:** cancellation in the middle of a forced turn (the protocol's own cancel test passes);
gateway restarts during a correction; real-model compliance with `mode: ANY`. Only a paid run can show the last.

## Audit of a49e689 against the real deliverables (2026-12-25)

The new inspection was replayed on the files Gemini actually produced in the 4 paid runs.
- **True positives:** all 3 weak Electrical deliverables show 6–7 critical defects, the real ones (1-row Register
  and Findings, reports of 123–178 characters, a placeholder).
- **False positive that would have cut the best run short.** The Mechanical deliverable (0.386, normal release)
  had one "critical" item: documents its 52-row register never cites. That is a judgement, not a defect. The run
  wrote its skeleton at tool call 6 and built the real zip only at calls 128–131. Under a49e689 a forced turn
  would have come at about call 40, and the run would have **stopped around call 44 with the skeleton graded**
  if Gemini could not clear the flags.
- **Fix** (this commit):
  - a content change that makes the deliverable more complete counts as success ("updated");
  - judgement flags (rows, uncited, nocite, superseded, empty cells, text numbers) never make a correction fail;
  - a failed correction backs off by 25 calls and work continues;
  - work stops only after **2 corrections in which no file changed at all**.

  Regression test `test_best_run_pattern_is_not_cut_short`. Suite: **86 passed**, twice.
