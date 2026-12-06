// One definition per architecture component. Diagrams, stages, the growth simulator and the side panel all read from here.
export type StageId = "prototype" | "early" | "growth" | "expansion" | "enterprise";
export const STAGE_ORDER: StageId[] = ["prototype", "early", "growth", "expansion", "enterprise"];
export type Platform = "local" | "gcp" | "aws" | "hybrid";
export type Layer = "client" | "edge" | "app" | "data" | "ai" | "ops";
export const LAYER_LABEL: Record<Layer, string> = { client: "Clients & sources", edge: "Edge & identity", app: "Application", data: "Data", ai: "Intelligence", ops: "Operations & security" };
export type Cost = "free" | "free-tier" | "paid" | "local";
export const COST_LABEL: Record<Cost, string> = { free: "Free", "free-tier": "Free tier, then paid", paid: "Paid", local: "Local hardware ($0 cloud)" };

export interface Component {
  id: string; label: string; layer: Layer; from: StageId; minUsers: number;
  impl: Record<Platform, string>; cost: Record<Platform, Cost>;
  what: string; why: string; stores: string; limit: string; replaceWhen: string; alternatives: string[]; trigger: string;
}

export const COMPONENTS: Component[] = [
  { id: "web", label: "React web app", layer: "client", from: "prototype", minUsers: 1,
    impl: { local: "Vite dev server + GitHub Pages", gcp: "GitHub Pages", aws: "GitHub Pages", hybrid: "GitHub Pages" }, cost: { local: "free", gcp: "free", aws: "free", hybrid: "free" },
    what: "The FEMORA interface and this architecture site.", why: "Static hosting is free and fast, and keeps the public demo separate from any health data.", stores: "Nothing sensitive: static files only.",
    limit: "GitHub Pages is static, has soft bandwidth limits and isn't meant for commercial SaaS.", replaceWhen: "The product needs a signed-in app with a custom domain and its own CDN policy.", alternatives: ["Cloud Storage + Cloud CDN", "S3 + CloudFront", "Firebase Hosting"], trigger: "Public product launch" },
  { id: "devices", label: "Wearables & phone", layer: "client", from: "prototype", minUsers: 1,
    impl: { local: "Mock connectors + synthetic data", gcp: "Native iOS/Android apps", aws: "Native iOS/Android apps", hybrid: "Native iOS/Android apps" }, cost: { local: "free", gcp: "paid", aws: "paid", hybrid: "paid" },
    what: "Apple Health, Health Connect and vendor APIs deliver device data.", why: "Wearable data is read on the phone (HealthKit, Health Connect) or through vendor OAuth.", stores: "Device-side; FEMORA keeps only what the user permits.",
    limit: "Not every metric is available from every vendor; some need partner approval.", replaceWhen: "Never replaced; new adapters are added.", alternatives: ["Vendor OAuth APIs", "Aggregators under contract"], trigger: "First real wearable user (needs native apps: Apple USD 99/yr, Google Play USD 25 once)" },
  { id: "research", label: "Research data", layer: "client", from: "prototype", minUsers: 1,
    impl: { local: "Local files (NHANES)", gcp: "Separate bucket + BigQuery dataset", aws: "Separate S3 bucket + Athena", hybrid: "Separate store" }, cost: { local: "local", gcp: "free-tier", aws: "paid", hybrid: "free-tier" },
    what: "Licensed population research (NHANES today) and derived aggregate statistics.", why: "Gives population context; kept physically and logically separate from user data.", stores: "Public-domain survey files, data dictionary, quality reports, aggregate tables.",
    limit: "Population figures never describe an individual.", replaceWhen: "When adding restricted datasets, which need data-use agreements first.", alternatives: ["Hugging Face datasets (public, licensed only)"], trigger: "Always present; licence checked per dataset" },
  { id: "cdn", label: "CDN", layer: "edge", from: "expansion", minUsers: 10000,
    impl: { local: "—", gcp: "Cloud CDN", aws: "CloudFront", hybrid: "Cloud CDN or CloudFront" }, cost: { local: "free", gcp: "paid", aws: "paid", hybrid: "paid" },
    what: "Caches static assets close to users.", why: "Lower latency and egress cost at scale.", stores: "Cached public assets only, never health data.", limit: "Cache invalidation and cost per GB served.", replaceWhen: "—", alternatives: ["Cloudflare"], trigger: "Static traffic or latency complaints grow" },
  { id: "auth", label: "Identity & auth", layer: "edge", from: "early", minUsers: 100,
    impl: { local: "Dev-only signed tokens", gcp: "Identity Platform", aws: "Cognito", hybrid: "Managed OIDC provider" }, cost: { local: "free", gcp: "free-tier", aws: "free-tier", hybrid: "free-tier" },
    what: "Sign-in, token issue and validation.", why: "Every request must map to a verified user ID; the backend never trusts a user ID sent by the client.", stores: "Accounts and credentials (hashed), managed by the provider.",
    limit: "Monthly-active-user pricing beyond the free allowance.", replaceWhen: "Enterprise customers require SSO/SAML with their own identity provider.", alternatives: ["Auth0", "Keycloak (self-hosted)", "Firebase Auth"], trigger: "First external users" },
  { id: "gateway", label: "API gateway / rate limits", layer: "edge", from: "early", minUsers: 100,
    impl: { local: "FastAPI middleware", gcp: "Cloud Run ingress + middleware", aws: "API Gateway", hybrid: "Gateway of the API host" }, cost: { local: "free", gcp: "free-tier", aws: "paid", hybrid: "paid" },
    what: "TLS, request limits, request size limits, routing.", why: "Protects the API and the budget.", stores: "Nothing persistent.", limit: "Per-request charges (API Gateway).", replaceWhen: "Multiple services need central policy.", alternatives: ["Cloud Endpoints / API Gateway (GCP)", "Envoy"], trigger: "Public API exposure" },
  { id: "api", label: "FastAPI service", layer: "app", from: "prototype", minUsers: 1,
    impl: { local: "FastAPI in Docker", gcp: "Cloud Run", aws: "Lambda (events) / ECS Fargate (API)", hybrid: "Containers" }, cost: { local: "local", gcp: "free-tier", aws: "free-tier", hybrid: "paid" },
    what: "Ingestion, consent checks, timeline, context assembly, AI gateway.", why: "All data access goes through tested code, never directly from the browser or the model.", stores: "Stateless.",
    limit: "Cold starts on scale-to-zero; request timeouts.", replaceWhen: "Measured latency or concurrency limits are reached: split into services.", alternatives: ["Django", "Node/Express"], trigger: "Always present" },
  { id: "workers", label: "Background workers", layer: "app", from: "growth", minUsers: 1000,
    impl: { local: "Same process", gcp: "Cloud Run jobs / workers", aws: "Lambda / ECS workers", hybrid: "Container workers" }, cost: { local: "free", gcp: "free-tier", aws: "free-tier", hybrid: "paid" },
    what: "Wearable syncs, normalisation, baselines, reports.", why: "Keeps slow work out of user-facing requests.", stores: "Stateless.", limit: "Need idempotency and retries.", replaceWhen: "—", alternatives: ["Celery + Redis"], trigger: "Sync jobs slow the API" },
  { id: "queue", label: "Queue / events", layer: "app", from: "growth", minUsers: 1000,
    impl: { local: "—", gcp: "Pub/Sub", aws: "SQS + EventBridge", hybrid: "Managed queue" }, cost: { local: "free", gcp: "free-tier", aws: "free-tier", hybrid: "free-tier" },
    what: "Buffers ingestion events between the API and workers.", why: "Absorbs bursts (e.g. many devices syncing at once).", stores: "Messages, briefly; no long-term health data.", limit: "Ordering and duplicate delivery must be handled.", replaceWhen: "Very high event volume: streaming platform.", alternatives: ["Kafka", "Postgres-backed queue (early)"], trigger: "Background work needs retries" },
  { id: "cache", label: "Cache", layer: "app", from: "growth", minUsers: 5000,
    impl: { local: "—", gcp: "Memorystore (Redis)", aws: "ElastiCache", hybrid: "Managed Redis" }, cost: { local: "free", gcp: "paid", aws: "paid", hybrid: "paid" },
    what: "Caches frequent reads such as dashboard summaries.", why: "Only when measurements show database load is the bottleneck.", stores: "Short-lived derived data; encrypted; no raw records.", limit: "Always-on cost; cache consistency.", replaceWhen: "—", alternatives: ["Postgres materialised views (cheaper first step)"], trigger: "Database read latency measured high" },
  { id: "db", label: "PostgreSQL", layer: "data", from: "prototype", minUsers: 1,
    impl: { local: "Local PostgreSQL (SQLite for isolated tests)", gcp: "Cloud SQL for PostgreSQL", aws: "RDS PostgreSQL", hybrid: "Managed PostgreSQL" }, cost: { local: "local", gcp: "paid", aws: "paid", hybrid: "paid" },
    what: "Longitudinal health store: profiles, cycles, symptoms, observations, consent, provenance.", why: "Health data is relational and needs transactions, constraints and joins.", stores: "Individual health records (sensitive).",
    limit: "Managed instances are always-on and billed: neither Cloud SQL nor RDS is free long-term.", replaceWhen: "Single-instance limits: add replicas, then partitioning.", alternatives: ["DynamoDB for simple key-value access patterns", "AlloyDB / Aurora at large scale"], trigger: "Real users need backups and uptime" },
  { id: "pooler", label: "Connection pooling", layer: "data", from: "growth", minUsers: 3000,
    impl: { local: "—", gcp: "PgBouncer / Cloud SQL connector", aws: "RDS Proxy", hybrid: "PgBouncer" }, cost: { local: "free", gcp: "paid", aws: "paid", hybrid: "paid" },
    what: "Shares database connections across many API instances.", why: "Serverless scaling can exhaust database connections.", stores: "Nothing.", limit: "—", replaceWhen: "—", alternatives: [], trigger: "Connection errors under load" },
  { id: "replica", label: "Read replicas", layer: "data", from: "expansion", minUsers: 20000,
    impl: { local: "—", gcp: "Cloud SQL read replicas", aws: "RDS read replicas", hybrid: "Replicas" }, cost: { local: "free", gcp: "paid", aws: "paid", hybrid: "paid" },
    what: "Serve read-heavy queries (dashboards, reports).", why: "Only when reads dominate and the primary is saturated.", stores: "Copy of the database.", limit: "Replication lag.", replaceWhen: "—", alternatives: ["Caching first"], trigger: "Primary CPU consistently high from reads" },
  { id: "objects", label: "Object storage", layer: "data", from: "early", minUsers: 100,
    impl: { local: "Local disk", gcp: "Cloud Storage", aws: "S3", hybrid: "Object storage" }, cost: { local: "local", gcp: "free-tier", aws: "free-tier", hybrid: "paid" },
    what: "Documents, raw wearable exports, backups, model files.", why: "Cheap durable storage; lifecycle rules move old data to colder classes.", stores: "User documents (sensitive, encrypted), raw exports, backups.",
    limit: "GCP's free 5 GB applies only to US regions; a Toronto bucket is billed.", replaceWhen: "—", alternatives: [], trigger: "First uploaded documents" },
  { id: "lifecycle", label: "Lifecycle & retention", layer: "data", from: "expansion", minUsers: 10000,
    impl: { local: "Manual", gcp: "Object Lifecycle Management", aws: "S3 Lifecycle", hybrid: "Lifecycle rules" }, cost: { local: "free", gcp: "free", aws: "free", hybrid: "free" },
    what: "Moves or deletes data automatically by age.", why: "Enforces retention policy and cuts storage cost.", stores: "Rules only.", limit: "Minimum storage durations on cold classes.", replaceWhen: "—", alternatives: [], trigger: "Storage cost grows month over month" },
  { id: "analytics", label: "Analytics warehouse", layer: "data", from: "early", minUsers: 500,
    impl: { local: "pandas / DuckDB", gcp: "BigQuery", aws: "Athena on S3", hybrid: "Warehouse" }, cost: { local: "local", gcp: "free-tier", aws: "paid", hybrid: "free-tier" },
    what: "Aggregate and research analytics, separate from the operational database.", why: "Heavy queries must not slow the app; de-identified aggregates only.", stores: "Research tables and de-identified aggregates.", limit: "Per-query billing beyond free allowances.", replaceWhen: "—", alternatives: ["Redshift Serverless", "DuckDB on files"], trigger: "Analytics queries slow the operational database" },
  { id: "features", label: "Feature engineering", layer: "ai", from: "prototype", minUsers: 1,
    impl: { local: "Python module", gcp: "Worker on Cloud Run", aws: "Worker on Lambda/ECS", hybrid: "Workers" }, cost: { local: "local", gcp: "free-tier", aws: "free-tier", hybrid: "paid" },
    what: "Baselines, cycle statistics, trends: deterministic, tested code.", why: "Numbers must be correct and reproducible; the LLM never calculates them.", stores: "Derived features with provenance.", limit: "—", replaceWhen: "—", alternatives: [], trigger: "Always present" },
  { id: "context", label: "Context assembly", layer: "ai", from: "prototype", minUsers: 1,
    impl: { local: "Python module", gcp: "In the API service", aws: "In the API service", hybrid: "In the API service" }, cost: { local: "local", gcp: "free-tier", aws: "free-tier", hybrid: "paid" },
    what: "Builds the minimal, consented, provenance-tagged context for Muse.", why: "The model never queries the database itself.", stores: "Nothing persistent.", limit: "—", replaceWhen: "—", alternatives: [], trigger: "Always present" },
  { id: "rag", label: "Knowledge base (RAG)", layer: "ai", from: "early", minUsers: 100,
    impl: { local: "pgvector in local Postgres", gcp: "pgvector in Cloud SQL", aws: "pgvector in RDS", hybrid: "pgvector" }, cost: { local: "local", gcp: "paid", aws: "paid", hybrid: "paid" },
    what: "Curated, dated medical evidence with sources.", why: "Answers cite real evidence instead of model memory.", stores: "Public medical evidence chunks and embeddings; no user data.", limit: "Curation effort; re-embedding when models change.", replaceWhen: "Very large corpora: dedicated vector store.", alternatives: ["Vertex AI Vector Search", "OpenSearch"], trigger: "Muse answers evidence questions" },
  { id: "llm", label: "AI gateway + model", layer: "ai", from: "prototype", minUsers: 1,
    impl: { local: "Gateway → local Qwen (llama.cpp)", gcp: "Gateway → self-hosted Qwen; hosted model only after review", aws: "Gateway → self-hosted Qwen; Bedrock only after review", hybrid: "Gateway → local or hosted by policy" }, cost: { local: "local", gcp: "paid", aws: "paid", hybrid: "paid" },
    what: "One interface to any model; routing, limits, logging and output checks.", why: "Models can change without rewriting Muse.", stores: "Request metadata and audit logs; no training on user data.", limit: "GPU serving is the largest variable cost.", replaceWhen: "Evaluation shows a better model.", alternatives: ["vLLM", "Ollama", "managed endpoints"], trigger: "Always present" },
  { id: "secrets", label: "Secrets", layer: "ops", from: "early", minUsers: 100,
    impl: { local: ".env (never committed)", gcp: "Secret Manager", aws: "Secrets Manager", hybrid: "Secrets manager" }, cost: { local: "free", gcp: "free-tier", aws: "paid", hybrid: "paid" },
    what: "API keys, database passwords, OAuth secrets.", why: "No secrets in code, images or front-end bundles.", stores: "Secrets, encrypted.", limit: "Per-secret pricing.", replaceWhen: "—", alternatives: ["Vault"], trigger: "First deployed secret" },
  { id: "monitoring", label: "Logs & monitoring", layer: "ops", from: "early", minUsers: 100,
    impl: { local: "Local logs", gcp: "Cloud Logging + Monitoring", aws: "CloudWatch", hybrid: "Managed observability" }, cost: { local: "free", gcp: "free-tier", aws: "paid", hybrid: "paid" },
    what: "Errors, latency, cost and usage metrics; alerts.", why: "Scaling decisions are based on measurement.", stores: "Operational logs without health content.", limit: "Log-volume pricing.", replaceWhen: "Advanced tracing needs at enterprise scale.", alternatives: ["Grafana stack", "Sentry"], trigger: "First real users" },
  { id: "audit", label: "Audit log & consent", layer: "ops", from: "early", minUsers: 100,
    impl: { local: "Postgres tables", gcp: "Postgres + Cloud Audit Logs", aws: "Postgres + CloudTrail", hybrid: "Postgres + cloud audit" }, cost: { local: "local", gcp: "free-tier", aws: "paid", hybrid: "paid" },
    what: "Who accessed what, when and under which consent.", why: "Required for trust, investigations and privacy obligations.", stores: "Append-only access and consent events.", limit: "Grows forever: needs retention rules.", replaceWhen: "—", alternatives: [], trigger: "First real users" },
  { id: "backups", label: "Backups & recovery", layer: "ops", from: "early", minUsers: 100,
    impl: { local: "pg_dump to second disk", gcp: "Cloud SQL automated backups", aws: "RDS automated backups", hybrid: "Managed backups" }, cost: { local: "local", gcp: "paid", aws: "paid", hybrid: "paid" },
    what: "Point-in-time recovery; tested restores.", why: "Real users' data must survive mistakes and outages.", stores: "Encrypted database copies.", limit: "Restore time; cost scales with size × retention.", replaceWhen: "—", alternatives: [], trigger: "First real users" },
  { id: "cicd", label: "CI/CD + staging", layer: "ops", from: "growth", minUsers: 1000,
    impl: { local: "GitHub Actions (tests)", gcp: "GitHub Actions → Cloud Run", aws: "GitHub Actions → AWS", hybrid: "GitHub Actions" }, cost: { local: "free-tier", gcp: "free-tier", aws: "free-tier", hybrid: "free-tier" },
    what: "Automated tests, builds and deploys; separate staging and production.", why: "Safe, repeatable releases.", stores: "Build artefacts only.", limit: "Actions minutes on private repos.", replaceWhen: "—", alternatives: ["Cloud Build", "CodePipeline"], trigger: "More than one developer or weekly releases" },
  { id: "fhir", label: "FHIR / SMART integration", layer: "edge", from: "enterprise", minUsers: 100000,
    impl: { local: "—", gcp: "Cloud Healthcare API (FHIR R4) or app-level", aws: "HealthLake or app-level", hybrid: "App-level SMART on FHIR" }, cost: { local: "free", gcp: "paid", aws: "paid", hybrid: "paid" },
    what: "Hospital record exchange using FHIR R4 and SMART on FHIR.", why: "Enterprise and hospital partners require standards-based integration.", stores: "Clinical resources with provenance.", limit: "Each hospital/EHR registration is separate.", replaceWhen: "—", alternatives: ["Partner aggregators"], trigger: "Contracted hospital partner" },
  { id: "dr", label: "Multi-region DR", layer: "ops", from: "enterprise", minUsers: 100000,
    impl: { local: "—", gcp: "Cross-region replica (Montréal ↔ Toronto)", aws: "Cross-region (ca-central-1 ↔ ca-west-1)", hybrid: "Cross-region" }, cost: { local: "free", gcp: "paid", aws: "paid", hybrid: "paid" },
    what: "Disaster recovery in a second Canadian region.", why: "Contractual availability and data-residency requirements.", stores: "Replicated data.", limit: "Roughly doubles database cost.", replaceWhen: "—", alternatives: [], trigger: "Availability written into contracts" },
  { id: "idp", label: "Enterprise SSO", layer: "edge", from: "enterprise", minUsers: 100000,
    impl: { local: "—", gcp: "Workforce identity federation / SAML", aws: "IAM Identity Center / SAML", hybrid: "SAML/OIDC federation" }, cost: { local: "free", gcp: "paid", aws: "paid", hybrid: "paid" },
    what: "Clinician and partner staff sign in with their organisation's identity.", why: "Enterprise customers require it.", stores: "Federation config.", limit: "—", replaceWhen: "—", alternatives: ["Okta", "Entra ID"], trigger: "B2B customer" },
];

