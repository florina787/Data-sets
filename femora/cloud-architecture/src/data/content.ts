// Lineage, devices, comparison, glossary and training content.
export type DataClass = "population" | "individual" | "evidence" | "device" | "ai";
export const CLASS_COLOR: Record<DataClass, string> = { population: "#5eead4", individual: "#c4b5fd", evidence: "#fcd34d", device: "#67e8f9", ai: "#f0abfc" };
export const CLASS_LABEL: Record<DataClass, string> = { population: "Population research", individual: "Individual health records", evidence: "Medical evidence", device: "Device data", ai: "AI-generated insights" };

export const PIPELINE = ["Device / user / research", "Consent & authentication", "Ingestion API", "Validation & normalisation", "Data classification", "Longitudinal health store", "Feature engineering", "Statistical intelligence", "Retrieval & context assembly", "AI gateway", "Muse", "FEMORA experience"];
export const PIPELINE_DETAIL: Record<string, string> = {
  "Device / user / research": "Three kinds of source: a user's own entries, her devices, and licensed population research. Each enters on its own path.",
  "Consent & authentication": "The user ID comes from a verified token. Each data type needs a matching consent scope; research data needs a licence check.",
  "Ingestion API": "FastAPI endpoints accept batches, check size and rate limits, and write raw payloads to a quarantine area first.",
  "Validation & normalisation": "Units, timestamps and ranges are checked. Values map to a canonical model (UCUM units, verified codes). Invalid records are quarantined, never guessed.",
  "Data classification": "Every record is tagged: population research, individual record, medical evidence, device data or AI insight. Classes are never merged.",
  "Longitudinal health store": "PostgreSQL holds the individual's history with provenance. Research lives in a separate store.",
  "Feature engineering": "Deterministic code derives baselines, cycle lengths, rolling averages and missing-data flags.",
  "Statistical intelligence": "Tested statistical methods produce trends, forecasts and associations, never causal claims.",
  "Retrieval & context assembly": "The backend selects the minimum consented context, attaches provenance and separates facts from inferences.",
  "AI gateway": "Routes the request (deterministic, RAG, local Qwen, advanced model or human escalation), enforces cost limits and checks outputs.",
  "Muse": "Explains results in plain language, cites evidence, and asks at most one useful question.",
  "FEMORA experience": "Dashboard, conversations and reports. AI-generated text is labelled as such.",
};

export interface LineageNode { id: string; label: string; cls: DataClass; x: number; y: number; detail: string }
export const LINEAGE: LineageNode[] = [
  { id: "nhanes", label: "NHANES files", cls: "population", x: 60, y: 60, detail: "CDC public-domain survey files (2013–2018). Downloaded by script; never committed." },
  { id: "agg", label: "Aggregate statistics", cls: "population", x: 260, y: 60, detail: "Survey-weighted Kaplan–Meier, prevalence tables. No row-level participant data leaves this step." },
  { id: "guides", label: "Clinical guidelines", cls: "evidence", x: 60, y: 160, detail: "Dated, attributable sources (e.g. NHS, NICE, WHO) curated and reviewed." },
  { id: "kb", label: "Knowledge base", cls: "evidence", x: 260, y: 160, detail: "Chunks with source, date and reviewer; embedded for retrieval." },
  { id: "log", label: "Symptom & cycle logs", cls: "individual", x: 60, y: 260, detail: "Patient-reported entries under her consent." },
  { id: "watch", label: "Apple Watch samples", cls: "device", x: 60, y: 350, detail: "HealthKit samples read on the phone with permission." },
  { id: "store", label: "Longitudinal store", cls: "individual", x: 260, y: 300, detail: "Canonical records with provenance: source, time, transformation, consent scope." },
  { id: "feat", label: "Baselines & features", cls: "individual", x: 450, y: 300, detail: "Deterministic calculations from her own history." },
  { id: "ctx", label: "Context package", cls: "ai", x: 620, y: 200, detail: "Minimal consented context: facts tagged as observed or inferred, each with provenance." },
  { id: "muse", label: "Muse answer", cls: "ai", x: 780, y: 200, detail: "Generated text, labelled as AI, citing the evidence and her data it used." },
];
export const LINEAGE_EDGES: [string, string][] = [["nhanes", "agg"], ["agg", "ctx"], ["guides", "kb"], ["kb", "ctx"], ["log", "store"], ["watch", "store"], ["store", "feat"], ["feat", "ctx"], ["ctx", "muse"]];

