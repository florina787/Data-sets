# REGIUS — Model Selection (Gate 0): BLOCKED

Status: **no comparison has been run.** The final entry must declare one eligible `google-cloud/<id>`
Gemini model, chosen from measured development results. Paid model calls need the owner's approval, and
the Gemini key's project currently answers 402 (prepaid balance $0). The Google Cloud Welcome credit can't
fund Gemini through either AI Studio or Vertex AI (see `COST_AND_BILLING.md`).

## Candidates (eligibility per kit `40357c9`)

| Model | Eligible (kit) | Local access test, 2026-12-23 | AI Studio price in/out per 1M | Thinking levels |
|---|---|---|---|---|
| Gemini 4 Neon | yes | 429 on free tier (no free quota) | not checked | low–xhigh (default xhigh) |
| Gemini 4 Carbon | yes | 429 on free tier (no free quota) | not checked | low–high |
| Gemini 4 Argon | yes | 404 "no longer available to new users" on AI Studio | not checked | low–high |
| Gemini 4 Hydrogen | yes | worked on free tier (20 requests/day); smoke run 0.000 (quota) | $1.50 / $7.50 | low–xhigh (default xhigh) |
| Gemini 3.8 Flash | yes | worked, then 503 high demand | not checked | high |
| Gemini Helium | yes (new); not in Kaggle's count of 8 (U2) | not tested | not checked | minimal–xhigh |

## Plan once spending is approved (cheapest informative order)

1. One checks-graded task per discipline (4 tasks) × 2 candidates × 1 run, REGIUS harness, with a hard cap
   per run. Estimated $2–8 per task on Hydrogen (`COST_AND_BILLING.md`), so about $16–64 per candidate.
2. Measure score, cost, runtime, tokens, deliverable completeness and failure category per task.
3. Extend the leading candidate to all 12 checks-graded tasks; the 17 judge-graded tasks also need a judge
   endpoint.
4. Choose on measured score per dollar, and check the Stage 2 cost on Vertex Model Garden pricing.