export const EDGES: [string, string][] = [
  ["web", "gateway"], ["devices", "gateway"], ["web", "cdn"], ["gateway", "auth"], ["gateway", "api"], ["devices", "api"], ["web", "api"],
  ["api", "db"], ["api", "objects"], ["api", "queue"], ["queue", "workers"], ["workers", "db"], ["api", "cache"], ["api", "pooler"], ["pooler", "db"], ["db", "replica"],
  ["objects", "lifecycle"], ["research", "analytics"], ["db", "features"], ["features", "context"], ["rag", "context"], ["context", "llm"], ["api", "context"],
  ["api", "secrets"], ["api", "monitoring"], ["api", "audit"], ["db", "backups"], ["db", "dr"], ["fhir", "api"], ["idp", "auth"], ["cicd", "api"], ["research", "rag"], ["db", "analytics"],
];

export const STAGES: { id: StageId; name: string; users: string; storage: string; goal: string; target: string; limitations: string[]; checklist: string[] }[] = [
  { id: "prototype", name: "Prototype", users: "1–100", storage: "< 5 GB", goal: "Build FEMORA with a $0 infrastructure target.", target: "$0 / month",
    limitations: ["Runs on one machine: no uptime guarantee", "Not for real users' health data", "Local Qwen speed depends on the laptop's RAM and CPU/GPU"],
    checklist: ["Docker Compose with FastAPI + PostgreSQL", "Migrations that run on PostgreSQL", "Synthetic data in every public demo", "Research files kept outside the repository", "Measure local Qwen latency on the actual laptop"] },
  { id: "early", name: "Early launch", users: "100–1,000", storage: "5–25 GB", goal: "Separate frontend, backend, database and storage; real users with consent.", target: "Free tiers + small paid database",
    limitations: ["Managed PostgreSQL is paid from day one after any trial", "Scale-to-zero compute has cold starts"],
    checklist: ["Authentication with verified tokens", "Consent records and audit log", "Automated backups and one tested restore", "Rate limits and request size limits", "Retention policy written down", "Privacy assessment started (PIPEDA/PHIPA)"] },
  { id: "growth", name: "Growth", users: "1,000–10,000", storage: "25–250 GB", goal: "Independently scalable services and background processing.", target: "Low hundreds USD / month (estimate)",
    limitations: ["Operational work grows: on-call, upgrades", "Model inference latency becomes visible"],
    checklist: ["Queue + workers for ingestion", "Indexes reviewed with real query plans", "Connection pooling", "Staging and production environments", "CI/CD with tests", "Model routing with cost limits"] },
  { id: "expansion", name: "Expansion", users: "10,000–100,000", storage: "250 GB–2 TB", goal: "Horizontal scale, event-driven ingestion, separate analytics.", target: "Measured; typically four figures USD (estimate)",
    limitations: ["Database becomes the main cost and bottleneck", "GPU serving cost if self-hosting models"],
    checklist: ["Read replicas only if reads dominate", "Lifecycle policies on object storage", "CDN for static assets", "Alerting on latency, errors and spend", "Tenant isolation tests", "Inference autoscaling"] },
  { id: "enterprise", name: "Enterprise", users: "100,000+", storage: "2 TB+", goal: "High availability, disaster recovery, hospital integration and governance.", target: "Contract- and SLA-driven",
    limitations: ["Compliance programme and audits", "Each hospital integration is a project"],
    checklist: ["Multi-region disaster recovery", "Enterprise SSO", "SMART on FHIR / FHIR R4", "Model evaluation and governance board", "External security audit", "Documented incident response"] },
];

export const stageIndex = (s: StageId) => STAGE_ORDER.indexOf(s);
export const activeAt = (stage: StageId) => COMPONENTS.filter((c) => stageIndex(c.from) <= stageIndex(stage));
export const stageForUsers = (u: number): StageId => (u <= 100 ? "prototype" : u <= 1000 ? "early" : u <= 10000 ? "growth" : u <= 100000 ? "expansion" : "enterprise");
export const componentById = (id: string) => COMPONENTS.find((c) => c.id === id);