export const DEVICES = [
  { device: "Apple Watch", platform: "Apple HealthKit (on iPhone)", permission: "Per data type in the Health app", data: ["Heart rate", "Resting HR", "HRV (SDNN)", "Sleep stages", "Wrist temperature", "Cycle tracking", "Steps"], frequency: "As recorded; background delivery when allowed", format: "Canonical observation; HRV kept as SDNN", quality: "No cloud API: needs a native iOS app. Wrist temperature isn't core body temperature." },
  { device: "Samsung Galaxy Watch", platform: "Android Health Connect (or Samsung Health Data SDK after partner approval)", permission: "Android runtime permission per record type", data: ["Heart rate", "Sleep", "Steps", "HRV (RMSSD)", "Skin temperature"], frequency: "Change-token sync", format: "Canonical observation; HRV kept as RMSSD", quality: "RMSSD and SDNN are not interchangeable." },
  { device: "Fitbit", platform: "Google Health API (Google OAuth 2.0)", permission: "OAuth scopes", data: ["Activity", "Sleep", "Heart rate", "HRV"], frequency: "Polling / notifications", format: "Canonical observation", quality: "Legacy Fitbit Web API was turned off on 30 Oct 2026." },
  { device: "Garmin", platform: "Garmin Connect Developer Program", permission: "OAuth after programme approval", data: ["Daily summaries", "Sleep", "Stress", "Women's health"], frequency: "Push to registered endpoint", format: "Canonical observation", quality: "Requires approval; Enterprise access on commercial terms." },
  { device: "Oura Ring", platform: "Oura API v2 (OAuth 2.0)", permission: "OAuth scopes (daily, heartrate, …)", data: ["Sleep", "Readiness", "Temperature deviation", "Heart rate"], frequency: "Daily summaries + webhooks", format: "Canonical observation", quality: "Gen3+ users without a membership can't share via the API." },
  { device: "Future devices", platform: "Adapter interface", permission: "Per vendor", data: ["Any mapped metric"], frequency: "Per vendor", format: "Canonical observation", quality: "New adapter only; the intelligence layer doesn't change." },
];

export const COMPARE: { area: string; gcp: string; aws: string; note?: string }[] = [
  { area: "New-customer credit", gcp: "USD 300 Welcome credit for 90 days (verified)", aws: "Up to USD 200 credits; free plan for 6 months (verified)", note: "Promotions aren't a reason to choose a provider." },
  { area: "Serverless containers / API", gcp: "Cloud Run: 2M requests + 180k vCPU-s + 360k GB-s free monthly (verified)", aws: "Lambda: 1M requests + 400k GB-s free monthly (verified); API Gateway billed per request" },
  { area: "Containers (long-running)", gcp: "Cloud Run services / GKE Autopilot", aws: "ECS Fargate / EKS" },
  { area: "PostgreSQL", gcp: "Cloud SQL: no Always Free tier (30-day trial)", aws: "RDS: legacy 12-month free tier described; new accounts use credits", note: "Both are paid once real users depend on them." },
  { area: "NoSQL", gcp: "Firestore", aws: "DynamoDB: 25 GB free per Region (verified)", note: "Don't choose DynamoDB for its free allowance if access patterns are relational." },
  { area: "Object storage", gcp: "Cloud Storage: 5 GB free, US regions only (verified)", aws: "S3: covered by credits for new accounts" },
  { area: "Analytics", gcp: "BigQuery: 1 TiB queries + 10 GiB storage free monthly (verified)", aws: "Athena on S3 (pay per query) / Redshift Serverless" },
  { area: "Events & queues", gcp: "Pub/Sub: 10 GiB messages free monthly (verified)", aws: "SQS / EventBridge" },
  { area: "Authentication", gcp: "Identity Platform", aws: "Cognito" },
  { area: "Monitoring", gcp: "Cloud Logging: first 50 GiB/project/month free (verified)", aws: "CloudWatch" },
  { area: "Secrets", gcp: "Secret Manager: 6 versions + 10k operations free (verified)", aws: "Secrets Manager (per-secret pricing)" },
  { area: "AI services", gcp: "Vertex AI / Gemini platform; $300 credit can't pay for it on sign-ups after 16 Nov 2026 (verified)", aws: "Bedrock / SageMaker", note: "FEMORA starts with local Qwen; hosted AI only after cost and privacy review." },
  { area: "Canadian regions", gcp: "Montréal (northamerica-northeast1), Toronto (northamerica-northeast2) (verified)", aws: "Canada Central (ca-central-1), Calgary (ca-west-1, opt-in) (verified)" },
  { area: "Data residency", gcp: "Choose Canadian regions per service; some managed AI services may not be available in Canada", aws: "Same: check each service's regional availability" },
  { area: "Scaling", gcp: "Cloud Run scales to zero and out automatically", aws: "Lambda scales per request; Fargate for steady load" },
  { area: "Operational complexity", gcp: "Lower for a container-first team", aws: "Broader service menu; more configuration" },
  { area: "Lock-in", gcp: "Low if FastAPI + PostgreSQL + S3-compatible patterns are kept", aws: "Low with the same discipline; higher with DynamoDB/Lambda-specific code" },
];

