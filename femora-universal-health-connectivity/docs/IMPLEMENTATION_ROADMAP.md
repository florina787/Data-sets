# Implementation roadmap

**An estimate, not a commitment.** Durations assume a small dedicated team and vendor approvals arriving on time. Data lives in `src/data/plan.ts`; the six-month plan is editable on the site (saved in your browser only).

## Six months

| Month | Focus | Key deliverables | Acceptance |
|---|---|---|---|
| 1 | Foundations | Canonical schema, FastAPI skeleton with consent tables, privacy assessment started | Schema reviewed; consent records tested |
| 2 | Apple Health + Health Connect | Native apps reading sleep, HR, HRV, steps, cycle; ingestion and normalization | 90 days of test data without duplicates |
| 3 | Baselines and cycle intelligence | Baseline engine, forecasting with backtests, pattern detection | Backtest error reported; clinician sign-off on wording |
| 4 | Muse and cloud wearables | Server-side Muse with evidence graph; Oura and Google Health API; safety screen | Every answer cites evidence; red-team scenarios pass |
| 5 | Clinical records pilot | SMART on FHIR sandbox, lab upload with unit checks, security assessment | Sandbox records normalized or flagged unmapped |
| 6 | Closed beta | Consented beta, monthly report, monitoring and runbook | Beta exit criteria met |

## Fourteen weeks, five phases

| Weeks | Phase | Deliverables | Main risk |
|---|---|---|---|
| 1–2 | Discovery & compliance groundwork | Data inventory, consent model, regulatory questions | Unclear PHIPA role |
| 3–5 | Platform core | API, database, audit log, normalization | Under-estimating normalization |
| 6–9 | Device integrations | HealthKit, Health Connect, Oura, Google Health API | Approval delays |
| 10–12 | Intelligence & Muse | Baselines, forecasts, Muse with evidence | Safety wording |
| 13–14 | Hardening & pilot | Security review, pilot release | Late findings |

## Risk register

Ten risks with probability, impact, mitigation, owner and residual risk are on the site's *Risk Register* page.
