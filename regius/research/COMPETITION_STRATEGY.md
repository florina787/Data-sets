# REGIUS — Competition intelligence (sourced; read 2026-12-25 UTC)

Labels: **[fact]** with its source; **[hypothesis]** is our reading and must be tested.
Sources: ple-bench.com/competition, /leaderboard, /tasks; github.com/google-research/ple README, docs/rules.md,
docs/models.md, kit/README.md, docs/artifacts.md; the Kaggle competition pages (saved 2026-12-23); the PLE paper
arXiv:2610.30537v2. Sections 4–5 of the paper were read from a summary, not verbatim, so those numbers are not
used here.

## 1. How prizes are decided
- [fact, Kaggle] Stage 1 (the write-up) is **only a qualification gate**: the top 100 write-ups go on to Stage 2.
- [fact, Kaggle] Stage 2: 56 hidden tasks (6 structural, 9 civil, 18 electrical, 23 mechanical), 3 runs each.
  The mean score and average cost form a Pareto frontier. **Prizes go to the 3 highest mean scores on that
  frontier**, and need a mean of at least 0.138. Stage 1 score breaks ties. There is no live leaderboard of entries.
- [fact, Kaggle] Before scoring, the evaluator grades the committed `artifacts/` on the 29 dev tasks and re-runs a
  random dev sample live. Failing reproducibility, or hard-coding, disqualifies.
- [fact, Kaggle] Unrecovered crashes, timeouts and HTTP 400s count against the score. Provider outages are
  retried without penalty.
- [hypothesis] So **hidden-set score is what wins**. The write-up must be good enough for the top 100, which
  rewards honest failure analysis, ablations and cross-model data.

## 2. Score formula
- [fact, rules.md] Constraint-plus-objective tasks: item score s = 0.4·p + 0.6·G·O′.
  - G = 1 only if every hard constraint is met. One broken hard constraint caps the item at 0.4.
  - O′ = clip((O − O_naive)/(1 − O_naive), 0, 1).
  - Task score = mean of s over items. A task without a result scores 0.
- [fact, ple-bench.com/tasks] Many tasks are graded by an LLM judge (Claude Opus 5.5), wholly or in part:
  structural 5 of 10, civil 13 of 18, electrical 16 of 27, mechanical 22 of 30.
  - Of the 7 mechanical dev tasks, 3 are judge-only memo tasks: fire-test, fire-solve, LES mesh note.
  - [hypothesis] Clear, well-sourced written deliverables matter as much as calculations.

## 3. Eligible models, and what the benchmark shows (56 hidden tasks, 3 runs, highest reasoning effort)
- [fact, docs/models.md] `model_api` must be one of 12 `google-cloud/` ids. Among them: gemini-4-neon, -argon,
  -carbon, -hydrogen, gemini-helium, gemini-3.8-flash, gemini-3.1-pro-preview, claude-opus-5-5, glm-5.2,
  gpt-oss-120b, gemma-4-26b, llama-4-maverick.
- [fact, Kaggle, 2026-12-23] The Kaggle table lists 11 models and does not list Helium. Kaggle governs where the
  two disagree. Re-read 2026-12-25: Neon and Hydrogen are listed, Helium is still not, so REGIUS treats Helium
  as **not eligible**.
- [fact, ple-bench.com/leaderboard] These are benchmark harnesses, not competition entries. Eligible models only,
  with the best harness and its cost:

| Model (eligible) | Best score | Harness | $/task | Cheapest good config |
|---|---|---|---|---|
| Gemini 4 Neon | **0.525** | hermes | 18.13 | 0.519 claude-code, $10.71 |
| Claude Opus 5.5 | 0.486 | openhands | 14.87 | 0.483 claude-code, $17.12 |
| Gemini Helium (**not on Kaggle's list: not eligible**) | 0.484 | opencode | **3.24** | 0.480 claude-code, $3.40 |
| Gemini 4 Carbon | 0.468 | agy | 7.16 | |
| **Gemini 4 Hydrogen (our current choice)** | 0.437 | hermes | 7.74 | 0.430 claude-code, $4.79 |
| Gemini 4 Argon | 0.411 | claude-code | 8.51 | |
| Gemini 3.8 Flash | 0.282 | openhands | 3.21 | |

- [fact, leaderboard] For one model, changing the harness moves the score by up to 0.230 (Carbon). For
  Hydrogen the spread is 0.291–0.437.
- [hypothesis] The strongest evidence-backed single change is the **model: Neon over Hydrogen**, about +0.09
  under the same public harnesses. Helium is not eligible (not on Kaggle's list) and is not used.
- [hypothesis] Public harnesses with Hydrogen reach 0.39–0.44 on the hidden set. REGIUS has no hidden-set
  number, and its 4 dev runs (0.082–0.386) cannot be compared with that aggregate. Whether REGIUS's own loop
  beats a proven public harness is **unknown**. That is the most important open question, and only a paired paid
  run can answer it (EXPERIMENT_PLAN, E2).

## 4. Submission requirements
- [fact, kit/README.md] The repository root holds:
  - `submission.yaml` (name, model_api, install, serve, env; unknown fields refused; at most 16 KiB);
  - `serve.py`;
  - `artifacts/` (written by `eval/run.py`, then committed);
  - no keys.
- [fact, kit/README.md] Limits: /opt/harness at most 2 GiB packed; build 30 min; serve on $PORT within 120 s;
  2 CPUs, 4 GB RAM, 1 GB /tmp.
- [fact, docs/artifacts.md] Artifacts limits: 95 MiB a file, 256 MiB a task, 512 MiB in total.
- [fact, kit/README.md] Checks: `kit validate`, `kit check --cancel-test` (must end "ready to submit"),
  `kit artifacts`.
- [fact, Kaggle] Write-up: at most 2,000 words with 3 figures (architecture, score vs cost, dev failure
  breakdown). Cross-model results (≥ 2 models) are worth 15 of 100 rubric points. They are not a gate.
- [fact, docs/models.md] Provider-hosted tools (search, code execution) are forbidden and return HTTP 400.
