// Roadmap. Phases 0–5 are the platform plan; phase 6 is the later wearable expansion.
// No dates are promised: each phase starts only when the previous go/no-go is met.
import type { Status } from "./status";

export interface Phase { n: number; name: string; status: Status; goal: string; build: string[]; wearables: string[]; go: string[]; noGo: string[] }

export const ROADMAP: Phase[] = [
  { n: 0, name: "Foundation (today)", status: "implemented", goal: "Prove the experience safely, with no real health records leaving the device.",
    build: ["Muse engine, safety, knowledge library, evaluation in CI", "Public web app on GitHub Pages; synthetic demos"],
    wearables: ["Vendor capability registry with sources", "Canonical wearable schema designed"],
    go: ["Muse evaluation passing", "No secrets in the public artifact", "Leadership approves Phase 1 budget"], noGo: ["Any real health record would need to go to GitHub Pages"] },
  { n: 1, name: "Secure backend", status: "backend", goal: "Stand up the private server before any real data is handled.",
    build: ["FastAPI service, PostgreSQL with encryption at rest, region choice", "Accounts with MFA, consent ledger, audit log, deletion"],
    wearables: ["Server-side OAuth token storage and webhook receivers"],
    go: ["Security review passed", "Data-protection impact assessment done", "Legal basis confirmed per launch region"], noGo: ["Compliance review identifies blocking obligations without a plan"] },
  { n: 2, name: "Native apps + platform health data", status: "native", goal: "Read phone health data with her permission.",
    build: ["iOS app (HealthKit) and Android app (Health Connect)", "On-device first; sync only what she consents to"],
    wearables: ["Apple Health, Health Connect, Samsung Health Data SDK adapters"],
    go: ["App Store and Play review passed", "Consent flows tested with real users"], noGo: ["Platform review rejects the health use case"] },
  { n: 3, name: "Clinical Lens (production)", status: "backend", goal: "Structured lab results from documents she uploads.",
    build: ["Server-side OCR and extraction with confirmation on every value", "FHIR-shaped storage; unit-required validation"],
    wearables: [],
    go: ["Extraction accuracy measured on a consented test set", "Zero invented values in evaluation"], noGo: ["Accuracy below the agreed threshold"] },
  { n: 4, name: "Selected vendor APIs", status: "approval", goal: "Add the wearables women actually use, one approval at a time.",
    build: ["Vendor OAuth integrations behind the Universal Wearable Data Layer"],
    wearables: ["Oura, Polar, Withings first (documented public routes)", "WHOOP and Garmin after approval or agreement"],
    go: ["Vendor approval or agreement in place", "Rate limits fit expected users"], noGo: ["Terms forbid the use case or need costs above budget"] },
  { n: 5, name: "Clinical record networks", status: "approval", goal: "Patient-authorised record access where networks allow it.",
    build: ["US: partner with an Individual Access Services provider", "EU: prepare for EHDS formats as they arrive"],
    wearables: [],
    go: ["Network or partner approval", "Identity proofing meets the network's rules"], noGo: ["Any route would require scraping portals or holding portal passwords"] },
  { n: 6, name: "Wearable expansion", status: "research", goal: "Broaden device coverage and research partnerships.",
    build: ["Research collaborations under approved agreements"],
    wearables: ["Google Health API (Fitbit successor) once terms are verified", "Ultrahuman, Amazfit/Zepp only if a documented route appears"],
    go: ["Verified, documented API and terms"], noGo: ["No public, documented route"] },
];

export const DECISIONS = [
  { q: "Approve the secure backend (Phase 1)?", why: "Nothing beyond the local demo can ship without it: no accounts, consent records, tokens or real records.", options: ["Build in-house (FastAPI + PostgreSQL)", "Use a managed health-data platform", "Stay local-only for now"] },
  { q: "Which launch region first?", why: "Legal basis, data residency and record-access routes differ by region.", options: ["US", "EU / UK", "Canada / Québec"] },
  { q: "Native apps: build now or after the backend?", why: "Apple Health and Health Connect can only be read from native apps.", options: ["After Phase 1 (recommended)", "In parallel", "Defer"] },
  { q: "Hosted language model: yes or no?", why: "The local engine needs no model. A hosted model adds cost, latency and a vendor agreement; it must run server-side.", options: ["Keep the local engine only", "Server-side model for rephrasing only", "Evaluate later"] },
  { q: "Which wearables first?", why: "Each vendor has its own approval tiers, limits and terms.", options: ["Platforms first (Apple, Health Connect)", "Plus Oura and Polar", "Plus Garmin / WHOOP after approval"] },
  { q: "Clinical regulatory review?", why: "Features that interpret results may fall under medical-device rules in some regions.", options: ["Commission a regulatory assessment", "Limit features to education and records", "Both"] },
];
