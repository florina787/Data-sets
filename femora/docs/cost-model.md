# Cost model

All unit prices live in `femora/config/cloud-pricing.json`, each marked `verified` (with a source URL and check date) or `estimate`.

**Verified (2026-12-06):** Cloud Run Tier 1 USD 0.000024/vCPU-s, 0.0000025/GiB-s, 0.40 per million requests; Lambda USD 0.20 per million requests and 0.0000166667/GB-s; plus the free allowances listed in the reference architecture docs.

**Estimates:** object storage, managed-DB instances and storage, backups, egress, logs, API Gateway, the GPU server and hosted-model token prices (placeholders, not quotes).

## Scenarios
- **$0 prototype:** everything local; USD 0. It warns above 100 users.
- **Low-budget launch:** serverless compute (free allowance subtracted), smallest managed PostgreSQL, object storage, egress, logs and backups.
- **Production-ready:** adds two warm instances, an HA database with doubled storage, and a GPU server for self-hosted inference.

Model constants: 0.15 s CPU and 0.5 GiB per request; 1 KB of logs per request. On GCP, the Tier 2 multiplier (estimate 1.4) applies for Canadian regions.

When any projected usage exceeds a configured free allowance, or a paid database is included, the estimator shows:
> Your projected workload exceeds the configured free allowance. Review the cost before deploying.

Nothing is ever deployed from the estimator. Confirm with https://cloud.google.com/products/calculator and https://calculator.aws/.

## Free-tier limitations
- Free allowances are promotions that can change; they're not guaranteed capacity.
- Cloud SQL and RDS aren't free once used for real; always-on containers aren't free.
- The GCS free 5 GB is US regions only.
- Budgets alert; they don't cap spending.
