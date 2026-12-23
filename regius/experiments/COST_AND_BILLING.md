# REGIUS — Cost and Billing Analysis (Gemini API)

Prepared 2026-12-23. Read-only: no billing setting was changed, and no paid request was made. Prices and
billing rules come from the Gemini API docs (aistudio.google.com/docs/billing, /pricing, /rate-limits,
read 2026-12-23) and must be rechecked before any spend decision.

## 1. Billing facts that decide the plan (official docs)

| Question | Answer from the docs |
|---|---|
| Can Google Cloud free-trial credit pay for Gemini API calls? | **No.** "Starting March 2026, Gemini API usage costs are specifically excluded from the $300 Google Cloud Free Trial program." Welcome credit on accounts opened after March 2, 2026 also can't be used. |
| How do you leave the free tier? | Link a billing account and **prepay** (minimum usually $5). A free-trial billing account is an ineligible type. |
| Tier 1 limits | Tier 1 tier cap $250. Spend-based rate limit $10 per rolling 10 minutes. Per-model RPM/TPM/RPD for Gemini Hydrogen are **not published** on the rate-limit page; AI Studio shows them per project. |
| Spend caps | The prepaid balance itself (auto-reload can be switched off). A per-project monthly spend cap exists but is marked experimental. Billing data in AI Studio can lag about 10 minutes. |
| Free tier and data use | Free-tier usage "Used to improve products: Yes"; paid tier: "No". This matters for sending competition data. |
| Does upgrading end the Cloud free trial? | Not stated on the Gemini billing page. **Unverified.** |

## 2. Measured free-tier quota (2026-12-23, from the API's own 429 answer)

`generate_content_free_tier_requests`, limit **20 requests per day per project per model** for Gemini 4
Hydrogen (quota id `GenerateRequestsPerDayPerProjectPerModel-FreeTier`). It resets at midnight Pacific. The
smoke run used all 20 in about 10 minutes.

## 3. Gemini 4 Hydrogen prices (paid tier, USD per 1M tokens)

| Input | Output (incl. thinking) | Cached input (implicit) | Batch/Flex in / out |
|---|---|---|---|
| 1.50 | 7.50 | 0.075 | 0.75 / 3.75 |

From 2027-01-12, cache writes on Gemini 4 models cost 1.25× the input rate. REGIUS's budget guard charges
all uncached input at 1.25× from now on, to stay conservative.

## 4. Cost of one complete task (estimate, not a measurement)

Measured basis: the 20-call smoke run used 322,394 input tokens (79% cached) and 8,443 output tokens.
**At paid rates that is $0.21** with the conservative factor ($0.18 without it).

A complete task runs much longer: the task instruction itself asks for a first complete deliverable
"within your first ~100 steps", followed by iteration, inside a 6-hour limit. Context grows with every
call, so cost grows faster than linearly. An offline replay of the smoke run's real tool-result sizes,
scaled by about 1.5× to match measured token counts, and assuming about 1,500 output tokens per call:

| Model calls | Before the token reductions | After the token reductions |
|---|---|---|
| 100 | ≈ $2.5 | ≈ $2.0 |
| 200 | ≈ $6.5 | ≈ $4.5 |
| 300 | ≈ $12 | ≈ $7.5 |

The output-token rate is the largest uncertainty: the smoke run averaged 422 tokens per call while only
reading, and writing deliverables will produce more. **Expect roughly $2–8 for one complete task** until a
paid run measures it.

## 5. Token reductions implemented (unit-tested; the saving is not yet measured on a paid run)

Where the 322k input tokens came from: tool results were 128k characters, and six command outputs from
calls 18–23 were 81k of those. Each result is re-sent on every later call.

1. **Tool-result cap lowered from 20,000 to 12,000 characters** (`REGIUS_RESULT_CHARS`), with a prompt rule
   to read large files with targeted commands.
2. **Batched collapsing of old tool results:** every 12 calls (`REGIUS_MASK_EVERY`), results older than the
   newest 6 tool turns shrink to 600 characters. Collapsing in batches keeps the conversation prefix
   unchanged in between, so implicit caching keeps working.
3. **Notes file as memory:** the model records findings in `/tmp/regius/notes.md`, so collapsed results
   don't have to be re-read.

Replay result: input tokens drop **60% at 100 calls and 70% at 300 calls**; total cost drops 10–35%, because
cached input was already cheap and output dominates. Risk to measure: collapsed evidence may cost extra
re-reads, which could offset part of the saving.

## 6. Cost guard for paid runs (implemented, unit-tested)

Two independent layers:

| Layer | Where | Behaviour |
|---|---|---|
| Harness | `entry/serve.py` + `entry/budget.py`, `REGIUS_BUDGET_USD` | Before each call, reserves the worst case (whole prompt uncached at 1.25×, full output allowance) and shrinks `maxOutputTokens` to fit. At 60% spent: PROTECT mode (finish and verify deliverables). At 85%: final summary. Refuses any call whose worst case doesn't fit. A model with no known price can't run under a budget. |
| Gateway (local runs) | `tools/gemini_gateway.py --budget-usd N --ledger FILE` | Hard cap outside the harness. Reserves each request's worst case from its body before forwarding and refuses with 429 if it doesn't fit. Persistent ledger (token counts and costs only), so the cap survives restarts. |
| Google | Prepaid balance with auto-reload off | Google stops serving when the prepaid balance is used up. |

Planned first paid smoke test: one checks-graded task; gateway `--budget-usd 5`; harness
`REGIUS_BUDGET_USD=4.5`, so the harness wraps up before the gateway's backstop is reached. Because of the
1.25× factor and worst-case reservations, real spend should land below the ledger figure.

## 7. Pre-model deliverable preparation (implemented, unit-tested)

Before the first model call, the harness reads the deliverable paths named in the task instruction,
creates their folders, checks that they are writable, and tells the model which paths it must create. The
skeleton check now runs after 3 model calls instead of 6, and repeats every 5 calls (up to 3 reminders)
until every named file exists.

The harness does **not** write deliverable content itself. A placeholder that the harness wrote would carry
no engineering result, would score nothing, and could be mistaken for a real deliverable. The first real
version is the model's job, and the skeleton check enforces when it happens.
