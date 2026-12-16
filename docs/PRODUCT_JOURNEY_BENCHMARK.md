# Product Journey Benchmark

PawPrint AI, Part 17.3. Research date: 16 December 2026. Evidence tags follow [COMPETITOR_DEEP_RESEARCH.md](COMPETITOR_DEEP_RESEARCH.md): **[V]** verified on the company's public page, **[S]** secondary source, **[A]** our inference, **[U]** unknown.

## What was and was not inspected

- Inspected: public, logged-out pages, help-centre articles, pricing pages, `llms.txt`, and app store listings.
- Not done, on purpose: no real donations or payments, no account creation, no app installs, no logged-in areas. Steps behind those walls are marked **[U]** or described only as far as public documentation goes.
- petfinder.com and petfinder.my blocked automated fetching (HTTP 403). Their journeys come from app store listings and their own public pages found through search.

A hands-on pass (a person on a phone, in Malaysia, with screenshots) is still needed before PawPrint's UX is locked. See "Next research step" at the end.

---

## 1. Waggle: vet-bill crowdfunding

| Step | What the donor sees | Evidence |
|---|---|---|
| Discover a pet in need | Home page section "Meet Pets in Crisis": cards with photo, location, sponsoring rescue and a short story. Seasonal campaigns (2026 Angel Tree, 33 rescues). | [V] |
| Understand the medical situation | Campaign story describes the injury or illness and the treatment needed. | [V] |
| Review the fundraising target | Costs are described, but many featured cards do not show a total goal or progress figure. | [V] |
| Donate | One-time donation; matching grants can "double or triple" a gift. | [V] |
| Explore recurring support | Monthly giving goes to the pooled FurEver Fund, not to one pet. Giving Circle benefits at US$500 in 12 months. | [V] |
| How funds reach the vet | Vet sends an itemised invoice; Waggle verifies the practice and invoice, then pays the hospital directly. Owners never receive cash. If no invoice arrives, donors can choose a refund or redirection to another pet. | [V] |
| After the gift | Donors receive post-treatment updates. | [V] |

**UX patterns worth keeping:** vet-direct payment stated up front; refund-or-redirect choice; pooled monthly fund feeding matching grants; outcome updates.
**Gaps:** missing goal and progress on some cards; no medical evidence visible to donors (verification is behind the scenes); no explanation of what happens if the pet dies before treatment [U].

## 2. PetFundr: animal crowdfunding

| Step | Observation | Evidence |
|---|---|---|
| Land | Three audiences named: rescues, vets, pet parents. "Start your FREE campaign". | [V] |
| Campaign creation | Behind sign-up. | [U] |
| Donate | Stripe or PayPal. | [V] |
| Fees | Linked fee page returned 404. | [V] |

**Pattern:** audience-split landing page. **Gap:** trust and fee information missing at the moment of decision.

## 3. GoFundMe: general crowdfunding (pet category)

| Step | Observation | Evidence |
|---|---|---|
| Start | "$0 to start". Story, photo, goal. AI Smart Fundraising Coach guides creation and sharing (since March 2026). | [V]/[S] |
| Share | Social sharing is the main loop; AI-generated videos and posters. | [S] |
| Donate | Amount plus an optional tip to GoFundMe; transaction fee deducted from the gift. | [V] |
| Trust | Giving Guarantee: misuse leads to refund, at GoFundMe's discretion. | [V] |
| Payout | Money goes to the organiser or beneficiary, not to a vet. | [A, based on the product model] |

**Patterns:** zero-fee headline; guarantee badge at checkout; AI coach for first-time organisers. **Gap for animals:** no medical verification; funds not tied to an invoice.

## 4. Petfinder: adoption discovery

| Step | Observation | Evidence |
|---|---|---|
| Discover | Search by location and species. | [S] |
| Filter | Breed, age, size, gender, care and behaviour, coat length, colour, shelter or rescue. | [S] |
| Review profile | Photos, attributes, description, organisation. | [S] |
| Adoption information | Contact the organisation; each shelter runs its own application. | [S] |
| Retain | Favourites; alerts for new matching pets. Breed guides. | [S] |

**Patterns:** rich, consistent filter vocabulary; saved-search alerts. **Gaps reported in public reviews (not representative):** no reply from shelters, stale listings, location radius not respected.

## 5. PetDesk: pet records and clinic communication

| Step | Observation | Evidence |
|---|---|---|
| Create or access pet information | Owner app linked to a participating clinic; records come from the clinic's practice management system. | [V]/[S] |
| Manage health details | Health records and vaccination history (2019 press). Owner reviews ask for a printable vaccination report. | [S] |
| View appointments | Online booking and requests. | [V] |
| Manage reminders | Automatic reminders from the clinic; two-way texting. | [V] |

**Patterns:** reminders that drive real behaviour; owner self-service. **Gap:** records exist only if the clinic is a customer; owners cannot bring their own.

## 6. 11pets: owner-held pet records

| Step | Observation | Evidence |
|---|---|---|
| Add pet and records | Vaccinations, weight, parasite treatment; medical records in the paid tier. | [V] |
| Reminders | Due-date reminders for treatments and grooming. | [V] |
| Share | Choose data, pet, person and duration. | [V] |

