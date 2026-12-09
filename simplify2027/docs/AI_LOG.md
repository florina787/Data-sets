# Research and AI log (1 page)

**Disclosure.** I built this prototype with an AI coding assistant (Claude Code), working in a cloud container on 9 Dec 2026. I directed the scope and the decisions. The assistant wrote most of the code and drafts. I am accountable for every number and can explain each one from the code and the registries without the assistant present.

## What the AI did, and how it was checked

| Step | AI role | Verification |
|---|---|---|
| Public research: SEC filings, annual report, proxy, statutes, model prices | Fetched and read primary documents; extracted values with page/section locations | Each fact stores URL, location, publication date and access date (`evidence.py`). Values re-read from the saved filing copies (SHA-256 in `data/bronze/MANIFEST.json`). Pages that could not be fetched (EEO-1 PDF, careers site, job postings) are marked **UNRESOLVED** (U01–U07). Snippets from search results were not used. |
| Synthetic organisation | Wrote the generator (layer targets, IPF, span buckets) | Calibration table: 19 of 19 fact-sheet targets within tolerance; layers and spans derived from `manager_id` and checked as a single tree (networkx arborescence). |
| Optimisation, design, finance | Wrote the MILP, unit rebuild, redeployment LP and cash-flow model | Mandate tests computed on the rebuilt org (not on the plan). Unit tests check identities, for example avg span = (N−1)/M. The payback definition was corrected after a chart review showed cumulative net dipping below zero again. |
| ML on public data | Trained classifiers, clustering, survival | 5-fold CV, calibration, four-fifths screen on the risk flag. The approval gate **rejected** all attrition models (age-proxy disparity). |
| Assistant, retrieval, UI | Router, tools, hybrid BM25 + LSA retrieval, numeric guard, UI | 50-question benchmark with an automated rubric, plus prompt-injection and individual-targeting refusal tests. |
| Writing | Drafted the memo and docs | Every memo figure was re-run against the engine. Three draft figures were wrong and were corrected before commit: CIB exception cost, AI share of cash, branch exits. |

## Boundaries kept
- **Public information only.** No access to any real bank or employer system. The connectors (Workday, Jira, Confluence) are synthetic and labelled as such.
- **No confidential employer information** was used.
- **The brief is not published.** It was processed inside this private session only. The repository contains the analysis, not the brief.
- **No external LLM at runtime by default.**
  - Local Qwen via Ollama is used if it is installed.
  - The external Gemini path is off unless `SIMPLIFY_ALLOW_EXTERNAL_LLM=1` is set.
  - Otherwise answers are deterministic templates over tool outputs.
- **Installing and running Ollama/Qwen inside the build container was not permitted** by the session's safety policy. No Qwen run is reported, and the benchmark records which provider actually ran.
- **Kaggle data** was downloaded anonymously via `kagglehub`. Licences were recorded from the dataset pages. User-uploaded archives are labelled "user-supplied, licence unverified".

## Sources used (primary unless noted)
- Wells Fargo 3Q26 supplement (8-K Ex 99.2) and 4Q25 supplement.
- Q3 2026 10-Q, 2025 10-K, 2026 proxy (DEF 14A), 2025 Annual Report.
- Banking Dive, 28 May 2026 (secondary).
- Statutes and regulations: 29 USC 2101–2102; 29 USC 626(f); 29 CFR 1607.4(D); CA EDD WARN; NY DOL WARN; UK TULRCA s.188; Philippines Labor Code Art. 298; EEOC EEO-1.
- Anthropic pricing page.
- Kaggle dataset pages.

All are listed with URLs in `outputs/fact_base.csv`.
