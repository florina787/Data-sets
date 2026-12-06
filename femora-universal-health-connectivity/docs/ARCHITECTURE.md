# Architecture

## Six layers

| Layer | Responsibility | Production technology |
|---|---|---|
| Devices & sources | Where data is created: watches, rings, phones, EHRs, labs, apps | Apple Watch, Galaxy Watch, Garmin, Oura, Fitbit/Pixel; hospital EHRs; labs |
| Integration | Reads data with the user's permission and delivers it to FEMORA | Native iOS (HealthKit) and Android (Health Connect) apps; server-side OAuth adapters; SMART on FHIR |
| Ingestion & normalization | Validates, maps to one canonical schema, de-duplicates, records provenance | FastAPI service + worker; PostgreSQL; LOINC/UCUM tables; licensed terminology service for SNOMED CT |
| Intelligence | Personal baselines, cycle forecasts, pattern detection | Deterministic analytics in Python; evaluation and monitoring jobs |
| Muse AI | Explains results in plain language with visible evidence | Server-side language-model calls with retrieval over the user's own record and guardrails |
| Experience | Dashboard, notifications, monthly report | iOS/Android apps and web |

## End-to-end flow (Apple Watch example)

1. Apple Watch records heart rate, HRV, sleep and wrist temperature into HealthKit on the paired iPhone.
2. The FEMORA iOS app requests read permission per data type.
3. An anchored query reads new samples, including in the background.
4. The app sends a batch to `POST /v1/ingest` over TLS with the user's session token.
5. The API checks the token and the consent scope for each data type.
6. Records are validated (timestamp, value, unit), normalized to the canonical schema and coded where a verified code exists.
7. Duplicates (same source record ID or same metric/time/value) are dropped.
8. Provenance is written: source, device, retrieval time, transformation, consent scope.
9. The user's timeline and baselines update.
10. Muse can now answer questions using that evidence.

The site's *End-to-End Journey* section expands this into 16 stages with inputs, outputs, security and cost for each.

## Canonical record

```json
{
  "user_id": "demo-user-001",
  "source": "apple_health",
  "metric": "resting_heart_rate",
  "value": 72,
  "unit": "/min",
  "recorded_at": "2026-12-05T09:00:00Z",
  "timezone": "UTC",
  "measurement_type": "measured",
  "device": "Watch (synthetic)",
  "quality": "good",
  "code": { "system": "http://loinc.org", "code": "40443-4", "display": "Heart rate --resting" },
  "original_unit": "count/min",
  "source_record_id": "3F2A9C1E-demo"
}
```

`measurement_type` is one of: directly measured, clinically recorded, patient-reported, device-derived estimate, AI-generated inference. These are never blurred.

## This demonstration vs production

| Concern | This site (GitHub Pages) | Production |
|---|---|---|
| Hosting | Static files | API + database in a Canadian cloud region |
| Data | Synthetic, generated in the browser | Real data, only with consent |
| Integrations | Simulated adapters | Native apps + server-side OAuth |
| Muse | Deterministic rules, no model calls | Server-side model with keys in a secrets manager |
| Storage | `localStorage` for roadmap edits and the motion setting only | Encrypted PostgreSQL |

## Front-end structure

See [COMPONENTS.md](COMPONENTS.md).
