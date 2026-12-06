# FEMORA cloud scaling roadmap

Principle: **add infrastructure only when a measured trigger says so.** User counts are a guide, not a trigger.

| Stage | Users | Stored data | Target cost | Shape |
|---|---|---|---|---|
| 1. Prototype | 1–100 | < 5 GB | $0 | GitHub Pages + local FastAPI/Docker + local PostgreSQL + local quantised Qwen3-4B-Instruct-2507 |
| 2. Early launch | 100–1k | 5–25 GB | Low (tens of USD) | Serverless API (Cloud Run or Lambda/Fargate), smallest managed PostgreSQL, object storage, managed auth, rate limits, consent, audit, backups |
| 3. Growth | 1k–10k | 25–250 GB | Budgeted | Queue + workers, pooler, cache, feature store, RAG knowledge base, monitoring and alerting |
| 4. Expansion | 10k–100k | 250 GB–2 TB | Budgeted | Read replicas, lifecycle policies, CDN, analytics warehouse (de-identified), model serving on GPU, CI/CD with staging |
| 5. Enterprise | 100k+ | 2 TB+ | Contracted | Multi-zone HA, cross-region DR, SSO/IdP federation, SMART on FHIR / FHIR R4 interfaces, formal audits |

## Stage 1: the $0 prototype
- Frontend: existing React + Vite app on GitHub Pages, synthetic demo data only.
- Backend: FastAPI in Docker Compose with PostgreSQL. SQLite is acceptable only for isolated tests, with PostgreSQL-compatible migrations.
- AI: Qwen3-4B-Instruct-2507 (Apache-2.0) via llama.cpp behind a model-independent gateway. Measure tokens/second on the actual machine.
- Research: NHANES files stay on local disk, separate from all user data.
- Storage plan: code → GitHub · public licensed artefacts → Hugging Face · research → local disk · prototype records → local PostgreSQL. No identifiable data in any public repository.

## Measured migration triggers
| Area | Trigger |
|---|---|
| Database | CPU > 60% sustained, p95 query > 200 ms, storage > 70% of provisioned, connections near the limit |
| API | p95 > 500 ms, cold starts hurting UX, concurrency limit reached |
| Background work | Syncs/reports slowing user-facing requests |
| Local model | Throughput too low, or queue wait > 5 s at peak |
| Storage | Raw device data growing > 20% a month |
| Cost | Any free allowance > 80% used; month-to-date > 75% of budget |
| Reliability | Users depend on the service daily → HA + DR |
| Customers | SSO, audit exports, FHIR or a DPA required |

Checklists per stage are in the site's Five Stages and Migration Roadmap sections (`src/data/components.ts`).
