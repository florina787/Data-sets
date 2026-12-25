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

Tasks: `mv-conveyance-study` (electrical, checks) and `heat-rejection-life-cycle-cost` (mechanical, checks).
We have prior REGIUS runs on both, and both are graded by checks, so no paid judge call is needed.

Stop conditions:
- the gateway cap per run;
- the provider balance confirmed by the owner before starting;
- any 402 from the provider ends the experiment (it is not retried);
- a run that ends without a gradeable deliverable is reported as such, not re-run silently.

Before any of this: an **eligible, reliable entry** comes first (owner's 2026-12-25 instruction). Final artifacts
for 29 tasks on the chosen model are the largest cost and the real milestone.
