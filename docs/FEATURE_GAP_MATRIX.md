# Feature Gap Matrix

PawPrint AI, Part 17.4 and 17.5. Research date: 16 December 2026.

Built from [COMPETITOR_DEEP_RESEARCH.md](COMPETITOR_DEEP_RESEARCH.md), [PRODUCT_JOURNEY_BENCHMARK.md](PRODUCT_JOURNEY_BENCHMARK.md) and [CUSTOMER_PAIN_POINTS.md](CUSTOMER_PAIN_POINTS.md). Pain point codes (PO, D, R, S, SP) refer to the pain points document.

**Scales.** Effort: S (under 2 weeks for one engineer), M (2–6 weeks), L (over 6 weeks). Priority: P0 (needed for a trustworthy pilot), P1 (needed for launch), P2 (after launch). Revenue/fundraising impact is a qualitative estimate, not a forecast; no number here is a measured uplift.

**ML vs LLM.** "ML" means a trained predictive or ranking model on PawPrint's own consented data. "LLM" means the Qwen-powered language model (per Part 16). Where no real training data exists yet, the ML column says so: PawPrint does not train on fabricated data.

## Matrix

| # | Competitor | Feature | Customer segment | Customer problem | Existing implementation | PAWPRINT equivalent | Proposed improvement | ML contribution | LLM contribution | Revenue/fundraising impact | Effort | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Waggle | Vet-direct payment | Donors, owners, vets | Donors fear money is misused (D1–D3) | Waggle verifies invoice and pays the vet; US/Canada only | Vet-direct disbursement | Check the vet against the Malaysian Veterinary Council register; show donors a redacted invoice and payment date | Anomaly score on invoice amounts vs. clinic history (after 6+ months of data) | Extract line items from uploaded invoices (EN/BM) for staff review | High: trust is the main barrier in Malaysia | M | P0 |
| 2 | Waggle | Refund or redirect fallback | Donors | Money stuck if treatment does not happen | Offered after the fact | Fallback chosen at checkout | Donor picks refund, redirect to same shelter, or general fund before paying | None | Plain-language explanation in donor's language | Medium | S | P0 |
| 3 | GoFundMe | Giving Guarantee | Donors | Fear of fraud | Refund at platform discretion, 1-year window (2024 terms) | PawPrint Guarantee | Published, bilingual, with clear criteria and response time | None | Draft bilingual policy text for legal review | High | S | P0 |
| 4 | — (gap) | Campaign verification and fraud prevention | Donors, sponsors | Fake rescues, doctored photos, duplicate campaigns (D1, D5) | None of the 11 publicly document image or duplicate checks | Verified campaign pipeline | Organisation identity (ROS/SSM), vet record, image duplicate and edit checks, human review before going live | Perceptual-hash duplicate detection; image tamper signals; risk score for review queue (rules first, model once labelled cases exist) | Consistency check between story, invoice and records; flags exaggeration | High | L | P0 |
| 5 | SPCA Selangor | Donations by bank transfer | Donors, shelters | Manual proof-of-payment and 3-week posted receipts (D6, S5) | Email or WhatsApp the slip | Native FPX, DuitNow QR and card | Instant e-receipt; 44(6) receipt only where LHDN approval is verified | None | Receipt and thank-you text in EN/BM | High: removes drop-off | M | P0 |
| 6 | Donorbox | Recurring donations with upsell | Donors | One-time donors rarely return (D8) | Upsell after one-time gift on Pro | Monthly giving | Monthly support for a shelter, a cause, or an emergency fund; one gentle offer; one-click cancel | Churn-risk model once recurring data exists | Personal monthly impact note | High: recurring retention 78–80% vs ~32% (D9) | M | P0 |
| 7 | Waggle | Pooled monthly fund with matching | Donors, sponsors | Single campaigns fail to reach goal (PO5) | FurEver Fund feeds matches | Sponsor match pool | Sponsors fund a pool; donors see "your RM50 became RM100" | Allocation suggestions by urgency and gap (rules first) | Explain each match to donor | High | M | P1 |
| 8 | Petfinder | Adoption search and filters | Adopters | Stale listings, no replies (S4, R5) | Rich filters, saved alerts | Animal discovery | Show listing freshness and shelter response time on each card; auto-expire stale listings | Ranking that includes freshness and response signals; fairness checks so small shelters are not buried | Natural-language search in EN/BM ("calm cat for flat in PJ") | Medium: discovery feeds donations | M | P1 |
| 9 | PetFinder.my | Malaysian adoption and lost & found | Adopters, owners | Supply already lives there | 200k+ animals featured | Partner integration | Link or feed with PetFinder.my rather than duplicate | None | None | Medium (acquisition) | S (partnership) | P1 |
| 10 | 11pets | Pet care records with granular sharing | Owners | Records scattered, locked in clinics (PO6) | Paid medical records, timed sharing | Digital pet profile and care records | Owner-held records with export; attach to a campaign as evidence, with consent | None at first | Summarise a vet letter into a plain-language health summary (marked as AI, not advice) | Medium: makes medical campaigns verifiable | M | P1 |
| 11 | PetDesk | Reminders | Owners | Missed vaccinations | Clinic-driven reminders | Owner-set reminders | Owner sets reminders; clinic integration later | None | Reminder text in owner's language | Low direct, high retention | S | P1 |
| 12 | Donorbox, Givebutter | Donor CRM | Shelters, rescuers | Small groups have no CRM | Full CRMs, US-focused | Donor CRM for Malaysian shelters | Segments, giving history, receipts, consent records (PDPA) | Lapse prediction once history exists | Draft thank-you and update messages | High for shelters | L | P1 |
| 13 | GoFundMe, Givebutter, Donorbox | AI campaign writing | Rescuers, owners | Campaigns need good writing (R3) | AI coach, Jay·AI, Givebutter Magic | AI campaign writer | Bilingual; grounded in uploaded records; refuses invented medical claims; labels AI text | None | Core | High | M | P0 |
| 14 | GoFundMe Pro, Givebutter | Suggested ask amounts | Donors | Donors unsure what to give | Intelligent Ask Amounts; AI suggested goals | Honest ask amounts | Amounts tied to real priced items (e.g. one vaccination); no anchoring above donor's history | Simple model after enough donations; until then, priced-item rules | Explain what each amount buys | Medium | S | P1 |
| 15 | GoFundMe Pro | Campaign intelligence | Rescuers, shelters | Not knowing why a campaign stalls | Predictive donor behaviour (enterprise) | Campaign health panel | Shows pace vs. goal, share sources, missing elements (photo, update) | Pace forecast once enough campaigns close | Suggests next action and drafts the update | High | M | P1 |
| 16 | Waggle | Outcome updates | Donors | Never learn what happened | Post-treatment updates | Transparent impact reporting | Campaign cannot close without an outcome update; donor impact page | None | Draft the outcome update from vet notes | High (retention) | S | P0 |
| 17 | — (gap) | Personalised recommendations | Donors | Too many appeals, no relevance | None of the 11 document donor-side recommendations | Recommendations | Opt-in; explains why each animal is shown; fairness monitoring (D10) | Recommender trained only on consented interaction data; cold start uses rules | Explanation text | Medium | M | P2 |
| 18 | Donorbox, Givebutter | Peer-to-peer and team pages | Donors, sponsors | Sponsors want employee engagement (SP6) | P2P pages | Community challenges | Team challenges (e.g. "walk 100 km for Selangor cats"), verified by activity or donation, not by likes | Anti-gaming checks | Challenge copy | Medium | M | P2 |
| 19 | Waggle, SPCA | Sponsor recognition | Sponsors | Need visible, brand-safe recognition (SP1, SP4) | Sponsor lists, named kennels | Sponsor matching and reporting | Sponsor dashboard with verified spend and outcomes | Sponsor-to-campaign matching by stated interests (rules first) | Sponsor report drafting | High (revenue) | M | P1 |
| 20 | — (gap) | Verified engagement | Sponsors, donors | Likes and shares are easy to fake | Not documented by the 11 | Verified engagement | Count only verified actions (donation, volunteer check-in, adoption) | Bot and duplicate-account detection | None | Medium | M | P2 |

## Coverage of Part 17.5 required capabilities

| # | Required capability | Matrix rows |
|---|---|---|
| 1 | Animal discovery | 8, 9 |
| 2 | Digital pet profiles | 10 |
| 3 | Pet care records | 10, 11 |
| 4 | Rescue crowdfunding | 4, 13, 15 |
| 5 | Medical fundraising | 1, 2, 10 |
| 6 | Donation management | 5, 12 |
| 7 | Recurring donations | 6 |
| 8 | Donor CRM | 12 |
| 9 | Campaign intelligence | 15 |
| 10 | Sponsor matching | 7, 19 |
| 11 | Community challenges | 18 |
| 12 | Verified engagement | 20 |
| 13 | Fraud prevention | 1, 3, 4 |
| 14 | AI campaign writing | 13 |
| 15 | Personalised recommendations | 17 |
| 16 | Transparent impact reporting | 16, 19 |

## Not copied, on purpose

- **Pre-selected platform tips** (seen as a general sector pattern): conflicts with Part 16's no-dark-patterns rule. Any tip defaults to RM0.
- **Clinic-side SaaS (PetDesk model)**: different business; PawPrint integrates with clinics instead of selling them practice software.
- **Duplicating PetFinder.my's adoption supply**: partner first.
