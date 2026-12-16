# Competitor Deep Research

PawPrint AI, Part 17.1 and 17.2. Research date: 16 December 2026.

## Method and evidence rules

- Sources are public only: official websites, pricing pages, help centres, `llms.txt` files, app store listings, press releases, Wikipedia and news coverage. No login was used, no private account was opened, and no login wall was bypassed.
- Two sites (petfinder.com and petfinder.my) returned HTTP 403 to automated fetching. For those, this document relies on their app store listings, their own public blog pages found through search, and press coverage. It does not describe pages that could not be read.
- Every claim carries one of these tags:
  - **[V]** Verified on the company's own public page or official document on the research date.
  - **[S]** Secondary source (press, Wikipedia, review aggregator, competitor comparison page). Likely true, not confirmed at source.
  - **[A]** Assumption or inference by the PawPrint team. Not a fact about the competitor.
  - **[U]** Unknown. Not publicly documented, or not found. We do not guess.
- Company metrics ("20,000 pets helped", "12,000 practices") are the company's own marketing claims unless stated otherwise. They are not audited.
- Nothing here describes internal architecture or confidential business information.
- Currency is the competitor's own (mostly USD). Malaysian equivalents are not computed, because exchange rates move.

## Summary table

| # | Platform | Category | Market | Business type | Main revenue | Key lesson for PawPrint |
|---|---|---|---|---|---|---|
| 1 | Waggle | Vet-bill crowdfunding | US, Canada | 501(c)(3) nonprofit | Donations to the foundation, shop, sponsors | Pay the vet, not the owner. Invoice verification is the trust engine. |
| 2 | PetFundr | Animal-only crowdfunding | US-centred | Private company | [U] fees not published on reachable pages | Niche focus alone is not a moat without visible trust features. |
| 3 | GoFundMe | General crowdfunding | ~20 countries, not Malaysia | Private company | Transaction fees and voluntary donor tips | Free to start plus a refund guarantee builds mass trust. |
| 4 | Petfinder | Adoption marketplace | US, Canada, Mexico | Owned by Nestlé Purina | Brand, data and sponsor value (not fees) | Huge supply is useless when listings go stale and shelters do not reply. |
| 5 | PetDesk | Vet-clinic client communication | US | Private company | B2B SaaS subscriptions to clinics | The pet owner app is free because the clinic pays. |
| 6 | 11pets | Pet health record app | Global | Private company | Freemium in-app purchases | Data migration and support failures destroy trust fast. |
| 7 | Donorbox | Nonprofit donation software | Global | Private company | Platform fee % plus paid tiers | Lower fees for higher tiers; AI writing included. |
| 8 | Classy / GoFundMe Pro | Enterprise nonprofit fundraising | US | GoFundMe subsidiary | Annual subscription plus per-donation fee | Predictive AI (ask amounts, donor behaviour) at enterprise level. |
| 9 | Givebutter | Nonprofit fundraising and CRM | US | Private company | Donor tips or 3% fee, plus paid Plus tier | Tip model makes it free for nonprofits; CRM is the retention hook. |
| 10 | PetFinder.my | Malaysian adoption and welfare portal | Malaysia | Private platform | [U] | The local incumbent for adoption. PawPrint should partner, not fight. |
| 11 | SPCA Selangor | Malaysian shelter (since 1958) | Selangor | Registered society | Donations, sponsorships | Strong demand, manual giving flows (bank transfer, email the slip). |

---

## 1. Waggle (waggle.org)

