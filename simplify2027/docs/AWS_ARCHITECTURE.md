# AWS target architecture (designed, not deployed)

**Status: DESIGNED.** The Terraform in `infra/terraform/` is a template.

- It has **not** been applied.
- No AWS account was used.
- No cost was incurred.

`terraform plan` should be run only by an authorised platform team in a sandbox account.

## Components
| Layer | Service | Purpose |
|---|---|---|
| Ingestion | AWS Glue jobs + AppFlow (Workday), Lambda (Jira/Confluence REST) | Read-only extracts under a data-sharing agreement |
| Storage | S3 data lake: `bronze/`, `silver/`, `gold/` buckets, SSE-KMS, versioning, Object Lock on bronze | Immutable evidence; never silently overwritten |
| Catalog and governance | Glue Data Catalog + Lake Formation (column-level: protected attributes restricted) | RBAC; protected characteristics only for aggregate screening |
| Data quality | Glue Data Quality rules (mirrors `lake.dq_checks`) | Block promotion on failure |
| Compute (engine) | ECS Fargate task running `simplify.cli` (CPU only; ~2 min) | Scenario runs, quarterly refresh |
| API and UI | ECS Fargate service behind ALB + AWS WAF; Cognito (SAML to the corporate IdP) | Authenticated access, roles mapped to RBAC |
| ML | SageMaker Pipelines (train, evaluate, fairness gate), Model Registry with manual approval | "Do not auto-deploy a model that fails evaluation" |
| LLM | Option A: Bedrock (managed); option B: Qwen on SageMaker endpoint or EC2 GPU (g5) | Chosen in War Room S5; numeric guard unchanged |
| Retrieval | OpenSearch Serverless (BM25 + vector) | Replaces the in-memory index |
| Secrets | Secrets Manager (OAuth client credentials), referenced by ARN in task definitions | No credentials in code, logs or frontend |
| Audit and monitoring | CloudTrail, CloudWatch Logs (PII-redacted), AWS Config | Audit trail for every scenario and decision |
| Network | Private subnets, VPC endpoints for S3/Secrets/Bedrock, no public data buckets | |

## Data flow
1. HRIS, Jira and Confluence extracts land in S3 bronze (object lock).
2. Glue jobs transform bronze to silver and silver to gold, with data-quality gates.
3. The Fargate engine reads gold and writes scenario results to S3 and the RDS scenario store.
4. The API serves the UI.
5. The assistant calls Bedrock or Qwen only with tool outputs. The model never receives record-level data.

## Cost guardrails
- AWS Budgets alarms.
- Fargate tasks scale to zero outside runs.
- Bedrock spend is capped by token budgets per role.