**Pattern:** granular, time-limited sharing. **Gap:** online-only; a reviewer reports data loss in a redesign (one review).

## 7. Donorbox: donation form and donor management

| Step | Observation | Evidence |
|---|---|---|
| Open donation page | Embeddable form or hosted page. | [V] |
| Select amount | Preset amounts; frequency selector. | [V] |
| Complete donation | Cards, wallets, ACH, PayPal, Venmo; crypto and stock on Pro. | [V] |
| Recurring | Recurring upsell after a one-time gift (Pro and above). | [V] |
| Donor management | CRM with static and dynamic segments; QuickDonate donor portal; AI thank-you letters and appeals (Jay·AI). | [V] |

**Patterns:** one-screen form; recurring upsell at the moment of giving; donor self-service portal.

## 8. Classy / GoFundMe Pro

**Patterns:** Intelligent Ask Amounts (suggested amounts personalised per donor), Giving Cart (several causes in one checkout), donor dashboard. [V]

## 9. Givebutter

**Patterns:** optional tip that funds the platform; video thank-you messages; instant payouts for a fee; AI campaign setup with suggested goals; AI-use disclosure. [V]/[S]

## 10. PetFinder.my (Malaysia)

| Step | Observation | Evidence |
|---|---|---|
| Discover | Browse animals for adoption across Malaysia. | [S] |
| Contact | Message the rescuer or shelter. | [S] |
| Post | Rescuers post their own rescued animals. | [S] |
| Lost and found | Report a lost pet; scan lost and found animals nearby. | [S] |

**Pattern:** location-based lost and found. **Gap:** medical fundraising and recurring giving not documented.

## 11. SPCA Selangor (Malaysia)

| Step | Observation | Evidence |
|---|---|---|
| Choose | Adopt, Donate, or report cruelty (link to the Department of Veterinary Services). | [V] |
| Give | Pick a priced gift (e.g. RM30 vaccination, RM120 spay a female cat: older posts) or sponsorship. | [S] |
| Pay | Bank transfer. | [S] |
| Prove | Email or WhatsApp the transfer slip with name, phone, email and address. | [S] |
| Receipt | Official tax-exempt receipt by post within three weeks. | [S] |

**Pattern:** concrete priced gifts. **Gap:** manual proof-of-payment step and slow receipts.

---

## Cross-platform UX pattern catalogue

| # | Pattern | Seen at | Adopt in PawPrint? | How PawPrint does it differently |
|---|---|---|---|---|
| 1 | Pay the vet, not the owner | Waggle, PetFundr (vet accounts) | Yes, core | Malaysia vet registry check (Malaysian Veterinary Council registration) plus invoice upload; donor sees a redacted invoice. |
| 2 | Refund or redirect if the invoice never arrives | Waggle | Yes | Donor picks the fallback at checkout, not after the fact. |
| 3 | Pooled monthly fund feeding matches | Waggle | Yes | Monthly donors choose a cause (cats, dogs, a shelter, emergencies) and see each match they triggered. |
| 4 | Concrete priced gifts | SPCA Selangor | Yes | Prices come from partner clinics' real quotes, refreshed, never invented. |
| 5 | Guarantee badge at checkout | GoFundMe | Yes | Written PawPrint guarantee, bilingual. |
| 6 | AI coach for organisers | GoFundMe, Givebutter, Donorbox | Yes | Bilingual (EN and BM), checks claims against uploaded records, flags exaggeration. |
| 7 | Suggested ask amounts | GoFundMe Pro, Givebutter | Yes, carefully | Suggestions never anchor above a donor's own past range; no pre-ticked tip. |
| 8 | Recurring upsell after one-time gift | Donorbox | Yes | One gentle offer, easy to decline, never repeated in the same session. |
| 9 | Donor self-service portal | Donorbox | Yes | Includes instant e-receipt, LHDN 44(6) reference where the shelter is approved. |
| 10 | Rich adoption filters and saved alerts | Petfinder | Yes | Listing freshness and shelter response time shown on each card. |
| 11 | Lost and found by location | PetFinder.my | Partner | Link to or integrate with PetFinder.my rather than duplicate. |
| 12 | Granular, time-limited record sharing | 11pets | Yes | A pet's record can be attached to a campaign as evidence, with consent. |
| 13 | Clinic reminders | PetDesk | Later | Owner-set reminders first; clinic integration after pilot. |
| 14 | Optional platform tip | GoFundMe, Givebutter | Only at 0% default | Default is zero; tip is a separate, labelled choice. |
| 15 | Outcome updates after treatment | Waggle | Yes, mandatory | Campaign cannot close without an outcome update (or a recorded reason). |

## Next research step

Run a moderated hands-on pass with five to eight Malaysian users (donors, rescuers, an SPCA-type shelter staffer) on: Waggle, GoFundMe, PetFinder.my and a local FPX donation. Record time to donate, drop-off points and trust questions. That gives PawPrint real baseline numbers to beat instead of assumptions.
