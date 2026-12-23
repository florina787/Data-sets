# REGIUS — Competition Facts (verified 2026-12-23)

The full requirements analysis is in `REGIUS_PLE_RULES_AND_REQUIREMENTS.md`. This page records what was
re-checked on 2026-12-23 and what changed. Sources: **[KAPI]** Kaggle API, read 2026-12-23. **[K]** Kaggle
competition pages, captured 2026-12-21. **[G]** `google-research/ple` at `40357c9`, dated 2026-12-21.

## Verified

| Fact | Value | Source |
|---|---|---|
| Final deadline | **2027-01-05 23:59:59 UTC** | KAPI |
| Team size / submissions | 5 per team; 1 submission | KAPI |
| Prize pool | $400,000 | KAPI |
| Governing rules | The Kaggle page governs where the repository differs ("the Kaggle page governs") | G `docs/rules.md` |
| Stage 1 | Kaggle Writeup ≤ 2,000 words; 5 criteria worth 100 points; a cover image plus 3 figures (architecture, score-vs-cost, failure breakdown on the 29 dev tasks); top 100 advance; entries must pass `kit check` / `artifacts/` verification | K |
| Stage 1 criteria | Insight and failure analysis 25, engineering reasoning 25, cross-model 15, efficiency 20, clarity 15 | K |
| Cross-model criterion | "at least two models (including any local open-weight or personal API models), ideally across model families" | K |
| Stage 2 | 56 hidden tasks × 3 runs; mean score and average cost (Vertex Model Garden pricing); top 3 by mean score on the performance-cost Pareto frontier; minimum mean 0.138 | K |
| Sponsored models | 12 in the kit: Gemini 4 Argon, Carbon, Neon, Hydrogen; **Gemini Helium (new)**; Gemini 3.8 Flash; Gemini 3.1 Pro (preview); Claude Opus 5.5; gpt-oss 120B; GLM 5.2; Gemma 4 26B; Llama 4 Maverick | G `kit models` |
| Thinking levels | No level given: Neon, Hydrogen and Helium default to `xhigh`; the other Gemini models to `high`. Argon and Carbon accept low/medium/high; Neon and Hydrogen add xhigh; Helium accepts minimal through xhigh. A token budget (`thinkingBudget`) is rejected with 400 | G `docs/models.md` |
| Output limits | 65,536 output tokens per standard request; **32,768 non-streaming for Argon and Carbon**; 1,048,576-token context | G `docs/models.md` |
| Kit commands | `kit check [--cancel-test]`, `validate`, `build`, `up`, `artifacts`, `models` | G |

## Model eligibility and artifact provenance: resolved (rechecked 2026-12-23 against the live Kaggle pages)

Source: the Kaggle API pages endpoint for the competition, read 2026-12-23. The kit's own
`docs/rules.md` says "If anything in this repository differs from the Kaggle competition page, the Kaggle
page governs."

| Question | Kaggle (governs) | Kit `40357c9` | Resolution |
|---|---|---|---|
| Is Gemini 4 Hydrogen eligible? | Listed: `google-cloud/gemini-4-hydrogen` ("Added post-launch") | Listed | **Eligible** |
| Is Gemini Helium eligible? | **Not listed** (the table has 11 models; "this list may continue to be updated") | Listed (`google-cloud/gemini-helium`) | **Not confirmed.** Use only after Kaggle lists it |
| How many models? | The Sponsored Models table and the Writeup section say 11; Minimum Requirement 3 says "8 official" | 12 | Kaggle contradicts itself. The 11-row table is the most specific and the most recent ("Update: … bringing the total to 11"). Hydrogen is in every list |
| Eligible Gemini IDs on Kaggle | `gemini-4-carbon`, `gemini-4-neon`, `gemini-4-hydrogen`, `gemini-4-argon`, `gemini-3.8-flash`, `gemini-3.1-pro-preview` (+ `gemma-4-26b`, Google open weights) | same + `gemini-helium` | |
| Artifact provenance | "Switching `model_api` … to your target `google-cloud/<id>` model before committing (after generating `artifacts/` on a local or personal API model) will not disqualify you … as long as you document which local model and judge setup you used." Stage 2 also "re-runs a random dev sample live. Entries that fail reproducibility checks … are disqualified." | Generate with the declared model | **Permitted either way by Kaggle.** REGIUS will still generate final artifacts with the declared model: it is the owner's rule, and it removes the reproducibility-check risk |

## Unresolved

| # | Question | Position taken |
|---|---|---|
| U1 (resolved above) | Kaggle says local dev and `artifacts/` may use "any self-hosted open-weight model or personal LLM subscription/API key"; the kit says to use the declared model | Follow the owner's directive: final artifacts come from the single selected Gemini model |
| U2 (resolved above) | Kaggle names "8 official models"; the kit lists 12 | Choose only among Gemini models that both lists can be expected to include; ask the hosts before relying on Helium |
| U3 | Stage 2 cost uses Vertex Model Garden pricing, which may differ from AI Studio pricing | Estimate with both; recheck before the final model choice |
| U4 | Whether Gemini 4 Argon is reachable by new users (AI Studio answered 404 for this key) | Irrelevant to Stage 2, where Google's gateway serves it; it does limit local comparison |