export const GLOSSARY: [string, string][] = [
  ["AI gateway", "A single internal interface to language models that applies routing, limits, logging and output checks."],
  ["Always Free", "Google Cloud's ongoing monthly allowances; separate from the time-limited $300 credit."],
  ["Context assembly", "Backend step that selects the minimal, consented, provenance-tagged information sent to a model."],
  ["Data lineage", "The record of where a value came from and every transformation applied to it."],
  ["Deterministic", "Same input, same output. Used for calculations, never left to a language model."],
  ["FHIR R4", "HL7's standard for exchanging health records as resources (Observation, Condition, etc.)."],
  ["Fine-tuning", "Further training a model on examples. Full fine-tuning updates all weights; LoRA/QLoRA train small adapters."],
  ["GGUF", "File format used by llama.cpp for quantised models."],
  ["KV cache", "Memory a model uses to remember the conversation so far; grows with context length."],
  ["LoRA / QLoRA", "Low-rank adapters trained on top of a frozen model; QLoRA keeps the base model 4-bit quantised to save memory."],
  ["PHIPA / PIPEDA", "Ontario and federal Canadian privacy laws; applicability needs legal assessment."],
  ["Provenance", "Who or what produced a value, when, how, and under which consent."],
  ["Quantisation", "Storing model weights with fewer bits (e.g. 4-bit) to reduce memory, with some quality cost."],
  ["RAG", "Retrieval-augmented generation: fetch relevant documents and give them to the model to ground its answer."],
  ["Read replica", "A read-only copy of a database that serves queries to reduce load on the primary."],
  ["SMART on FHIR", "OAuth-based standard for apps to connect to EHRs and read FHIR data with patient or clinician authorisation."],
  ["Tier 1 / Tier 2 pricing", "Cloud Run region price bands; Toronto and Montréal are Tier 2."],
  ["UCUM", "Unified Code for Units of Measure, used to standardise units."],
];

export const TECHNIQUES = [
  { name: "Prompt engineering", what: "Instructions and examples in the prompt.", data: "None beyond examples", cost: "Free", when: "Always first", risk: "Low" },
  { name: "RAG", what: "Retrieve curated evidence and include it in the prompt.", data: "Curated knowledge base", cost: "Low", when: "Factual / evidence questions", risk: "Low: answers cite sources" },
  { name: "Supervised fine-tuning", what: "Train on input→output examples.", data: "Hundreds to thousands of reviewed examples", cost: "Medium", when: "Consistent style or format the prompt can't achieve", risk: "Medium: can learn errors in examples" },
  { name: "LoRA", what: "Train small adapter matrices; base model frozen.", data: "Same as SFT", cost: "Lower GPU memory", when: "Most fine-tuning needs", risk: "Medium" },
  { name: "QLoRA", what: "LoRA on a 4-bit quantised base model.", data: "Same as SFT", cost: "Lowest GPU memory", when: "Limited hardware", risk: "Medium; slight quality trade-off" },
  { name: "Full fine-tuning", what: "Update every weight.", data: "Large curated dataset", cost: "High (≈16 bytes/parameter of GPU memory)", when: "Rarely justified for FEMORA", risk: "High: forgetting, cost" },
  { name: "Statistical modelling", what: "Classical models (survival, regression) on structured data.", data: "Tabular research data", cost: "Free (CPU)", when: "Population figures, forecasts", risk: "Low with validation; associations only" },
];
