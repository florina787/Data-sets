# Google Cloud reference architecture (FEMORA)

**Not deployed.** This is a reference only. Any paid resource needs explicit owner approval.

## Services
| Need | Service | Free allowance (checked 2026-12-06) |
|---|---|---|
| API | Cloud Run (FastAPI container) | 2M requests, 180k vCPU-s, 360k GiB-s per month, at Tier 1 prices |
| Objects | Cloud Storage | 5 GB-months, **US regions only** (us-east1, us-west1, us-central1) |
| Relational DB | Cloud SQL for PostgreSQL | **No Always Free tier** (30-day trial instance only) |
| Analytics | BigQuery (de-identified aggregates) | 1 TiB queries + 10 GiB storage per month |
| Events | Pub/Sub | 10 GiB messages per month |
| Secrets | Secret Manager | 6 active versions + 10k access operations |
| Logs | Cloud Logging | 50 GiB per project per month |
| Auth | Identity Platform | Free tier, then per MAU |

Sources: https://cloud.google.com/free/docs/free-cloud-features and https://cloud.google.com/run/pricing. Calculator: https://cloud.google.com/products/calculator.

## Request path
Browser → Identity Platform token → Cloud Run (FastAPI) → Secret Manager → Cloud SQL (private IP) / Cloud Storage → Pub/Sub → worker → BigQuery (aggregates only) → Cloud Logging (no health text).

## Canada
- Regions: northamerica-northeast1 (Montréal) and northamerica-northeast2 (Toronto). Both are **Tier 2** for Cloud Run, so the free allowance is used up faster.
- A bucket in Toronto doesn't qualify for the free 5 GB.

## Billing
- A billing account is required even for free-tier use. Budgets send alerts; they don't cap spending.
- The USD 300 / 90-day Welcome credit is a promotion. It can't be used for the Gemini platform for sign-ups on or after 16 Nov 2026. Don't choose GCP because of it.
