# Product Roadmap

PawPrint AI, Part 17.8. Drafted 16 December 2026 from the Part 17 benchmark. It must stay consistent with the Part 16 growth plan and its feature-to-outcome matrix; where the two disagree, Part 16 wins and this file is updated.

Each item is tagged with its Part 16 growth outcome: **Acquire, Activate, Convert, Retain, Refer, Monetize, Impact**. Row numbers in brackets refer to [FEATURE_GAP_MATRIX.md](FEATURE_GAP_MATRIX.md); differentiator ranks refer to [COMPETITIVE_DIFFERENTIATION.md](COMPETITIVE_DIFFERENTIATION.md).

## Gate rule (from Part 17)

No additional premium feature (Plus tier extras, sponsor dashboards beyond the basics, recommendations, challenges) starts until every **Phase 1** item below is implemented **and** passes its acceptance test. Phase 1 is the "mandatory competition requirements": the trust and giving basics that every serious competitor already has, plus the Malaysian trust layer that none of them has.

## Phase 0: Research and foundations (now)

| Item | Outcome | Exit criterion |
|---|---|---|
| Part 17 benchmark docs (this set) | — | Reviewed by Florina |
| Malaysian user research: survey (EN/BM, n ≥ 400) and 10–15 interviews | Activate, Convert | Baseline metrics replace US benchmarks in these docs |
| Hands-on journey pass on Waggle, GoFundMe, PetFinder.my and a local FPX donation | Convert | Time-to-donate and drop-off points recorded |
| Legal form and 44(6) path decided; PDPA review | Monetize, Impact | Written decision |
| Pilot partners: 2–3 shelters, 5–10 clinics in Klang Valley | Acquire | Signed letters of intent |
| PetFinder.my partnership conversation | Acquire | Outcome recorded |

## Phase 1: Trustworthy giving MVP (mandatory, gated)

| Item | Matrix row | Outcome | Acceptance test |
|---|---|---|---|
| Verified organisations and clinics (ROS/SSM, Malaysian Veterinary Council register) | 1, 4 | Convert, Impact | 100% of live campaigns linked to a verified organisation or clinic; manual audit of 20 random campaigns finds no unverified payee |
| Vet-direct disbursement with invoice verification | 1 | Convert, Impact | No campaign funds paid to an individual; every payout has an invoice on file |
| Refund-or-redirect choice at checkout and PawPrint Guarantee (EN/BM) | 2, 3 | Convert | Choice recorded on 100% of medical-campaign gifts; guarantee page live in both languages |
| Campaign review queue with duplicate-image check | 4 | Impact | Seeded duplicate and edited test images are flagged; no campaign goes live without human approval |
| FPX, DuitNow QR and card payments with instant e-receipts | 5 | Convert | Donation completes on mobile in under 2 minutes in moderated tests; e-receipt arrives within 1 minute |
| 44(6) receipt wording only for LHDN-verified shelters | 5 | Impact | Receipt template blocks 44(6) wording unless approval reference is stored |
| Grounded bilingual AI campaign writer (Qwen), AI-labelled, human-approved | 13 | Activate | Evaluation set: no medical claim in output that is absent from the uploaded records; BM output reviewed by a native speaker |
| Monthly giving to a shelter or cause, one-click cancel | 6 | Retain, Monetize | Cancel takes one action from the donor portal; no pre-ticked recurring box |
| Mandatory outcome update before a campaign closes | 16 | Retain, Impact | Campaign cannot be closed in the system without an outcome or a recorded reason |
| Accessibility and language | — | Activate | WCAG 2.2 AA audit of all Phase 1 flows; every screen available in EN and BM |
| Anonymous browsing of campaigns and animals | — | Acquire | All discovery pages work without an account (Part 16) |

## Phase 2: Launch features

| Item | Matrix row | Outcome |
|---|---|---|
| Sponsor match pools with visible multiplier | 7 | Convert, Monetize |
| Animal discovery with freshness and response-time signals; EN/BM natural-language search | 8, 9 | Acquire |
| Digital pet profile and owner-held records; consented attachment to campaigns | 10 | Activate, Retain |
| Owner reminders | 11 | Retain |
| Shelter-lite donor CRM with PDPA consent records | 12 | Retain, Monetize |
| Honest suggested ask amounts tied to priced items | 14 | Convert |
| Campaign health panel with AI next-step suggestions | 15 | Convert |
| Sponsor dashboard: verified spend and outcomes | 19 | Monetize, Impact |
| Share links with attribution (no incentives that pressure friends) | — | Refer |

## Phase 3: Intelligence and community (after enough real data)

ML items start only when PawPrint has enough consented, real data; no model is trained on fabricated data (Part 16).

| Item | Matrix row | Outcome | Data prerequisite |
|---|---|---|---|
| Invoice anomaly scoring | 1 | Impact | 6+ months of verified invoices |
| Fraud risk model for the review queue | 4 | Impact | A labelled set of confirmed fraud and genuine cases |
| Recurring-donor churn model | 6 | Retain | 6+ months of recurring history |
| Opt-in, explained recommendations with fairness reporting | 17 | Acquire, Convert | Consented interaction data; fairness metrics defined |
| Campaign pace forecast | 15 | Convert | Several hundred closed campaigns |
| Community challenges with verified engagement | 18, 20 | Refer, Retain | Sponsor demand confirmed in interviews |
| Clinic integration for records and reminders | 11 | Retain | Clinic partner willing to pilot |

## Metrics per outcome

| Outcome | Primary metric | Baseline source |
|---|---|---|
| Acquire | Unique visitors from partner and organic channels | Pilot |
| Activate | % of new organisers who publish a verified campaign within 7 days | Pilot |
| Convert | Visitor-to-donor rate on campaign pages; time to donate | Hands-on pass, pilot |
| Retain | 12-month donor retention; recurring share of revenue | Benchmark: US 43.3% overall, 78–80% recurring |
| Refer | Donations from shared links | Pilot |
| Monetize | Platform revenue / operating cost | Cost model |
| Impact | Ringgit paid to verified clinics; animals treated with outcome reported | Pilot |

## Dependencies on other work

- **Part 16 growth plan and feature-to-outcome matrix** (separate thread): confirm the outcome tags above match it.
- **Repository audit (Phase 0)**: decide where PawPrint code lives in the repository before Phase 1 starts.
