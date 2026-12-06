# AWS reference architecture (FEMORA)

**Not deployed.** This is a reference only. Any paid resource needs explicit owner approval.

| Need | Service | Notes (checked 2026-12-06) |
|---|---|---|
| API front door | API Gateway | Billed per request (estimate in config) |
| Compute | Lambda (events) / ECS Fargate (API) | Lambda: 1M requests + 400k GB-s per month free |
| Objects | S3 | Covered by credits for new accounts (since 15 July 2025), not a permanent free tier |
| Relational DB | RDS for PostgreSQL | Paid per instance-hour; the legacy 12-month offer is described on the RDS page; new accounts use credits |
| Key-value | DynamoDB | 25 GB per Region free |
| Events | SQS / EventBridge | |
| Auth | Cognito | |
| Secrets | Secrets Manager | Per-secret pricing |
| Monitoring | CloudWatch | No free allowance is assumed in the estimator |
| Hosted AI | Bedrock | **Only after a privacy, licence and cost review** |

New accounts get up to USD 200 credit (100 at sign-up + up to 100 earned) and a 6-month free plan. 100 GB/month data transfer out is free. Calculator: https://calculator.aws/.

## PostgreSQL vs DynamoDB
FEMORA's health data is relational (users, cycles, symptoms, labs, consents, joins and ad-hoc reporting), so **PostgreSQL (RDS) is the primary store**. DynamoDB suits session state, rate-limit counters and idempotency keys. Don't choose it for its free allowance.

## Canada
ca-central-1 (Canada Central) and ca-west-1 (Calgary, opt-in).
