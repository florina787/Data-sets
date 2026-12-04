// The 13 layers of the FEMORA platform, from the person at the top to governance at the base.
import type { Status } from "./status";

export interface Layer { id: string; n: number; name: string; tagline: string; status: Status; exec: string; tech: string[]; components: string[] }

export const LAYERS: Layer[] = [
  { id: "experience", n: 1, name: "Experience", tagline: "Web, iOS and Android", status: "implemented",
    exec: "Where women meet FEMORA. The web app runs today; native apps are needed to read phone health data.",
    tech: ["React 19 + Vite progressive web app on GitHub Pages", "Native iOS (HealthKit) and Android (Health Connect) shells: not built"], components: ["Web app", "iOS app", "Android app"] },
  { id: "muse", n: 2, name: "Muse conversation engine", tagline: "Conversation-first intelligence", status: "implemented",
    exec: "Muse answers in plain language, asks at most one useful question, remembers context, and never diagnoses.",
    tech: ["Staged engine: safety → extraction → retrieval → intent → context → follow-up → plan → quality", "Conversation evaluation (140+ multi-turn scenarios) in CI; p95 ≈ 1 ms per turn", "Hosted model adapter written, disabled until a backend exists"], components: ["Intent", "Context", "Follow-ups", "Quality"] },
  { id: "safety", n: 3, name: "Safety & Guardian", tagline: "Runs first, on every message", status: "implemented",
    exec: "Crisis language, emergencies and urgent symptoms always lead to real help first.",
    tech: ["Independent rule module; overrides every other answer", "Country-aware crisis numbers; false-positive tests for figurative language"], components: ["Crisis", "Urgent symptoms", "Medication guard"] },
  { id: "knowledge", n: 4, name: "Knowledge & evidence", tagline: "Reviewed library with sources", status: "implemented",
    exec: "Every answer comes from reviewed content that cites public sources such as WHO, NHS and NICE.",
    tech: ["23 entries + glossary, 34 registered sources with review dates", "Population research labelled as population context, never as a personal prediction"], components: ["Library", "Source registry", "Glossary"] },
  { id: "timeline", n: 5, name: "Personal health timeline", tagline: "One history, many sources", status: "demonstration",
    exec: "Cycles, symptoms, lab results, wearable trends and conversations on one timeline she controls.",
    tech: ["Cycles and symptoms are implemented in the web app (on-device)", "Merged multi-source timeline shown here with synthetic data"], components: ["Cycles", "Symptoms", "Labs", "Wearables"] },
  { id: "clinical-lens", n: 6, name: "Clinical Lens", tagline: "Lab reports she uploads", status: "demonstration",
    exec: "Turns a lab report she uploads into confirmed, structured results. She confirms every value; nothing is invented.",
    tech: ["Extraction → validation (unit required) → user confirmation → FHIR-like Observation", "Production OCR and document storage need the secure backend"], components: ["Extract", "Validate", "Confirm", "Normalize"] },
  { id: "wearable-layer", n: 7, name: "Universal Wearable Data Layer", tagline: "Device-independent", status: "backend",
    exec: "One common format for sleep, heart rate, temperature and activity, whatever device she wears.",
    tech: ["Canonical schema with source, unit, time zone, confidence and provenance", "Normalization and de-duplication across sources"], components: ["Canonical schema", "Normalizer", "Dedupe"] },
  { id: "adapters", n: 8, name: "Integration adapters", tagline: "Platforms, vendor clouds, FHIR", status: "approval",
    exec: "Connectors to Apple Health, Health Connect and selected vendor APIs. Each needs approval or a native app.",
    tech: ["On-device: HealthKit, Health Connect, Samsung Health Data SDK", "Cloud OAuth: Oura, WHOOP, Withings, Polar, Garmin", "Clinical: patient-authorised FHIR access only"], components: ["HealthKit", "Health Connect", "Vendor OAuth", "FHIR"] },
  { id: "consent", n: 9, name: "Consent & identity", tagline: "She decides, per source", status: "backend",
    exec: "Separate, revocable consent for each source and each use. No consent, no data.",
    tech: ["Per-source, per-purpose consent records with audit", "Authentication with MFA; no portal passwords ever stored"], components: ["Accounts", "Consent ledger", "Revocation"] },
  { id: "api", n: 10, name: "Secure API backend", tagline: "FastAPI service", status: "backend",
    exec: "The private server that will hold accounts, tokens and records. It is not on GitHub Pages.",
    tech: ["FastAPI, server-side OAuth token storage, webhook receivers", "Hosted model calls made server-side only; no keys in the browser"], components: ["Auth", "Webhooks", "Muse API"] },
  { id: "store", n: 11, name: "Encrypted data store", tagline: "PostgreSQL", status: "backend",
    exec: "Encrypted storage with region choice (for example EU or US) and full deletion on request.",
    tech: ["PostgreSQL with encryption at rest, row-level access control", "Region-pinned deployments; backups with retention limits"], components: ["Records", "Tokens", "Audit log"] },
  { id: "governance", n: 12, name: "Governance & compliance", tagline: "Privacy by design", status: "research",
    exec: "Legal basis, data-protection assessments and regulatory review before any real health data is handled.",
    tech: ["GDPR Article 9 explicit consent; HIPAA applicability assessed case by case", "A cloud BAA alone does not make FEMORA HIPAA compliant"], components: ["DPIA", "Policies", "Audits"] },
  { id: "observability", n: 13, name: "Observability & cost control", tagline: "Measured, not guessed", status: "implemented",
    exec: "Latency, errors and cost tracked without ever logging what she said.",
    tech: ["Opt-in, text-free local diagnostics implemented", "Server metrics and cost dashboards need the backend"], components: ["Latency", "Errors", "Cost"] },
];

/** Paths animated on the architecture diagram: [from layer, to layer, label]. */
export const FLOWS: { id: string; label: string; path: string[] }[] = [
  { id: "conversation", label: "A conversation", path: ["experience", "safety", "muse", "knowledge", "timeline", "experience"] },
  { id: "wearable", label: "A night of sleep data", path: ["adapters", "consent", "wearable-layer", "timeline", "muse", "experience"] },
  { id: "lab", label: "An uploaded lab report", path: ["experience", "consent", "clinical-lens", "timeline", "muse", "experience"] },
];
