# Pricing and Revenue Benchmark

PawPrint AI, Part 17 (pricing, revenue and donation models). Research date: 16 December 2026.

Prices are as published on the research date, in the competitor's currency. They change; re-check before quoting externally. Tags: **[V]** verified on the company's own page, **[S]** secondary source, **[U]** not published.

## 1. Fee comparison

| Platform | Platform fee | Payment processing | Subscription | Donor tip | Payout | Tag |
|---|---|---|---|---|---|---|
| Waggle | 0% from campaign funds | Not stated | None | None stated | Paid to the vet after invoice verification | [V] |
| PetFundr | "Free" to start; fee page 404 | Stripe / PayPal | [U] | [U] | Vets: funds "go directly to your account"; no hold until goal | [V]/[S] |
| GoFundMe | 0% | US individual 2.9% + $0.30; US charity 2.2% + $0.30; UK individual 2.9% + £0.25; EU 2.9% + €0.25 | None | Optional | To organiser/beneficiary | [V] |
| GoFundMe Pro (Classy) | Per-donation transaction fee (rate not public) | Included in fee | Annual upfront, custom | — | To nonprofit | [V] |
| Donorbox Standard | 2.95% (3.95% events, memberships, P2P supporters) | Stripe US cards 2.2% + 30¢; ACH 0.8% cap $5; PayPal 1.99% + 49¢ | $0 | Donor can cover fees | To nonprofit | [V] |
| Donorbox Pro | 1.75% (2% events etc.) | Same | $150/month | — | — | [V] |
| Donorbox Premium | 1.6% (2%) | Same | Contact sales | — | — | [V] |
| Givebutter | 0% with tips on; 3% with tips off | Cards 2.9% + 30¢; ACH 1.9% + 30¢; covered by Givebutter when tips on (eligible) | $0; Plus from $29/month | Optional | Free standard; instant 1.75% | [V] |
| PetDesk | n/a (B2B SaaS) | Clinic deposits | Clinic subscription, not public (Capterra: from $249) | — | — | [V]/[S] |
| 11pets | n/a | App store | In-app purchases ($1.99, $17.99 listed) | — | — | [S] |
| Petfinder | Free to adopters and shelters | — | — | — | — | [S] |
| PetFinder.my | Free to browse | [U] | [U] | — | — | [S] |
| SPCA Selangor | n/a (charity) | Bank transfer | — | — | — | [S] |

### Malaysian payment rails (for PawPrint's own cost base)

