# REGIUS vs the official sample harness — comparison plan (zero-cost preparation; paid runs NOT approved)

Question: on the same eligible model and the same tasks, does REGIUS's own loop do at least as well as an
official sample? The leaderboard shows harness choice moving one model's hidden-set score by up to 0.23
(Hydrogen: 0.291–0.437), so this decides whether REGIUS keeps its own loop.

## Constraints found (2026-12-25)
- Eligible (Kaggle sponsored-model table, read 2026-12-25): gemini-4-neon, gemini-4-hydrogen, gemini-4-carbon,
  gemini-4-argon, gemini-3.8-flash, gemini-3.1-pro-preview, and 5 non-Gemini models. **Gemini Helium is not
  listed: not eligible.**
- `agy-gemini` (official sample, Antigravity CLI): its README says it does **not** work with Neon, Hydrogen,
  Carbon or Helium (HTTP 400 on the thinking budget). It works with Argon, 3.8 Flash and 3.1 Pro.
- `minimal` and `custom-openai` call the OpenAI-compatible endpoint. Our AI Studio key is rejected there (401).
  Running them locally needs our gateway to translate chat completions with tool calls to the native API.
  That is zero-cost work and can be tested against the mock.

## Options
| Option | Model | Harnesses | Tasks × runs | Max cost (gateway cap) | Information | Limitations |
|---|---|---|---|---|---|---|
| **H1 (recommended)** | gemini-4-hydrogen (our entry's model) | REGIUS vs `custom-openai`, through the gateway's translation | 2 × 1 | **$26** ($6.50 × 4) | Same model as the entry; directly answers keep-or-replace | n = 2, one run each: only a large difference (≥ 0.15) is informative. Needs the translation layer built and mock-tested first (zero cost) |
| H2 | gemini-3.8-flash | REGIUS vs `agy-gemini`, unmodified | 2 × 1 | ~$12 ($3 × 4) | Cheapest; the official sample runs untouched | Different model from the entry; the leaderboard shows harness rankings change between models |
| H3 | — | none: use the published leaderboard only | — | $0 | Hydrogen under 7 public harnesses: 0.29–0.44 on hidden tasks | Says nothing about REGIUS |

Tasks, fixed before any run (amended 2026-12-25): `heat-rejection-life-cycle-cost` (mechanical) and
`cooling-water-flush-plan` (mechanical).
- Selection rule: graders that use little or no LLM judging, judged by file names only, so the judge adds little
  cost and noise; and graders that the REGIUS developer has not read.
- `mv-conveyance-study` was dropped: its public grader was read on 2026-12-25 (allowed, to understand scoring),
  so a REGIUS result there would be biased in REGIUS's favour.

## Matched settings (both arms identical)
| Setting | Value |
|---|---|
| Model | one eligible model, the same string in both arms (H1: `gemini-4-hydrogen`) |
| Tasks | the two above, the same task cache commit (a10b6d1b) |
| Budget | the same gateway cap per run, enforced by the gateway, not by either harness |
| Timeout | the kit's task timeout, unchanged |
| Kit settings | `eval/run.py --trials 1 --attempts 1`, the same kit commit (40357c9) |
| Grading | the kit's own graders, run the same way for both, with no regrading by hand |
| Order | alternate (A, B, B, A), so a provider change mid-experiment affects both arms |
| Reporting | every run reported, including void and zero runs, with cost from the gateway ledger |

Zero-cost preparation still needed for H1: the gateway's chat-completions-to-native translation, with tool calls,
tested against the mock with the unmodified `custom-openai` sample until it runs a task end to end.

## Separate model experiment: Neon vs Hydrogen (M1; not approved, not to be run with H1)
| | |
|---|---|
| Arms | REGIUS + `gemini-4-neon` vs REGIUS + `gemini-4-hydrogen`; same tasks, kit settings, order rule and reporting as above |
| Budget | The same token budget for both arms, which costs Neon twice as much (input $3.00 vs $1.50, output $15.00 vs $7.50 per 1M tokens): $6.50 cap for a Hydrogen run, $13.00 for a Neon run |
| Maximum cost | 2 tasks × 1 run: **$39** ($13 Hydrogen + $26 Neon) |
| Code change first | add Neon's prices to `entry/budget.py`; zero cost, done only if M1 is approved |
| Prior evidence ($0) | ple-bench, 56 hidden tasks, public harnesses: Neon 0.519–0.525 vs Hydrogen 0.430–0.437 (+0.09), at about 2× the cost per task |
| Information | Low. We have no repeated same-task, same-settings runs, so run-to-run variance is unmeasured; on mv-conveyance-study, three REGIUS runs under changing settings scored 0.08–0.13. Two runs cannot resolve a +0.09 difference: that likely takes many paired runs (a rough guess is ≥ 10 per arm, ~$195). M1 at $39 can only catch a gross failure, such as Neon failing or exhausting its budget under REGIUS |
| Recommendation | Do not run M1 for its own sake. Decide the model from the leaderboard and the final-artifact budget (Hydrogen ~$150–230, Neon ~$310–520 for 29 tasks). If Neon is chosen, a single $13 smoke run checks only that it is compatible |

Stop conditions:
- the gateway cap per run;
- the provider balance confirmed by the owner before starting;
- any 402 from the provider ends the experiment (it is not retried);
- a run that ends without a gradeable deliverable is reported as such, not re-run silently.

Before any of this: an **eligible, reliable entry** comes first (owner's 2026-12-25 instruction). Final artifacts
for 29 tasks on the chosen model are the largest cost and the real milestone.