| Field | Finding |
|---|---|
| A. Overview | Waggle Foundation, Inc. is a 501(c)(3) nonprofit in Hadlyme, Connecticut, founded in 2017. It runs a crowdfunding platform for veterinary bills in the US and Canada, with the stated goal of ending "economic euthanasia". [V] (waggle.org/llms.txt) |
| B. Founders | Founder and CEO Steven (Steve) Mornelli. [S] (HumanePro Q&A, Talking Animals interview) |
| C. Target customers | Pet guardians facing vet costs, shelters and rescues ("Rescue Partners"), veterinary practices, and donors. [V] |
| D. Value proposition | Donors know their money pays a real vet bill. Owners get help without handling cash. [V] |
| E. Website journeys | Home page features "Meet Pets in Crisis" cards (photo, location, sponsoring rescue, story) → campaign page with medical story → one-time donation or monthly FurEver Fund. Seasonal campaigns such as the 2026 Angel Tree (33 rescues). [V] |
| F. Registration | Owners can start a free campaign. Rescues must apply to become partners. Vets join at no cost. [V] Exact form fields not inspected (would require starting a campaign). [U] |
| G. Mobile | Responsive website. No dedicated app found. [A] |
| H. Core features | Campaign pages, vet-direct payment, donor post-treatment updates, matching grants, disaster relief fund, Waggle Shop. [V] |
| I. Premium features | Giving Circle: "exclusive benefits" once a donor gives US$500 in 12 months. [V] |
| J. Revenue model | Donations to the foundation, sponsors (Trupanion, Maddie's Fund named), and 15% of Waggle Shop purchases. [V] |
| K. Donation model | No fee deducted from campaign funds; "100% goes to vet services". [V] Monthly FurEver Fund pools recurring gifts for matching and urgent cases. [V] |
| L. Trust and verification | Waggle verifies the veterinary practice and the pet's invoice before paying. Pet guardians never receive funds directly. [V] (support.waggle.org) If no invoice arrives, donors may choose a refund or redirection to another pet. [V] Wikipedia notes past cases where no invoice was received after a campaign. [S] Charity Navigator 3 of 4 stars (87%), per Waggle. [V] |
| M. Payment experience | Online card donation; not walked through to checkout. [U] |
| N. Retention | Post-treatment outcome updates, monthly fund, Giving Circle tier, seasonal campaigns. [V] |
| O. Referral and acquisition | Celebrity supporters (Miranda Lambert's MuttNation, Mayim Bialik), rescue partners sharing campaigns, matching grants as urgency. [V] |
| P. Integrations | Microsoft Clarity analytics observed on the page. [V] No public API found. [U] |
| Q. AI/ML | None documented. [U] |
| R. Pricing | Free for owners, rescues and vets. [V] |
| S. Strengths | The strongest trust model in this set: invoice-verified, vet-direct payment. Clear mission language. High stated success rate (~85% average campaign success, company claim). [V] |
| T. Limitations and opportunities | US/Canada only. Stated scale differs between pages (home page says US$5M+ and 15,000+ animals; llms.txt says US$7M+ and 20,000+). Many campaign cards do not show a total goal. No AI, no pet records, no adoption. Opportunity: bring vet-direct payment to Malaysia with bilingual campaign writing and per-ringgit impact receipts. [A] |

## 2. PetFundr (petfundr.com)

| Field | Finding |
|---|---|
| A. Overview | Animal and pet-care crowdfunding platform, "A ConnectionPoint Collaborative Funding Platform", owned by ConnectionPoint Systems Inc. [V] Described in launch coverage as one of the first animal-only crowdfunding platforms. [S] (Crowdfund Insider) |
| B. Founders | Not named on the site. [U] |
| C. Target customers | Rescues and welfare groups, veterinarians, pet parents. [V] |
| D. Value proposition | Fundraising that is "easy, effective and free". Mission: "reimagine pet care funding". [V] |
| E. Website journeys | Home page → "Start your FREE campaign". Detailed campaign flow not shown publicly. [V]/[U] |
| F. Registration | Required to start a campaign. Not inspected. [U] |
| G. Mobile | Responsive website. No app found. [A] |
| H. Core features | Campaigns, Stripe and PayPal payments, vet accounts where "all funds raised go directly to your account". [V] Does not hold funds until the goal is reached. [S] |
| I. Premium features | [U] |
| J. Revenue model | A "Pricing and Fees" page is linked but returned 404 on the research date. [U] |
| K. Donation model | One-off donations via Stripe or PayPal. [V] Recurring not documented. [U] |
| L. Trust and verification | Claims 99.99% uptime and that user data is "never shared". No verification process described. [V] |
| M. Payment | Stripe and PayPal. [V] |
| N. Retention | [U] |
| O. Referral | [U] |
| P. Integrations | Stripe, PayPal. [V] |
| Q. AI/ML | None documented. [U] |
| R. Pricing | "Free" to start; fees not published on reachable pages. [V]/[U] |
| S. Strengths | Animal-only focus; vets can receive funds directly. |
| T. Limitations and opportunities | Thin public trust signals and a broken pricing link. Lesson: a niche brand needs visible verification and transparent fees. [A] |

## 3. GoFundMe (gofundme.com)

| Field | Finding |
|---|---|
| A. Overview | The largest consumer crowdfunding platform. Operates across about 20 countries (CEO statement, late 2025). [S] Malaysia is not in its fee table. [V] |
| B. Founders and leadership | Founded 2010 by Brad Damphousse and Andrew Ballester. [S, from general knowledge, not re-verified in this pass] CEO Tim Cadogan since March 2020. [S] (Business Wire, Dec 2025) |
| C. Target customers | Individuals, families, communities, certified charities. Pets and animals is one category among many. [V] |
| D. Value proposition | Free to start, fast to share, and protected by the Giving Guarantee. [V] |
| E. Website journeys | Start fundraiser → story and goal → share → donors give with an optional tip → organiser withdraws. Pet fundraising guide published. [V] |
| F. Registration | Account required to start a fundraiser; donors can give without a GoFundMe account. [A, common pattern, not walked through] |
| G. Mobile | iOS and Android apps. [S] |
| H. Core features | Fundraisers, team fundraising, charity fundraisers, Giving Funds (launched 2025), Smart Fundraising Coach (AI, launched March 2026). [S] |
| I. Premium | None for individuals. GoFundMe Pro for nonprofits (see #8). [V] |
| J. Revenue | 0% platform fee. Transaction fee auto-deducted (US individual: 2.9% + US$0.30; US charity: 2.2% + US$0.30; UK individual: 2.9% + £0.25). Optional donor tips. [V] |
| K. Donation model | One-time donations; donor tips; charity fundraisers. [V] |
| L. Trust | Giving Guarantee (effective 24 Sept 2025): donations used for the stated purpose or refunded. The Jan 2024 version allowed refund requests within one year, at GoFundMe's "sole and absolute discretion". [V] |
| M. Payment | Cards and wallets; international and conversion fees may apply. [V] |
| N. Retention | Updates to donors, Giving Funds for repeat giving, annual "Year in Help" report. [S] |
| O. Referral | Social sharing is the core growth loop; AI-generated videos and posters for social media. [S] |
| P. Integrations | [U] for consumer product. |
| Q. AI/ML | Smart Fundraising Coach; Intelligent Ask Amounts (nonprofits); AI video and poster tools; company says its AI suite has been used 80M+ times (company claim). [S] |
| R. Pricing | See J. |
| S. Strengths | Brand trust, reach, zero platform fee, refund guarantee, mature AI coaching. |
| T. Limitations and opportunities | Not available to Malaysian organisers. Money goes to the organiser, not the vet. Academic work found 90% of 200 sampled medical campaigns missed their goal, averaging 40% of goal (Berliner and Kenworthy, 2017), and donations differ by race (Kenworthy et al., 2020). [S] Opportunity: a local, vet-direct alternative with fairness monitoring in recommendations. [A] |

## 4. Petfinder (petfinder.com)

| Field | Finding |
|---|---|
| A. Overview | Adoption listing marketplace for shelters and rescues in North America. Founded as Petfinder.org on 31 July 1996; sold to Discovery Communications in 2006 (~US$35M); acquired by Nestlé Purina PetCare in 2013. [S] (Wikipedia, HowStuffWorks) |
| B. Founders | Betsy Banks Saul and Jared Saul. [S] |
| C. Target customers | Adopters; shelters and rescues that post listings. [S] |
| D. Value proposition | One place to search adoptable pets from many organisations. [S] |
| E. Website journeys | Search by location and species → filter (breed, age, size, gender, care and behaviour, coat length, colour, organisation) → animal profile → contact the shelter or start its inquiry. Breed guides. [S] (Petfinder mobile page, App Store) |
| F. Registration | Account needed for favourites and saved-search alerts. [S] |
| G. Mobile | iOS and Android apps, developer listed as Nestlé. Search-by-picture was removed in a recent version. [S] |
| H. Core features | Search, filters, favourites, new-pet alerts, breed guides, shelter contact. [S] |
| I. Premium | None for adopters. [U] |
| J. Revenue | Not fee-based for adopters. Owned by a pet food company, so the assumed value is brand and audience. [A] |
| K. Donation model | Separate Petfinder Foundation. [S] |
| L. Trust | Listings are posted by organisations. Reviewers question screening of posters (possible puppy mills posing as rescues). [S, single reviews, not representative] |
| M. Payment | None for adopters on the platform. [A] |
| N. Retention | Saved-search alerts for new matching pets. [S] |
| O. Referral | SEO, Purina brand, shelters linking their listings. [A] |
| P. Integrations | Shelter software feeds listings (public API existed historically). [S, not re-verified] |
| Q. AI/ML | Photo-based search existed and was removed. [S] |
| R. Pricing | Free. [S] |
| S. Strengths | Scale and a strong filter vocabulary. |
| T. Limitations | Recurring public complaints about unanswered inquiries and listings still shown after adoption (SmartCustomer, Trustpilot, ResellerRatings). These are self-selected reviews and indicate a pattern to test, not a rate. [S] Opportunity: listing freshness and response-time signals. [A] |

## 5. PetDesk (petdesk.com)

| Field | Finding |
|---|---|
| A. Overview | San Diego company selling client communication software to veterinary clinics, with a free pet owner app. Claims 12,000+ practices. [V] Founded 2011 or 2013 (sources differ). [S] Raised a US$12M Series B in 2019 (PeakSpan). Acquired WhiskerCloud in 2022. [S] |
| B. Founders | Taylor Cavanah, Ken Tsui and Aaron Bannister (per Seedtable). [S] |
| C. Target customers | Primarily clinics (DVMs, practice managers, CSRs, techs); pet owners secondary. [V] |
| D. Value proposition | Fewer phone calls and no-shows for clinics; self-service for owners. Vendor claims: 25–30 hours saved per week, 50% fewer calls, 90% lower no-show rate. [V, vendor claims] |
| E. Journeys (owner app) | Book appointments, complete digital forms, request prescription refills, text the clinic, receive reminders. Health records and vaccination history are described in 2019 press. [V]/[S] Full in-app flow not inspected (requires a clinic-linked account). [U] |
| F. Registration | Owner registers and links to a participating clinic. [S] |
| G. Mobile | iOS and Android owner apps. [S] |
| H. Core features (clinic) | Two-way texting, mass messaging, automatic reminders, PIMS-integrated phones, online booking, AI Scribe for SOAP notes, done-for-you marketing, loyalty programs, deposits. [V] |
| I. Premium | Clinic-side tiers. [V] |
| J. Revenue | B2B SaaS. Pricing not public (Capterra lists a US$249 starting price). [V]/[S] |
| K. Donation model | None. |
| L. Trust | Data comes from the clinic's records system. [V] |
| M. Payment | Upfront payments and deposits. [V] |
| N. Retention | Reminders bring owners back to the clinic; loyalty programs. [V] |
| O. Referral | Clinics onboard their clients. [A] |
| P. Integrations | Syncs with many practice management systems (list on site). [V] |
| Q. AI/ML | AI Scribe (transcription to SOAP notes). [V] |
| R. Pricing | Not public. [V] |
| S. Strengths | Distribution through clinics; reminders that genuinely reduce no-shows. |
| T. Limitations | Owner reviews mention a limited interface, no web access, missing older lab records after an update, and frequent review-request emails. [S, individual reviews] Owner records only exist if the clinic uses PetDesk. Opportunity: owner-held records that work with any clinic, and that can attach to a fundraising campaign as evidence. [A] |

## 6. 11pets (11pets.com)

| Field | Finding |
|---|---|
| A. Overview | Pet-care app by 11 PETS LTD for owners and pet-care professionals. [V] |
| B. Founders | Not named. [U] |
| C. Target customers | Pet owners; groomers, trainers, vets and other professionals. [V] |
| D. Value proposition | One place to track a pet's care and share selected data with chosen people. [V] |
| E. Journeys | Add pet → log vaccinations, weight, parasite treatment → set reminders → share. [V, from features and testimonials; app not installed] |
| F. Registration | Account required; online only. [V] |
| G. Mobile | iOS and Android plus cloud service. Works only online. [V] |
| H. Core features | Reminders, care logs, granular sharing (which data, which pet, with whom, for how long). [V] |
| I. Premium | Subscription unlocks "50+ features and integrations" and unlimited pets; medical records and vet visits are paid features. [V] App Store shows in-app purchases at US$1.99 and US$17.99. [S] |
| J. Revenue | Freemium subscriptions; business tools for professionals. [V] |
| K. Donation | None. |
| L. Trust | Owner-controlled, time-limited sharing. [V] |
| M. Payment | App store purchases. [S] |
| N. Retention | Reminders. [V] |
| O. Referral | Professionals inviting clients. [A] |
| P. Integrations | "Integrations" mentioned, not listed. [U] |
| Q. AI/ML | None documented. [U] |
| R. Pricing | See I. |
| S. Strengths | Best-in-set consent model for sharing records. |
| T. Limitations | Google Play average about 3.7 from ~5,400 ratings. [S] A reviewer reported data lost or scrambled in a redesign and no support reply. [S, one review] Online-only. Opportunity: offline-capable records with export, and sharing that can attach to a fundraising campaign. [A] |

## 7. Donorbox (donorbox.org)

| Field | Finding |
|---|---|
| A. Overview | Online fundraising software for nonprofits; founded 2014 by Charles Zhang; HQ Alexandria, Virginia; claims 100,000+ organisations. [S]/[V] |
| B. Founders | Charles Zhang (CEO and founder). [S] |
| C. Target customers | Nonprofits of all sizes, globally. [V] |
| D. Value proposition | Fast, embeddable donation forms with low fees; CRM included. [V] |
| E. Journeys | Donation page → choose amount and frequency → pay (cards, wallets, ACH) → receipt → donor portal (QuickDonate). [V, from features] Not completed (would create a real payment). |
| F. Registration | Donors can give without an account; donor portal optional. [A] |
| G. Mobile | Mobile-optimised forms; Live Kiosk for events. [V] |
| H. Core features | Forms, pages, crowdfunding, peer-to-peer, events, memberships, text-to-give, kiosk, CRM with segmentation. [V] |
| I. Premium | Pro (US$150/month): Jay·AI, analytics, white-label receipts, Zapier and API, crypto and stock, recurring upsell. Premium (contact sales): lowest fees, coach, custom domains, recurring donor migration. [V] |
| J. Revenue | Platform fee: Standard 2.95% (3.95% events and memberships), Pro 1.75%, Premium 1.6%; plus subscription fees and add-ons. [V] |
| K. Donation model | One-time, recurring with upsell, peer-to-peer, crypto and stock. [V] |
| L. Trust | Branded receipts; standard processors. [V] |
| M. Payment | Stripe (US cards 2.2% + 30¢, ACH 0.8% capped at US$5), PayPal and Venmo. [V] |
| N. Retention | Recurring upsell, donor portal, CRM segments, AI thank-you letters. [V] |
| O. Referral | Peer-to-peer pages. [V] |
| P. Integrations | Zapier, API, premium integrations. [V] |
| Q. AI/ML | Jay·AI: writes appeals, thank-you letters, social posts; reporting and analysis. AI assistant for letters on all tiers. [V] |
| R. Pricing | See I and J. |
| S. Strengths | Transparent, tiered fee table; recurring upsell built in. |
| T. Limitations | Generic, not animal-specific; no verification of beneficiaries. Opportunity: adopt the recurring upsell pattern and public fee table. [A] |

## 8. Classy, now GoFundMe Pro (classy.org → pro.gofundme.com)

| Field | Finding |
|---|---|
| A. Overview | Enterprise fundraising platform for US nonprofits. GoFundMe agreed to acquire Classy in January 2022; the Classy brand was retired in 2025 under GoFundMe Pro. classy.org/pricing now redirects. [S]/[V] |
| B. Founders | Scot Chisholm, Pat Walsh, Marshall Peden, Joe Callahan. [S] |
| C. Target customers | US-headquartered 501(c)(3) organisations. [V] |
| D. Value proposition | All-in-one, predictive fundraising for mid-size and large nonprofits. [V] |
| E. Journeys | Donation pages and forms, Giving Cart, donor dashboard. [V] |
| F. Registration | Sales-led; plan recommended after a questionnaire. [V] |
| G. Mobile | Mobile donation forms. [A] |
| H. Core features | Unlimited pages, recurring giving, Giving Cart, Meta sharing, campaign templates, reporting, GoFundMe Pay. [V] |
| I. Premium | Salesforce integration is a paid add-on. [V] |
| J. Revenue | Annual upfront subscription plus a per-donation transaction fee. Rates not public. [V] |
| K. Donation model | One-time, recurring, peer-to-peer, events. [V] |
| L. Trust | Enterprise security; nonprofit-only. [V] |
| M. Payment | GoFundMe Pay. [V] |
| N. Retention | Donor dashboard, recurring. [V] |
| O. Referral | Peer-to-peer, social sharing. [V] |
| P. Integrations | Integrations hub; Salesforce. [V] |
| Q. AI/ML | Intelligent Ask Amounts; "GoFundMe Intelligence" predicts donor behaviour. [V] |
| R. Pricing | Custom. [V] |
| S. Strengths | Predictive ask amounts are a proven pattern to borrow. |
| T. Limitations | US 501(c)(3) only; opaque pricing; heavy for small rescues. [V]/[A] |

## 9. Givebutter (givebutter.com)

| Field | Finding |
|---|---|
| A. Overview | Fundraising platform and CRM for nonprofits, founded 2016 by Max Friedman, Liran Cohen and Ari Krasner at George Washington University; reported profitable. [S] |
| B. Founders | Max Friedman (CEO), Liran Cohen, Ari Krasner. [S] |
| C. Target customers | US nonprofits, especially small and mid-size. [V] |
| D. Value proposition | Free platform with unlimited users, contacts and email. [V] |
| E. Journeys | Campaign page → amount → optional tip to Givebutter → pay → receipt and CRM record. [V] |
| F. Registration | Free account. [V] |
| G. Mobile | Mobile-first pages; text-to-give. [S] |
| H. Core features | Donation forms, events, auctions, peer-to-peer, CRM, email, withdrawals, instant payouts. [V]/[S] |
| I. Premium | Givebutter Plus from US$29/month by contact count: workflows, tasks, reporting, texting, video messages, direct mail, QuickBooks. [V] |
| J. Revenue | Donor tips (platform fee waived when tips are on) or a flat 3% fee; 1.75% for instant payouts; Plus subscriptions. [V] |
| K. Donation model | One-time and recurring; donor-covered fees. [V] |
| L. Trust | US nonprofits; standard processors. [A] |
| M. Payment | Cards and wallets 2.9% + 30¢, ACH 1.9% + 30¢. [V] |
| N. Retention | CRM, automated workflows, video thank-yous. [V] |
| O. Referral | Peer-to-peer, events. [V] |
| P. Integrations | QuickBooks Online; AI connectors for ChatGPT and Claude. [V]/[S] |
| Q. AI/ML | Givebutter Magic (Oct 2026): campaign creation with suggested amounts and goals, contact summaries, smart filters, AI connectors; earlier AI text assistant beta. Organisations are told when AI is used. [S] |
| R. Pricing | See I and J. |
| S. Strengths | Tip model makes software free for small groups; AI disclosure stance. |
| T. Limitations | US-centred; donor tips can feel like a dark pattern if pre-selected (a general concern in the sector, not verified for Givebutter specifically). [A] PawPrint's no-dark-patterns rule (Part 16) means any tip must default to zero. |

## 10. PetFinder.my (petfinder.my)

| Field | Finding |
|---|---|
| A. Overview | Malaysia's largest animal welfare and adoption portal, founded in 2008. Over 200,000 animals featured; 71,000 adopted (Malaysiakini, July 2024). [S] |
| B. Founders | Andy Koh, a technopreneur who started it after rescuing a stray puppy. [S] |
| C. Target customers | Malaysian adopters, rescuers, shelters, owners of lost pets. [S] |
| D. Value proposition | One trusted local place to rehome, adopt and find lost pets. [S] |
| E. Journeys | Browse animals → contact the rescuer or shelter; post your own rescued pet; report or scan lost and found pets nearby. [S] (App Store listing) Site returned 403 to automated fetch; not inspected directly. |
| F. Registration | Required to post. [A] |
| G. Mobile | iOS and Android app (since about 2010). [S] |
| H. Core features | Adoption listings, lost and found, articles ("Wagazine"), community posts. [S] |
| I. Premium | [U] |
| J. Revenue | [U] |
| K. Donation model | [U] Helped three shelters tighten donation-channel security after QR scams. [S] |
| L. Trust | Long-running brand; anti-scam work with shelters. [S] |
| M. Payment | [U] |
| N. Retention | Content and community. [A] |
| O. Referral | Facebook, press, word of mouth. [S] |
| P. Integrations | [U] |
| Q. AI/ML | None documented. [U] |
| R. Pricing | Free to browse. [S] |
| S. Strengths | Local scale, 16+ years of trust, adoption supply. |
| T. Limitations and opportunities | Medical crowdfunding, recurring giving and impact reporting are not documented. Opportunity: partner (listing feed or referral) rather than duplicate adoption supply. [A] |

## 11. SPCA Selangor (spca.org.my)

| Field | Finding |
|---|---|
| A. Overview | Animal welfare society in Ampang Jaya, Selangor, founded 1958. Says it takes in more than 700 unwanted, homeless or abused animals a month. [S] (SPCA's own older page) |
| B. Leadership | Not researched in this pass. [U] |
| C. Target customers | Adopters, donors, volunteers, people reporting cruelty. [V] |
| D. Value proposition | Rescue, rehoming, welfare advocacy. [S] |
| E. Journeys | Home page: Adopt, Donate, report cruelty (links to the Department of Veterinary Services portal). [V] Donors transfer money, then email or WhatsApp the receipt with their details; official receipt mailed within three weeks. [S] |
| F. Registration | No donor account. [A] |
| G. Mobile | Website. [V] |
| H. Core features | Adoption, kennel sponsorship (name on signage), dog sponsorship packages (RM90 in a 2021 promotion, with certificate and biodata), vaccination and spay funds (RM30, RM120, RM180 in an older post). [S] |
| I. Premium | Named kennel sponsorship. [S] |
| J. Revenue | Donations, sponsorships, adoption fees (current amount not found). [S]/[U] |
| K. Donation model | One-off and annual sponsorship; tax-exempt receipts stated. [S] |
| L. Trust | Long history; official receipts. [S] |
| M. Payment | Manual: bank transfer then send proof. [S] |
| N. Retention | Sponsorship certificates and named kennels. [S] |
| O. Referral | Social media, events. [A] |
| P. Integrations | [U] |
| Q. AI/ML | None. [U] |
| R. Pricing | See H. |
| S. Strengths | Credibility, concrete priced gifts ("RM30 vaccinates one animal"). |
| T. Limitations and opportunities | Manual receipting creates friction and delay. Opportunity: PawPrint as the digital giving layer for shelters like this: FPX and DuitNow, instant e-receipts, and sponsorship updates. [A] |

---

## Additional organisations worth studying next

These were identified but not researched in depth in this pass, so no claims are made about them yet:

- **Give.asia** and **SimplyGiving**: regional crowdfunding platforms that accept Malaysian campaigns. Relevant for local fee and payout benchmarks.
- **Malaysian payment gateways**: ToyyibPay (zero B2C FPX fee for non-profits, RM1.00 standard; 1.5% local cards; RM100 setup and RM100 yearly) [V]; Billplz (RM1.25 per FPX on Basic, per a competitor's comparison) [S]; HitPay (DuitNow QR 1.2%) [S].
- **LHDN section 44(6)** approval list: needed to verify which shelters can issue tax-deductible receipts. Approval is not automatic and donor deduction is capped at 10% of aggregate income. [V] (hasil.gov.my)

## Sources

- Waggle: https://www.waggle.org/ , https://www.waggle.org/llms.txt , https://support.waggle.org/hc/en-us/articles/360033761212 , https://www.wikipedia.org/wiki/Waggle_Foundation , https://humanepro.org/magazine/articles/qa-waggle-founder-and-ceo-steven-mornelli
- PetFundr: https://petfundr.com/ , https://www.crowdfundinsider.com/?p=68363
- GoFundMe: https://www.gofundme.com/pricing , https://gofundme.com/guarantee , https://www.gofundme.com/c/newsroom/gofundme-introduces-smart-fundraising-coach , https://www.businesswire.com/news/home/20251209239850/en
- Petfinder: https://en.wikipedia.org/wiki/Petfinder , https://apps.apple.com/us/app/id557228073 , https://petfinder.com/mobile/ , https://www.smartcustomer.com/reviews/petfinder.com
- PetDesk: https://petdesk.com/ , https://businesswire.com/news/home/20190118005046/en , https://seedtable.com/startups/PetDesk-JNNNV5G , https://www.capterra.com/p/166086/PetDesk/reviews/
- 11pets: https://www.11pets.com/ , https://apps.apple.com/app/id1232470530 , https://justuseapp.com/en/app/1232470530/11pets-pet-care/reviews
- Donorbox: https://donorbox.org/pricing , https://donorbox.org/jay-ai , https://en.wikipedia.org/wiki/Donorbox
- Classy / GoFundMe Pro: https://pro.gofundme.com/c/pricing/ , https://en.wikipedia.org/wiki/GoFundMe_Pro , https://businesswire.com/news/home/20220113005248/en
- Givebutter: https://givebutter.com/pricing , https://en.wikipedia.org/wiki/Givebutter , https://help.givebutter.com/en/articles/9921949
- PetFinder.my: https://apps.apple.com/my/app/petfinder-my/id381962829 , https://malaysiakini.com/news/694545 , https://says.com/my/lifestyle/meet-the-it-whizz-who-built-malaysias-leading-pet-adoption-portal
- SPCA Selangor: https://www.spca.org.my/ , https://www.spca.org.my/?p=2690
- Malaysia payments and tax: https://www.toyyibpay.com/toyyibpay/pricing-plans , https://hitpayapp.com/hitpay-vs-billplz , https://www.hasil.gov.my/en/institutionsorganizationsfunds-primarily-is-not-for-profit/donation-approval-verification/subsection-44-6-of-the-income-tax-act-1967/