| Provider | FPX | Cards | Wallet / DuitNow | Fixed fees | Tag |
|---|---|---|---|---|---|
| ToyyibPay | RM0 per B2C FPX for qualifying non-profits; RM1.00 standard | 1.5% local, 3.5% foreign | — | RM100 onboarding, RM100/year | [V] |
| Billplz | RM1.25 (Basic); RM0.75 (Standard, RM999/year); + 8% SST | — | 1.5% | — | [S] (competitor's comparison) |
| HitPay | 1.8% + RM0.40 | — | DuitNow QR 1.2% | — | [S] |
| Fiuu | 1.0% (min RM1.20) | — | — | — | [S] |

## 2. Revenue model patterns

| Model | Who uses it | How it works | Fit for PawPrint |
|---|---|---|---|
| Donor tips | GoFundMe, Givebutter | Donor optionally adds money for the platform | Allowed only at RM0 default, clearly separate from the gift (Part 16: no dark patterns) |
| % platform fee | Donorbox, Givebutter (tips off) | Fee on each donation | Possible for organisations on paid tiers; not on individual medical campaigns |
| Tiered SaaS | Donorbox, Givebutter Plus, GoFundMe Pro | Monthly fee lowers % fee and adds CRM, AI, analytics | Good fit for shelters that grow |
| B2B SaaS to clinics | PetDesk | Clinics pay; owner app free | Not the core; clinic integration later |
| Foundation funding and sponsors | Waggle | Sponsors, grants, own fundraising | Good fit for sponsor match pools |
| Merchandise | Waggle (15% of shop sales) | Shop proceeds support the platform | Low priority |
| Freemium consumer app | 11pets | Pay to unlock features | Keep pet records free; avoid paywalling health data |

## 3. Proposed PawPrint pricing hypothesis (to test, not final)

| Customer | Price | Rationale |
|---|---|---|
| Individual medical campaign (owner) | **0% platform fee**; payment processing passed through at cost; vet-direct payout | Matches Waggle and GoFundMe; cost must not be a barrier for owners in hardship (PO1–PO2) |
| Donor | Free. Optional platform contribution, **default RM0** | Sustains the platform without dark patterns |
| Verified shelter, Free tier | 0% platform fee on first RM X per year (to be set after cost modelling); instant e-receipts; basic CRM | Win the long tail of small shelters |
| Verified shelter, Plus tier | Monthly fee in the range of Givebutter Plus/Donorbox Pro equivalents adjusted for Malaysian budgets; advanced CRM, campaign intelligence, AI writing quota | Mirrors tiered SaaS pattern |
| Corporate sponsor | Annual sponsorship package: match pool management, verified-spend dashboard, employee challenges, brand-safe placement | Sponsors fund the platform and the matches (SP1–SP6) |
| Clinic partner | Free to join and receive payouts | Same as Waggle; clinics are the trust anchor |

**Open questions before pricing is fixed:** PawPrint's legal form (company vs. society vs. foundation) decides whether it can take platform fees and whether it can hold LHDN 44(6) status; processing cost per FPX donation at expected volumes; AI inference cost per campaign (Qwen hosting).

## 4. Donation model benchmark

| Element | Best observed | PawPrint choice |
|---|---|---|
| One-time gift | All | Yes |
| Recurring | Donorbox (upsell), Waggle (pooled fund), Givebutter | Monthly per shelter/cause; one gentle upsell; one-click cancel |
| Matching | Waggle sponsor matches | Sponsor match pools with visible multiplier |
| Priced gifts | SPCA Selangor (RM30 vaccination, older post) | Priced items from partner clinics' current quotes |
| Refund protection | GoFundMe Guarantee, Waggle refund-or-redirect | Written guarantee; donor picks fallback at checkout |
| Tax receipts | SPCA (posted, ~3 weeks) | Instant e-receipt; 44(6) wording only where approval is verified |

## 5. Benchmarks for success metrics

| Metric | Benchmark | Source |
|---|---|---|
| Overall donor retention | 43.3% (US, 2025) | FEP Q4 2025 via AFP |
| New-donor retention | ~18.9% | FEP via Bloomerang (verify at source) |
| Recurring donor retention | 78–80% | Neon One 2026 |
| One-time donor retention | ~32% | Neon One 2026 |
| Campaign success | ~85% average (Waggle, company claim); 10% of sampled US medical GoFundMe campaigns reached goal (2017 study) | waggle.org/llms.txt; Berliner and Kenworthy |

These are US benchmarks. PawPrint should set Malaysian baselines in its first pilot rather than assume them.

## Sources

https://www.gofundme.com/pricing ; https://pro.gofundme.com/c/pricing/ ; https://donorbox.org/pricing ; https://givebutter.com/pricing ; https://www.waggle.org/llms.txt ; https://petfundr.com/ ; https://www.capterra.com/p/166086/PetDesk/reviews/ ; https://apps.apple.com/app/id1232470530 ; https://www.toyyibpay.com/toyyibpay/pricing-plans ; https://hitpayapp.com/hitpay-vs-billplz ; https://hitpayapp.com/my/blog/billplz-vs-curlec-vs-fiuu ; https://afpglobal.org/news/fundraising-effectiveness-project-reports-strongest-revenue-growth-five-years-even-fewer ; https://neonone.com/resources/blog/recurring-giving-statistics/ ; https://www.washington.edu/news/2017/03/13/crowdfunding-for-medical-bills-a-band-aid-not-a-cure-all-uw-study-finds/
