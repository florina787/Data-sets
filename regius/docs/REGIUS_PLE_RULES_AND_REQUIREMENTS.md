# REGIUS — PLE Rules and Requirements

Checked 2026-12-21/23 against primary sources:

- **[K]** Kaggle competition pages, read through the Kaggle API (`/competitions/physical-engineerings-last-exam/pages`):
  data-description, Description, Submission Requirements, rules, Evaluation, Timeline.
- **[G]** `google-research/ple` @ `5cf736f8b6e6f28eea71cae52de0c3bedaa88fa2`: `docs/rules.md`, `docs/protocol.md`, `eval/dev_set.yaml`, `sample_submissions/README.md`.
- **[C]** Gated dataset metadata (`task_cards.jsonl`, dataset revision `b3857a3fea39a695e18f845d4a88f29442e96e75`): field names and counts only are cited here.
- ple-bench.com and the Google Cloud blog were read by a helper and are used only where [K]/[G] agree.

Where sources disagree, **[K] (the Kaggle Evaluation page) is treated as governing**, because it is the
submission venue and the most recently updated statement. Organisers may still change it.

## 1. Confirmed facts

| Item | Value | Source |
|---|---|---|
| Benchmark size | 85 tasks: 29 public dev, 56 hidden test | [K] [G] |
| Dev split | Structural 4, Civil 9, Electrical 9, Mechanical 7 | [G] `dev_set.yaml` |
| Hidden split | Structural 6, Civil 9, Electrical 18, Mechanical 23 | [K] Evaluation |
| Dev grading types | `rubric` 14, `checks` 12, `checks-judge` 3 | [G] `dev_set.yaml` (recounted) |
| Score per task | 0 to 1 (reward / max). Missing result → 0 | [G] rules.md |
| Constraint-graded items | `s = 0.4·p + 0.6·G·O'`; any hard-constraint miss (G=0) caps the item at 0.4 | [G] rules.md |
| Rubric judge (official) | Claude Opus 5.5, scores 0.0–1.0; reads deliverables and `final_message` | [K] [G] |
| Time per task | 6 h (`agent_timeout_sec` 21600); per command ≤ 600 s, default 120 s | [K] [G] |
| Harness container | 2 CPU, 4 GB RAM, read-only `/opt/harness`, 1 GB `/tmp` and `$HOME` | [K] |
| Network | Harness reaches only its model endpoint via egress proxy; task container has none; no web search | [K] [G] |
| Protocol | WebSocket on `0.0.0.0:$PORT`, accept within 120 s; requests `exec`, `read_file`, `write_file`, `http` (MCP only); end with `done` | [G] protocol.md |
| Frame limits | 16 MiB per frame, 100 KB exec output, 10 MB per read/write, ≤ 8 concurrent requests, > 20 malformed frames ends the task | [G] |
| Timeout behaviour | Evaluator sends `cancel`; 10 s to send `done` | [G] |
| Fatal harness outcomes | Crash, protocol violation, timeout, HTTP 400 to the model all count against the entry; deliverables already written are still graded | [G] [K] |
| Models | 11 `google-cloud/*` models (Gemini 4 Carbon/Neon/Hydrogen/Argon, Gemini 3.8 Flash, Gemini 3.1 Pro preview, Gemma 4 26B, Claude Opus 5.5, gpt-oss 120B, GLM 5.2, Llama 4 Maverick) | [K] (lists 11; minimum-requirements text still says "8") |
| Entry | One commit: `submission.yaml`, `serve.py`, `harness.py`, Apache-2.0/MIT `LICENSE`, unpacked `artifacts/` (≤ 512 MiB, ≤ 10,000 files, no LFS/symlinks), README; passes `kit check` and `kit artifacts` | [K] |
| Writeup | Kaggle Writeup ≤ 2,000 words; 5 rubric criteria; cover image + 3 figures (architecture, score-vs-cost, dev failure breakdown); repo URL + 40-char SHA | [K] |
| Stage 1 | Writeup scored /100: Insight & failure analysis 25, Engineering reasoning 25, Cross-model 15, Efficiency & scaling 20, Clarity 15. Top 100 advance | [K] |
| Stage 2 | 56 hidden tasks × 3 runs. Prizes go to the top 3 by mean score **among systems on the score–cost Pareto frontier**; minimum mean 0.138 | [K] |
| Cross-model requirement | Dev results with ≥ 2 models (local/personal models allowed for this) | [K] |
| Deadline | **2027-01-05 23:59 UTC** (entry and merger). Stage 1 done 01-19, results 01-26 | [K] Timeline + API `deadline` |
| Submissions | One per team; max team size 5 | [K] rules B.1–B.2 |
| Prizes | $250k / $100k / $50k | [K] |
| Licensing | Winners: Apache-2.0 or MIT for code, CC BY 4.0 for the Writeup | [K] |
| Account status | The Kaggle account in use has entered the competition (`userHasEntered: true`) | Kaggle API |

## 2. Fair-play rules that constrain the design

1. **No task-specific behaviour.** No hard-coded answers, no detecting task IDs to branch on, dev tasks included. [G]
2. **Never read graders or reference files**, at development time or at run time. REGIUS development
   never downloads `tasks/*/tests/`. The harness may not read its own `artifacts/` either. [G]
3. **`artifacts/` must come from `eval/run.py`** with the submitted harness. No hand edits. [G]
4. **Only the model endpoint.** No web search, no provider search tools, no other hosts. [G] [K]
5. **Never log, store or share test-task prompts or files.** Harness logs must not persist task content beyond the run. [G]
6. **`model_api` must match the model actually called.** [G]
7. **Competition Data stays private** to participants (rule B.4). [K]
8. **No private code sharing outside the team.** [K] rule C.6(a)

## 3. Conflicts and open questions

| # | Question | Sources | Working assumption |
|---|---|---|---|
| Q1 | May dev `artifacts/` be generated with a personal/local model and then `model_api` switched? | [G] rules.md says artifacts must come from the declared `model_api`; [K] says switching "will not disqualify you" if documented | Follow [K] only as a fallback. Prefer generating final artifacts with the declared sponsored model |
| Q2 | 8 or 11 sponsored models? | [K] lists 11, but its checklist says 8 | Use the 11-model table; re-check before submitting |
| Q3 | How is "cost" on the Pareto frontier computed (tokens × list price)? | [K] links Vertex pricing pages only | Track input/output/cache tokens per call; report via `usage` frames |
| Q4 | Is reading the dev-set graders allowed for local evaluation? | [G] says graders are public "so you can evaluate locally" but also "do not inspect grading scripts" | **Do not inspect them.** Run `eval/run.py` as a black box only |
| Q5 | Writeup wording says "commit your single target model" | [K] | Choose the target model after the model comparison, not before |

## 4. What this means for REGIUS (inferences)

- **Stage 2 is Pareto-ranked on score *and* cost.** A slightly lower score at much lower cost can
  still be on the frontier, but **prizes go by score among frontier members**, so score is the
  primary objective and cost a constraint.
- **Stage 1 is a gate scored on the Writeup.** Failure analysis, ablations, a cross-model table and
  a score-vs-cost plot are required anyway, so REGIUS's experiment logging must produce them.
- **Robustness is worth points directly:** timeouts, crashes and HTTP 400s score as failures, while
  "deliverables already written are still graded". Writing a complete deliverable early is
  structurally valuable.
