# Cost model

All logic lives in `src/services/costService.ts` and is covered by tests.

## Labels

| Label | Meaning |
|---|---|
| **Verified** | Checked on the vendor's own page on 6 December 2026 |
| **Assumption** | A planning number you can edit in the site; replace with a quote or the provider's calculator |
| **Contact vendor** | No public price; a quote is needed. Excluded from totals and flagged |

## Verified fees

| Item | Fee | Source |
|---|---|---|
| Apple Developer Program | USD 99 per year | [Apple](https://developer.apple.com/support/compare-memberships/) |
| Google Play developer registration | USD 25 one-time | [Play Console Help](https://support.google.com/googleplay/android-developer/answer/6112435) |
| GitHub Pages (public repository) | No charge | [GitHub Docs](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) |

## Device and data-partner fees

Samsung Health Data SDK, Google Health API, Garmin, Oura, WHOOP, Epic production use and Guava: **not stated publicly or set by contract: contact vendor.** No fee has been invented.

## Scenarios

| Scenario | Users | What's included |
|---|---|---|
| Prototype | 0 | This static site. Cost: zero |
| Commercial MVP | ~1,000 | Store fees (verified), small managed API + database (assumptions), legal and security review (quotes) |
| Production | ~50,000 | HA compute and database, managed services (assumptions), partner contracts and compliance (quotes) |

## Calculators

- **Currency:** CAD or USD, with an editable USD→CAD rate (an assumption, not a live rate).
- **Development:** Model 1 (founder + AI-assisted) separates cash spend from the value of the founder's time. Model 2 (professional team) multiplies months by editable monthly rates.
- **User scale:** monthly cost = fixed platform cost + users × infrastructure per user + active users × AI cost per active user. Shown for 100, 1k, 10k, 50k and 100k users.
- **Revenue (hypothetical):** free tier for all; premium, family and advanced-report shares and prices; B2B contracts; app-store fee share. Outputs MRR, ARR, gross margin and break-even user count.

## $0-first

The prototype and this repository cost nothing. The first unavoidable cash costs are the Apple (USD 99/yr) and Google Play (USD 25) accounts, and only when native apps are built.
