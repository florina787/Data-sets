# Privacy

Not legal advice. Applicability of each law depends on FEMORA's role and where it operates; obtain advice before launch.

## Laws that may apply

| Law | When it may apply | Source |
|---|---|---|
| PIPEDA (Canada, federal) | Private-sector collection of personal information in commercial activity, unless a substantially similar provincial law applies | [OPC](https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/) |
| PHIPA (Ontario) | Personal health information held by health information custodians and their agents or service providers; depends on FEMORA's role | [Ontario e-Laws](https://www.ontario.ca/laws/statute/04p03) |
| GDPR (EU/EEA) | Offering services to people in the EU/EEA; health data is a special category | [EUR-Lex](https://eur-lex.europa.eu/eli/reg/2016/679/oj) |
| HIPAA (US) | Covered entities and their business associates; a direct-to-consumer app is often not covered unless acting for one | [eCFR 45 CFR 160–164](https://www.ecfr.gov/current/title-45/subtitle-A/subchapter-C) |

## Consent model

- Consent is per data type and per purpose (see the simulator on the Security page).
- Research use is optional and off by default.
- Muse has its own scope: data can be stored for her dashboard without being used by Muse.
- Every consent change is logged with a timestamp.

## User rights built into the design

Access, export, correction of patient-reported data, revocation per scope, and account deletion.

## Wellness vs medical device

FEMORA stays on the wellness side by describing trends against the user's own baseline and suggesting questions for a clinician. Claims to diagnose, recommend treatment, triage, or act as contraception may make it regulated software under [Health Canada's SaMD guidance](https://www.canada.ca/en/health-canada/services/drugs-health-products/medical-devices/application-information/guidance-documents/software-medical-device-guidance-document.html).

## This demonstration

All data is synthetic. The only browser storage used is `localStorage` for the motion preference and roadmap edits. No analytics, cookies or third-party requests.
