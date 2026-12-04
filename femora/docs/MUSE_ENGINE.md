# Muse conversation engine

Muse is a conversation-first women's health companion. On the public GitHub Pages site it runs a **local, rule-based knowledge engine in the browser**. It does **not** run an AI language model and it makes **no** network calls to answer you. Everything below describes the code in `web/src/muse/`.

## Pipeline

Each user message passes through these stages, in this order (`engine/conversationEngine.ts`). Each stage is timed.

| # | Stage | Module | What it does |
|---|---|---|---|
| 1 | Safety | `engine/safetyEngine.ts` | Runs first and on its own. It detects crisis language (direct, indirect, about someone else, and negated or figurative uses), emergencies, abuse, eating-disorder signs, urgent symptoms (bleeding after menopause, pregnancy bleeding, ectopic signs, a breast lump), and medication-change questions. A safety result overrides everything else and is answered from fixed, reviewed text. Crisis numbers come from `data/crisisResources.ts`. |
| 2 | Extraction | `engine/entities.ts` | Reads age, duration ("since March", "6 months"), frequency, severity, sleep hours, cycle length, bleeding amount, pregnancy possibility, contraception, symptoms, and corrections ("actually I'm 47"). A **hypothetical age** ("what about at 38?") applies to one answer and is never stored. |
| 3 | Retrieval | `engine/retrieval.ts` | Uses a phrase index over the reviewed knowledge library (`knowledge/*.ts`). A multi-word phrase scores 3, a single word scores 1.5, and the current topic gets a +0.75 relevance bonus. Hits below 1.5 are discarded. There is no vector database. |
| 4 | Intent | `engine/intentClassifier.ts` | Assigns one of 21 intents (education, cycle, menopause, follow-up, correction, comparison, plan, summary, research, terminology, and others). It detects elliptical follow-ups ("Is that normal?", "And if it happens every month?") and switches topic when the user names a new one ("and exercise?"). |
| 5 | Context | `engine/contextManager.ts` | Keeps the topic, facts (each tied to the message it came from), the questions already asked, a rolling summary, preferences (brief answers) and which openers have been used. Only the last 6 messages plus the summary are used as context. |
| 6 | Follow-up | `engine/followUpEngine.ts` | Asks **at most one question**, and only when it helps. The score is `0.35·relevance + 0.3·information gain + 0.25·safety value − 0.2·intrusiveness`, with a threshold of 0.42. It never asks for something already known, never asks the same slot twice, asks at most two questions per topic, and asks nothing for plain educational questions or hypotheticals. |
| 7 | Plan | `engine/responsePlanner.ts` | Composes the answer: a short empathetic opener (not repeated within 6 turns), the direct answer, a personalised line from facts she gave, detail ranked by her question and focus (causes, what helps, when to see someone), a care line, and an occasional disclaimer. |
| 8 | Provider | `providers/` | `localProvider` (the default) uses the plan as-is. A hosted or self-run model may only *rephrase* the grounded plan. If it fails, or its answer contains numbers that are not in the grounding, Muse falls back to the local answer. |
| 9 | Quality | `engine/responseQuality.ts` | Removes sentences repeated from recent replies, echoes of the user's question, extra questions (one at most), dismissive phrasing ("just relax"), and enforces a length budget (brief 480 / normal 1,600 / detailed 2,800 characters). It also reports ungrounded numbers. |
| 10 | Metadata | `engine/metadataManager.ts` | Builds an operational event with intent, topic, response type, latency, provider and safety level. It **never** includes message text, facts, a summary, a name or an age (`FORBIDDEN_METADATA_FIELDS`). |

## General health library (1,017 topics)

When the reviewed women's-health library has no answer, Muse no longer falls back to "tell me more". It now:

