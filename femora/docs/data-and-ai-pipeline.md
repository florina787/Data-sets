# Data and AI pipeline

## Twelve steps
Device / user / research → consent & authentication → ingestion API → validation & normalisation → data classification → longitudinal health store → feature engineering → statistical intelligence → retrieval & context assembly → AI gateway → Muse → FEMORA experience.

## Five data classes, never merged
| Class | Store | Reaches Muse as |
|---|---|---|
| Population research | Research store (aggregates) | Dated aggregate statistics marked `not_individual` |
| Medical evidence | Curated knowledge base | Cited passages |
| Individual health records | Longitudinal store | Only consented, question-relevant facts |
| Device data | Longitudinal store, device-tagged | Measured vs device-estimate flags |
| AI-generated insights | Labelled output | Always labelled as AI-generated |

## Research pipeline (survey intelligence)
The "10,375" figure is the number of women in the NHANES 2013–2018 reproductive-health files (public domain). The analysis cohort is 4,640 women with 1,221 natural-menopause events. The public demo uses a **synthetic** survey with deliberately injected defects. It is processed as follows:
1. Inspection: rows, columns, missing values, duplicates, types, outliers, quality score.
2. Governance: a public download is **not** automatically licensed for commercial AI training. Check the licence per dataset; SWAN and WHI require data-use agreements.
3. Preparation: dedupe, map labels, normalise dates, null implausible values, keep missing as missing, log provenance.
4. Deterministic analysis: distributions, prevalence, Spearman correlation. These are **associations, not causation**.
5. Knowledge outputs: statistics tables, a curated evidence base, RAG passages and evaluation sets. **Don't train an LLM on raw CSV.**

## Context engineering
The backend assembles a minimal, consented, provenance-tagged context from four inputs: population knowledge, medical evidence, individual health context and conversational context. The LLM has no database access, invents nothing, and doesn't do calculations; deterministic code does.

## Routing
A deterministic engine · B RAG · C local Qwen · D advanced/hosted model (needs policy + consent + budget) · E human/clinical escalation (urgent symptoms bypass all models and every rate limit).
