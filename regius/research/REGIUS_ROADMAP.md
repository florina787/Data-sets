# REGIUS — Ranked Implementation Roadmap

Date: 2026-12-23. Deadline: **2027-01-05 23:59 UTC** (13 days). Ranking follows the opportunity map
(§3): breadth of tasks affected × consequence ÷ effort, adjusted for risk and dependencies.
Estimated benefits are hypotheses until the ablations in §4 of the map are run.

| # | Unit | Subsystem | Depends on | Why now | Validation |
|---|---|---|---|---|---|
| 1 | **Deliverable Contract + Release Gate** (stdlib validators: paths, zip members, CSV/XLSX/JSON/DOCX/DXF/IFC structure, placeholders, register lint) | G, H | — | Hits every task; needs no model to build and test | Unit tests on synthetic fixtures (**started**) |
| 2 | **REGIUS harness = fork of `custom-openai`** + Mission Control (phase states, early skeleton, re-package after edits, cancel-safe `done`, time budget per phase) | A | 1 | Removes zero-score outcomes; required for any run | `kit check` smoke test; fault-injection tests (timeouts, `cancel`, HTTP 400) |
| 3 | **Baseline** on 29 dev tasks × 3 | Experiments | model access | Everything after this must be measured | `eval/run.py` manifests |
| 4 | Contract extraction prompt: instruction → JSON contract (deliverables, schemas, enums, hard rules) | A, G | 1, 2 | Lets the gate work on unseen tasks without task-specific code | Contract recall on the 29 dev instructions (manual audit, no graders) |
| 5 | Authority registry + constraint-register builder/lint | C | 2 | ~11 F1 tasks score the register; superseded citations are penalised | Ablation C |
| 6 | Format extraction toolkit in the task container (pdfplumber/pymupdf text, page-image fallback, DXF entities, IFC entity census, XLSX formulas, EML) | B | 2 | Inputs locked in images and geometry | Spot checks on dev inputs; vision only where text is empty |
| 7 | Rubric-memo workflow: question list → determinations → basis → actions (MCP) → docx at exact path → final message | D, G | 2, 6 | 14 rubric tasks | Ablation on rubric tasks |
| 8 | Single-source design object + Adversary hard checks | D, F | 4–6 | Hard misses forfeit 60 % | Ablation G |
| 9 | Model comparison (≥ 2 models) + score-vs-cost curve | Experiments | 3 | Writeup criteria 3 and 4 | Repeated runs |
| 10 | Writeup + figures | — | 3–9 | Stage 1 gate | Word count; required figures |

Explicitly **not** planned before the baseline: dashboards, multi-agent swarms, extra vision passes
on every file, discipline-specific "genome" modules. These come back only if ablations justify them.