1. **Listens** when someone says "I just need to talk", "can I vent" or shares a feeling with no health topic (`engine/generalHealth.ts`).
2. **Finds the closest general health topic** among the **1,017 English MedlinePlus health topics** from the U.S. National Library of Medicine. MedlinePlus states that health-topic summaries are in the public domain. `web/scripts/build_health_library.py` turns the official XML (https://medlineplus.gov/xml.html, file dated 2026-12-04) into `library/healthTopics.json`. Only titles, synonyms, summaries and page URLs are used; copyrighted linked content is not copied. The answer is labelled as general information from MedlinePlus, cites the page, and says it is not a diagnosis.
3. **Asks a helpful clarifying question** naming the nearest topics when it isn't sure, or offering what it can talk about.

The topic finder is a **multinomial naive Bayes classifier** over word and word-pair features (`library/healthLibrary.ts`). It is trained in the browser, on first use, from 5,300+ weighted examples: topic titles, MedlinePlus synonyms, distinctive summary words, and a hand-written lexicon of about 1,100 everyday symptom phrasings across 220+ topics (`library/symptomLexicon.ts`). It is not a language model and makes no network calls; the topics file loads as a separate chunk only when needed.

| Evaluation set | Queries | Top-1 | Top-3 |
|---|---|---|---|
| Development (`eval/devQueries.ts`; used for tuning, so optimistic) | 197 | 94% | 98% |
| **Test** (`eval/testQueries.ts`; written after tuning, never used to change the model) | 80 | **81%** | **89%** |

Both sets are hand-written everyday questions; a test checks that none of them appears in the training lexicon. They are small and written by one author, so these figures are indicative, not a clinical or population-level validation. Safety rules still run first on every message.

Note on "1 million datasets": no million-record health conversation dataset with suitable licensing was used, and none was generated. An attempt to generate paraphrases with a hosted model was blocked in this environment, so all training phrasings are hand-written.

## Menopause intelligence (symptom interview)

Code is in `muse/menopause/`. The plan and audit are in [MENOPAUSE_INTELLIGENCE_PLAN.md](MENOPAUSE_INTELLIGENCE_PLAN.md), and the rules are in [CLINICAL_SAFETY.md](CLINICAL_SAFETY.md).

- **Ontology v1.0.0**:
  - 93 symptoms in 10 domains.
  - Each symptom has synonyms (with Spanish and French), an evidence level and its own NHS sources.
  - Each also has alternative explanations (25 shared causes, each saying how it's checked), questions and escalation rules.
  - `validate.ts` checks references, sources, translations and banned wording (no `%` or "probability").
- **Detection** (`detect.ts`):
  - Rule-based, and the longest phrase wins.
  - Negations such as "no night sweats" and "I don't have…" are recorded as absent.
  - Figures of speech such as "tired of my boss" are ignored.
- **Interview**:
  - It starts in any of three ways:
    - she asks ("help me understand my symptoms");
    - she reports several symptoms across different areas;
    - she reports a warning sign.
  - Otherwise a single symptom gets its reviewed answer plus one interview question.
  - Muse asks one question per turn, chosen by `0.35·relevance + 0.3·information gain + 0.25·safety − 0.2·burden`.
  - A question is never repeated and can always be skipped. After 6 answers, Muse offers a summary.
  - Changing the subject pauses the interview, and "continue the symptom check" resumes it.
  - The stages are discovery → clarification → pattern analysis → alternative causes → evidence review → summary → follow-up.
- **Patterns**: 10 combinations, such as tiredness with thinning hair and feeling cold. Each explains how the symptoms can relate, what is still unknown, and what a conversation can't tell. There are no probabilities or scores.
- **Deficiency questions**: Muse explains that only a blood test can show a deficiency. It never concludes one and never suggests starting supplements.
- **Not clinician-reviewed.** The evaluation and tests show the rules behave as written. They do not show the rules are clinically right.

## Knowledge and sources

- `knowledge/` holds 23 reviewed entries plus 11 glossary terms. Each entry has patterns, a short answer, detail, care thresholds, caveats, an evidence level, emerging evidence, a review date, slots worth asking about, and a `personalize(facts)` function.
- `data/sourceRegistry.ts` lists 34 real public sources (WHO, NHS, NICE, ACOG, The Menopause Society, NIH ODS, CDC, MedlinePlus, SWAN, NHANES) with URLs and review dates. A test checks that every source an entry cites exists in the registry.
- Population research, such as the NHANES analysis (median age 51), is always labelled *a population figure, not a prediction for you*.

## Data categories and storage

| Category | Examples | Where it lives |
|---|---|---|
| A. Operational metadata | latency, intent category, provider, errors | `LocalMetadataRepository`. Recorded only after the user turns on **Local diagnostics**, capped at 500 events, and contains no text. `RemoteMetadataRepository` refuses to work: no backend exists. |
| B. Conversation metadata | topic, facts, questions asked, summary | Saved with the conversation. |
| C. Personal health information | cycles, symptoms, check-ups | The app's own records. Never copied into metadata. |

- Conversations are kept **for this tab only** (sessionStorage) by default. The user can turn on **Keep history on this device**, which uses localStorage, and can **Delete all** at any time.
- Every stored object is a versioned envelope (`storage/schema.ts`). Older formats are migrated, and corrupt or unknown data is discarded safely.
- Browser storage is not a secure health-records store. A real product needs the secure backend described in the architecture showcase.

## Providers and keys

- `VITE_MUSE_BACKEND_URL` turns on `backendProvider` **only** if it is set at build time **and** the user opts in. It sends no API keys; authentication is the backend's job, using cookies with `credentials: "include"`.
- No API key is ever placed in frontend code, environment variables, browser storage or the Pages artifact. `npm run check:dist` scans the built site and fails CI if anything key-shaped is found.
- `userServerProvider` lets a user point Muse at a llama.cpp server they run themselves.

## Latency budgets

| Stage | Budget | Measured (local) |
|---|---|---|
| Intent | 5 ms | < 1 ms |
| Retrieval | 10 ms | < 1 ms |
| Whole turn (local) | 60 ms | p50 ≈ 0.5 ms, p95 ≈ 1.3 ms over 318 evaluation turns |

The UI shows each answer's timing in **About this answer**. The privacy panel shows p50/p95 when local diagnostics are on.

## Evaluation

- `muse/eval/scenarios.ts` holds **230 scenarios / 318 turns**. These include simple and terminology questions, irregular cycles, perimenopause, fatigue and sleep, emotional support, research, diagnosis requests, medication, emergencies, urgent symptoms, crisis (direct, indirect, ambiguous, third-person), false positives, corrections, contradictions, incomplete messages, topic changes, summaries, long conversations, preferences, the founder demo conversation, and the symptom interview (physical, emotional, cognitive, deficiency, alternative causes, evidence, safety escalations, negation, Spanish and French, skip, pause and resume, summary), and blood mentioned without a location (Muse asks where before answering).
- `muse/eval/runEval.ts` plays each scenario through the real engine. It checks intent, topic, safety level, which question is asked (if any), interview stage and question, reply chips, and required or forbidden text. On every turn it also checks: at most one question, no repeated question, every cited source resolves, and no ungrounded numbers.
- Run it with `npm run eval`. It runs in CI before every deploy. `evals/promptfooconfig.yaml` is a portable subset for comparing providers with promptfoo.

## Status

| Capability | Status |
|---|---|
| Local engine: safety, extraction, retrieval, intent, context, follow-ups, planning, quality | COMPLETE |
| 230-scenario evaluation in CI | COMPLETE |
| Symptom ontology (93 symptoms), adaptive interview, patterns | COMPLETE (local; not clinician-reviewed) |
| Consent-based local storage, migration, export, delete | COMPLETE |
| Local diagnostics (opt-in, text-free) | COMPLETE |
| Hosted language model | BACKEND REQUIRED (adapter written and disabled; nothing deployed) |
| Remote metadata | BACKEND REQUIRED (interface only) |
| Clinical validation | NOT IMPLEMENTED (content is from public guidance; it has not been clinically validated) |
