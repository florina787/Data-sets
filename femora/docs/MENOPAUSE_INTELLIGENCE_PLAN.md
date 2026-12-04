# Menopause intelligence: audit and plan

*Prepared 4 December 2026, from the source in `femora/web`. Development so far is $0-first: no paid services, inference or hosting are used.*

## Phase 0: audit (verified against the source, not earlier descriptions)

Status meanings:
- **Complete**: works as described, within an honest scope.
- **Partial**: some of the described scope works.
- **Demonstration**: works in the browser but needs a backend or real integration before it can be a product.
- **Missing**: not built.

| Area | Status | What the source shows |
|---|---|---|
| Muse conversation engine | Complete (local) | Deterministic pipeline in the browser: safety, intent, context, follow-ups, sourced library and quality checks (`muse/engine`). 221 evaluation scenarios. |
| General health library | Complete (local) | 1,017 MedlinePlus topics with an in-browser naive Bayes classifier. Held-out accuracy: 81% top-1, 89% top-3. |
| Symptom ontology | Complete (v1.0.0), **not clinician-reviewed** | 93 symptoms across 10 domains. Each has synonyms (plus Spanish and French), evidence level, alternative explanations, questions, escalation rules and sources (`muse/menopause/ontology.ts`). |
| Adaptive symptom interview | Complete (local) | One question at a time, scored by relevance, information gain, safety and burden. Questions can be skipped, the interview can pause and resume, and it moves through 7 stages (`interview.ts`, `interviewTurn.ts`). |
| Pattern engine | Complete (local) | 10 symptom combinations. Each explains how the symptoms relate, what is unknown and other explanations. No probabilities (`patterns.ts`). |
| Deficiency intelligence | Partial | Muse explains which tests a clinician may consider and never concludes a deficiency. It does not yet read lab values in the conversation. |
| MedScan (lab results) | Demonstration | Compares a value with the report's own reference range and requires units. There is no OCR or document upload pipeline (`modules/medscan`). |
| Journey (cycles, stage education) | Complete (local) | Cycle maths and STRAW+10 language with uncertainty. Never predicts the final period. |
| Forecast | Complete (population context) | NHANES survival model trained offline (`femora/ml`). Personal cycle forecast from her own logs only. |
| Body, nutrition, reminders, Joy Map | Complete (local) | User-entered records with deterministic summaries. |
| Guardian, connections, notifications | Demonstration | Drafts and opens her own apps. Nothing is sent automatically. Server-side alerts are not built. |
| Sisterhood map, Discover | Complete | Registries of verified organisations, each URL checked on a recorded date. |
| Billing | Demonstration | An entitlement abstraction only. No payments are active. |
| Profiles module | Missing | The folder exists but is empty. |
| Healthcare (clinician discovery) | Missing | Marked "planned" in navigation. |
| Architecture showcase, Clinical Lens | Demonstration | Uses synthetic records only, kept separate from real data. |
| Backend / secure storage | **Missing** | No server exists. Records stay in this browser (`femora:v1:` keys in localStorage). Conversations stay in sessionStorage unless she opts in. Browser storage is **not** a secure health-records store; a real product needs the backend described in the showcase. |
| Hosted model / Hugging Face | **Missing** | `backendProvider` is disabled unless a backend URL is configured. No Hugging Face model, token or endpoint exists. |

## Built in steps 1–4

1. **Audit**: this document.
2. **Symptom ontology** (`muse/menopause/`):
   - `types.ts`: versioned schema.
   - `ontology.ts`: 93 symptoms.
   - `alternatives.ts`: 25 other explanations, each with how it is checked.
   - `questions.ts`: 23 questions, each with parsers, answer chips and skip rules.
   - `validate.ts`: build-time checks of ids, references, sources, synonyms, translations and banned wording.
   - About 30 NHS sources were added to the source registry, each URL and review date checked on 4 December 2026.
3. **Adaptive interview**:
   - `detect.ts`: rule-based detection with negation ("no night sweats") and figures of speech ("tired of my boss").
   - `interview.ts` and `interviewTurn.ts`: one question per turn, never repeated, at most 6 answers before a summary is offered. A topic change pauses the interview, and "continue the symptom check" resumes it.
   - On request, Muse gives other explanations, the evidence behind each symptom, and a summary for a doctor that contains only what she reported.
   - Several symptoms across different areas, or a warning sign, now go to the interview rather than to a single reviewed topic.
4. **Patterns and evaluation**:
   - 10 combination patterns.
   - The evaluation runner checks interview stage, the question asked and the reply chips.
   - Scenarios grew from 157 to 221, covering physical, emotional, cognitive, deficiency, alternative-cause, safety, negation, multilingual, skip, pause and resume, and summary cases.

Clinical rules and their sources are listed in [CLINICAL_SAFETY.md](CLINICAL_SAFETY.md).

## Honest limits

- The ontology, evidence levels and escalation rules have **not been reviewed by a clinician**.
- Detection is rule-based. Phrasings it hasn't seen are missed, and the interview then simply doesn't start.
- The evaluation shows that Muse behaves as the scenarios specify. It is not clinical validation.
- No dataset was downloaded and no model was trained for this work. It is hand-written knowledge with NHS citations.

## Roadmap for the remaining parts

| Part | Plan | Cost and conditions |
|---|---|---|
| Hugging Face ML lab | Train small open classifiers offline (for example symptom-phrase detection) on openly licensed data, publish model cards, and run in the browser with transformers.js or ONNX only if size allows. | $0 on a local CPU or free Colab. A hosted Inference Endpoint costs money, so **approval is needed first**. A private model would need a token, which requires a backend; GitHub Pages can't hold secrets. |
| Hugging Face provider adapter | A server-side adapter behind `backendProvider`, chosen by `MUSE_PROVIDER` / `MUSE_MODEL_ID`, with the deterministic engine as the fallback. | Needs a backend host. A free tier may be possible; anything paid needs approval. |
| Dataset register | `DATASET_REGISTER.md` listing licence, permitted use and access route for each dataset (NHANES public domain; SWAN needs an application and its terms forbid commercial use and redistribution). | $0. Datasets are used only within their terms. Being downloadable does not make a dataset a training corpus. |
| Global health records atlas | `GLOBAL_HEALTH_ACCESS.md`: how people can get their own records, by country, with verified official links only. | $0. Public pages are researched and every link is checked. |
| Lab intelligence in conversation | Read values she enters (with units and the report's range) into the interview, and link results to the deficiency answer. Never infer a missing value. | $0, in the browser. |
| Copilot UI | Starter prompts, a context panel showing interview stage and noted symptoms, and controls to pause, skip or clear. | $0. |
| Clinical review | A qualified clinician reviews the ontology, rules and wording. | Needs a person, and possibly a fee, so **approval is needed first**. |
