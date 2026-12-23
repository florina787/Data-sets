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

## 8. Billing decision (owner, 2026-12-23) and verified status

- **Verified (owner's billing console).** The billing account is Paid. A Welcome credit of $427.17 runs
  from 2026-12-22 to 2027-03-07, scope "Certain usage, subject to Free Trial terms". It excludes the Gemini
  API (AI Studio), and excludes Gemini on Vertex AI for trials started or upgraded on or after
  2026-11-16. **The credit cannot fund any Gemini route.**
- **Verified (API answer).** Every model now returns 402 "prepayment credits are depleted": a Prepay
  plan with a $0 balance.
- **Owner's rules.** No prepaid Gemini purchase, no payment method, no auto-reload, no paid requests, no
  attempt to bypass billing, no large runs. All spending needs explicit approval.
- Consequence: Gate 0 (model selection) and every scored experiment are **blocked**. All work since then is
  zero-cost: unit tests, the mock model, and the official kit pointed at the mock.

## 9. Budget-guard audit (2026-12-23, offline)

| Property | Harness (`entry/budget.py`, `serve.py`) | Local gateway (`tools/gemini_gateway.py`) | Evidence |
|---|---|---|---|
| Worst-case reservation before a call | output capped to what the remaining budget affords; refuses below the minimum | prompt (pessimistic 2 characters/token) + `maxOutputTokens` reserved; **402** before any upstream byte when it would exceed the limit (402 is not retried; 429 was, for ~10 minutes) | tests `test_budget*`, `test_budget_refusal_happens_before_any_upstream_call` |
| Unknown outcome (timeout, dropped connection) | charged at worst case (`charge_unknown`) | worst case kept when usage is missing or the stream is incomplete | `test_in_flight…`, `test_client_disconnect_still_settles` |
| HTTP error answers | not charged (Google does not bill errors) | not charged | `test_upstream_error_is_not_billed` |
| Cancellation | per-process tally; ends with `done` | a client disconnect keeps reading upstream and settles | official `kit check --cancel-test`: PASS |
| Restart persistence | **none** (one process per task); the gateway is the persistent backstop | pending reservations written before forwarding; on restart they are charged at worst case | `test_in_flight_call_survives_gateway_crash` |
| Spend-log integrity | n/a | fsync + atomic replace; an unreadable ledger refuses to start; token counts only, no content or keys | `test_unreadable_ledger_refuses_to_start` |
| Unpriced model | refuses a budget | refuses under a budget | `test_unpriced*` |

| Estimate too low (actual > reserved) | n/a | the real cost is charged; the excess is recorded as `over_reservation_usd`. The limit can be exceeded only by that excess on calls in flight (one at a time in a sequential run) | `test_overshoot_beyond_reservation_is_recorded` |
| Repeated calls | refused once the cap is reached | 40 consecutive calls: stops for good, spent ≤ limit | `test_many_calls_never_exceed_the_cap`, `test_budget_refusal_402_is_not_retried` |
| Paths around the gateway | n/a | task and serve containers get no key (403 from a container, 2026-12-23); only the gateway's requests carry it | manual check |

Absolute ceiling: the Gemini prepaid balance itself. At $0 every request answered 402 (observed
2026-12-23), with no payment method used for overage and no auto-reload.

Limitation: on the real Stage 2 evaluator the budget is not ours to enforce. These guards protect the
owner's own development spend only.
