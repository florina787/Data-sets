# API feasibility

Generated from `src/data/integrations.ts`, the same data the site's Ecosystem page uses. Every fact was checked against the linked public pages on **6 December 2026**. "Not stated" or "To verify" means no public source was found; it doesn't mean the capability is absent.

**Legend.** GREEN: publicly documented API or SDK available to developers. AMBER: exists but needs approval, a partnership or a contract. GREY: no public developer integration found.

| Source | Availability | Access | Auth | API availability | Canada | Commercial terms | Priority | Sources |
|---|---|---|---|---|---|---|---|---|
| Apple Health / HealthKit | GREEN (Publicly documented) | Native device integration | On-device HealthKit authorization per data type; no OAuth. FEMORA backend auth is separate (OIDC). | Public framework, documented by Apple. Requires a native iOS app; there is no web API for HealthKit data. | Apple's Health Records page lists Canada among supported countries; which institutions are connected varies and must be checked per provider. | Apple Developer Program: USD 99 per year (Apple's enrollment page). | P1 | [Apple Developer enrollment (fees)](https://developer.apple.com/support/enrollment/)<br>[Accessing health records (HealthKit)](https://developer.apple.com/documentation/healthkit/accessing-health-records)<br>[Apple Health Records (country list)](https://www.apple.com/healthcare/health-records/) |
| Android Health Connect | GREEN (Publicly documented) | Native device integration | Android runtime permissions per record type, granted by the user in Health Connect. | Public SDK documented by Android developers. Google Play requires a health apps declaration for apps using Health Connect. | Platform feature, not country-specific in the pages read; confirm Play policy for the launch region. | Google Play developer registration: USD 25 one-time (Play Console help). | P1 | [Health Connect overview](https://developer.android.com/health-and-fitness/health-connect)<br>[Health Connect data types](https://developer.android.com/health-and-fitness/guides/health-connect/plan/data-types)<br>[Play Console registration fee](https://support.google.com/googleplay/android-developer/answer/6112435) |
| Samsung Galaxy Watch / Samsung Health | GREEN (Publicly documented) | Native device integration, Commercial partnership | Health Connect runtime permissions. Data SDK: partner access code after approval. | Health Connect route: public. Samsung Health Data SDK: partnership request required (Samsung developer site). | Not stated on the pages read. | Health Connect route: no Samsung fee found. Data SDK partnership terms: contact vendor. | P1 | [Samsung Health Data SDK](https://developer.samsung.com/health/data/overview.html)<br>[Samsung Health Data SDK process](https://developer.samsung.com/health/data/process.html) |
| Fitbit / Pixel Watch (Google Health API) | GREEN (Publicly documented) | Public API | Google OAuth 2.0 (authorization code flow, server-side). | Public, documented by Google. Do not build on the legacy Fitbit Web API: it no longer functions. | Not stated on the pages read. | No fee stated on the pages read; review Google's API terms and any verification requirements for sensitive scopes. | P2 | [Fitbit Web API (deprecation notice)](https://dev.fitbit.com/build/reference/web-api/)<br>[Google Health API](https://developers.google.com/health) |
| Garmin Connect Developer Program | AMBER (Needs validation or partnership) | Commercial partnership, Public API | Per Garmin program documentation after acceptance. | Documented program with application and approval; Enterprise Access by request. | Not stated on the pages read. | Starter Access fee not stated on the program page. Enterprise: commercial terms tailored, contact vendor. | P2 | [Garmin Connect Developer Program](https://developer.garmin.com/gc-developer-program/overview/) |
| Oura Ring (Oura API v2) | GREEN (Publicly documented) | Public API | OAuth2 (authorization code; refresh token). | Public, documented (Oura API v2). | Not stated on the pages read. | No API fee stated; the user's active Oura Membership is required for Gen3+ data access. | P2 | [The Oura API (Oura support)](https://support.ouraring.com/hc/en-us/articles/4415266939155-The-Oura-API)<br>[Oura API authentication](https://cloud.ouraring.com/docs/authentication) |
| WHOOP Developer Platform | GREEN (Publicly documented) | Public API | OAuth 2.0; webhooks. | Public, documented developer platform. | Not stated on the pages read. | No fee stated on the page read; partnership option exists. | P3 | [WHOOP for Developers](https://developer.whoop.com/) |
| Epic / MyChart (Epic on FHIR) | GREEN (Publicly documented) | Patient-authorized portal, Public API | SMART on FHIR, OAuth 2.0 authorization code with PKCE, OpenID Connect. | Publicly documented (fhir.epic.com). Each healthcare organization controls activation for its patients. | Depends on each organization running Epic and enabling patient access; not verified per organization here. | Developer resources stated as free on fhir.epic.com; organization-level agreements may apply. | P2 | [Epic on FHIR](https://fhir.epic.com/) |
| Oracle Health (Cerner) | AMBER (Needs validation or partnership) | Patient-authorized portal | To verify (SMART on FHIR expected). | Requires validation. | Not verified. | Not verified. | P3 | [Oracle Health Millennium FHIR R4 overview](https://fhir.cerner.com/millennium/r4/) |
| MEDITECH | GREY (Conceptual / not verified) | Conceptual | To verify. | Not verified. | Not verified. | Not verified. | P3 | None verified |
| Guava Health | AMBER (Needs validation or partnership) | Commercial partnership, Contract required | OAuth 2.1 (per Guava's API page). | API portal exists. Guava states API access can be included in Provider Dashboard contracts; other business uses: contact Guava. | Guava's page describes US providers; Canadian coverage is not verified. | Contact vendor. Accessing your own data is free per Guava; business API terms not published. | P2 | [Guava API](https://guavahealth.com/api)<br>[Guava partnerships](https://guavahealth.com/partnerships) |
| CareClinic | AMBER (Needs validation or partnership) | Commercial partnership | Not published. | No public API found. | Not verified. | Contact vendor. | P3 | [CareClinic integrations](https://careclinic.io/integrations/) |
| LifeLabs | GREY (Conceptual / not verified) | Patient-authorized portal, Conceptual | Not applicable (no API found). | No public API found. | Canadian provider (BC and Ontario services described on its site). | Partnership: contact vendor. | P3 | [LifeLabs](https://www.lifelabs.com/) |
| Dynacare | GREY (Conceptual / not verified) | Conceptual | Not verified. | Not verified. | Canadian lab; API not verified. | Not verified. | P3 | None verified |
| Quest Diagnostics | GREY (Conceptual / not verified) | Conceptual | Not verified. | Not verified. | Not verified. | Not verified. | P3 | None verified |
| Labcorp | GREY (Conceptual / not verified) | Conceptual | Not verified. | Not verified. | Not verified. | Not verified. | P3 | None verified |
| Flo | GREY (Conceptual / not verified) | Conceptual | Not verified. | Not verified. | Not verified. | Not verified. | P3 | None verified |
| Clue | GREY (Conceptual / not verified) | Conceptual | Not verified. | Not verified. | Not verified. | Not verified. | P3 | None verified |
| Natural Cycles | GREY (Conceptual / not verified) | Conceptual | Not verified. | Not verified. | Not verified. | Not verified. | P3 | None verified |
| Mira | GREY (Conceptual / not verified) | Conceptual | Not verified. | Not verified. | Not verified. | Not verified. | P3 | None verified |
| Oova | GREY (Conceptual / not verified) | Conceptual | Not verified. | Not verified. | Not verified. | Not verified. | P3 | None verified |


## Notes on specific sources

- **Apple Health** has no cloud API. Data can only be read on the iPhone by a native app the user has authorised, then sent to FEMORA's backend.
- **Fitbit:** the legacy Fitbit Web API was turned off on 30 October 2026. New integrations use the Google Health API with Google OAuth 2.0.
- **Samsung Health:** Galaxy Watch data can reach Android Health Connect without a partnership. Direct access through the Samsung Health Data SDK requires a partnership request and approval.
- **Garmin:** the Connect Developer Program offers Starter access by application and Enterprise access on tailored commercial terms.
- **Oura API v2:** OAuth 2.0 (personal access tokens are deprecated). Gen3+ users without an active membership can't share data through the API.
- **Canadian hospitals and labs** are the weakest area: no public patient-facing API was found for LifeLabs or Dynacare. Practical routes are Apple Health Records (Canada is on Apple's country list), patient-uploaded results, and partnerships.
- **Women's-health apps** (Flo, Clue, Natural Cycles, Mira, Oova): no public developer API was found; some data may reach Apple Health or Health Connect if the user enables it in those apps.

## What would make this feasible in production

1. Native iOS and Android apps (required for Apple Health and Health Connect).
2. Developer accounts: Apple (USD 99/yr) and Google Play (USD 25 one-time).
3. Applications to Garmin and Samsung programmes early, because approval timing is outside FEMORA's control.
4. A server-side token vault for OAuth vendors (Oura, Google Health API, WHOOP).
5. SMART on FHIR app registration with each EHR vendor or hospital for clinical records.
