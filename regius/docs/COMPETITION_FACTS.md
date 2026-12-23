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

## Unresolved

| # | Question | Position taken |
|---|---|---|
| U1 | Kaggle says local dev and `artifacts/` may use "any self-hosted open-weight model or personal LLM subscription/API key"; the kit says to use the declared model | Follow the owner's directive: final artifacts come from the single selected Gemini model |
| U2 | Kaggle names "8 official models"; the kit lists 12 | Choose only among Gemini models that both lists can be expected to include; ask the hosts before relying on Helium |
| U3 | Stage 2 cost uses Vertex Model Garden pricing, which may differ from AI Studio pricing | Estimate with both; recheck before the final model choice |
| U4 | Whether Gemini 4 Argon is reachable by new users (AI Studio answered 404 for this key) | Irrelevant to Stage 2, where Google's gateway serves it; it does limit local comparison |
