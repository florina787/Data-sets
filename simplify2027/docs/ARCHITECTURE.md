# Architecture

**Principle: the language model interprets, Python calculates.** Every number on every page, document and answer comes from one engine call (`engine.run`) keyed by a parameter hash. The same scenario ID gives the same numbers everywhere.

```
            +-------------------- evidence.py (facts F01-F29, U01-U07) ------------------+
            |                     assumptions.py (register: R/G/D/A/M tags, ranges)       |
            v                                                                            |
generate.py --> baseline.py (194,369 synthetic employees, parquet cache, BL-id)          |
                    |                                                                    |
                    v                                                                    |
engine.run(overrides) -> optimize.py (MILP, scipy/HiGHS: managers per unit)              |
                       -> ai_econ.py (task library, token cost, capacity)                |
                       -> design.py (keepers, openings, redeployment LP, rebuild trees)  |
                       -> orgmetrics.py (derive layers/spans from manager_id; graph check)
                       -> fairness.py (four-fifths + Fisher), finance.py (cash flows, NPV,
                          Monte Carlo, tornado), legal notice plan, risks, twin aggregates
                    |
                    v
service.py (SQLite: scenarios, new information, decisions, audit; LRU cache; exports)
                    |
  decisions.py (exceptions, War Room S1-S6, stakeholders, ranking/Pareto, ledger, critical path, governance)
                    |
app/api.py (FastAPI)  <-- assistant.py (router -> tools -> rag.py -> llm.py phrasing -> numeric guard)
                    |
app/static (SPA: Plotly charts, Three.js twin, 15 pages; every number opens a Fact Page)
```

## Data and ML side
- `lake.py`: bronze (hash-pinned downloads), then silver (typed, de-duplicated, data-quality checked), then gold (feature tables), plus a catalog with lineage and a PSI drift check.
- `ml.py`: attrition (LR/RF/LightGBM), segmentation (KMeans/Ward/GMM), survival (Kaplan-Meier plus discrete hazard), mobility (LightGBM). The registry has an approval gate. Nothing is auto-deployed.
- `connectors.py`: synthetic Workday/Jira/Confluence adapters, an OAuth abstraction (no secrets in code), RBAC, entity resolution that never guesses, and health checks.
- `benchmark.py`: 50 fixed questions with an automated 0–5 rubric. Pass A is the baseline, Pass B is the optimised pipeline.

## Key design choices
| Choice | Why |
|---|---|
| Synthetic org calibrated to the fact sheet, not sampled from a real HRIS | Public information only. Calibration is checked metric by metric. |
| MILP at unit level, then deterministic tree rebuild | Explainable: the optimiser decides *how many* managers per unit; the rebuild decides *who reports to whom*. Mandates are tested on the rebuilt tree. |
| Layers and spans always derived from `manager_id` | Matches the case requirement and avoids the plan and the org drifting apart. |
| Deterministic template fallback for the assistant | The product must work and be explainable with no LLM. |
| SQLite and local files | Runs on a laptop in under a minute. The AWS design (`infra/`) shows the production path. |

## Runtime (4 vCPU, no GPU)
- Baseline build: ~4 s, then cached.
- Full scenario: 10–15 s.
- War Room scenario with 4 options: ~40 s the first time, then cached.
- Full pipeline (`python -m simplify.cli all`): about 2 minutes, well under the 10-minute requirement.
