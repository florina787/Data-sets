# REGIUS — 29-Task Opportunity Map (public-safe edition)

Built 2026-12-23 from: the public `eval/dev_set.yaml` (IDs, titles, grading type, deliverable paths);
my reading of all 29 task instructions in the gated dataset (revision `b3857a3f…`); and the input-file
listings in the dataset's task cards. **No grader (`tests/`) or reference file was opened.**

This repository is public, so this edition **does not reproduce or restate the gated instructions**:
no thresholds, document names, schemas or numbers from them. It records task-level metadata that is
already public, plus REGIUS's own analysis. Everything in the "risk", "subsystem" and "benefit"
columns is **inference**, to be validated by the baseline. No score estimate here is a result.

## 1. Workflow families (the unit REGIUS optimises)

Tasks are grouped by the *shape of work*, not by discipline, because the shape drives the failure modes.

### F1 — Constraint-graded design package (12 tasks)
`checks` / `checks-judge`; one `submission.zip` of structured files (XLSX/CSV/JSON/DXF/DOCX/MD) built
to a stated schema. The grader re-derives the engineering from the agent's *own* declared design.
These tasks share the official `0.4·p + 0.6·[h=1]·O'` structure: partial credit for families met,
objective (cost/savings) credit **only if every hard family passes**. Most also score a
**constraint register** of document + clause citations, where unregistered requirements earn
nothing and citing superseded documents is penalised.

| Task ID | Disc. | Grading | Deliverable (public path) | Distinctive demands (REGIUS reading) |
|---|---|---|---|---|
| `eor-review-corrections` | Struct | checks-judge | `…/output/submission.zip` | Markup triage from PDF annotations; transitive sheet-reference sweep; dated issue-state decision; cost minimisation; no-verbatim + real-clause rules |
| `wind-diaphragm-shear` | Struct | checks | `…/output/submission.zip` | As-built geometry beats older drawings; FE-style diaphragm analysis with mesh convergence; DXF + XLSX + PDF calc package |
| `seismic-diaphragm-shear` | Struct | checks | `…/output/submission.zip` | Seismic weight/base shear/vertical distribution; parapet anchorage; system selection on cost; held-out design cases |
| `roof-deck-design` | Struct | checks | `…/output/submission.zip` | Snow drift at obstructions; zoned deck design on a fixed grid; stiffness-dependent force distribution; cost minimisation |
| `foundation-strategy` | Civil | checks-judge | `…/output/submission.zip` | Bearing/settlement/stability per foundation; spread vs. improved ground with rig-mobilisation economics; cancelled criteria to set aside |
| `frame-extension-method` | Civil | checks | `…/output/submission.zip` | Construction sequencing (CPM) under shared crane/yard/crew limits; temporary works per stage; programme is re-simulated |
| `mv-conveyance-study` | Elec | checks | `…/output/submission.zip` | Route design from DXF; ampacity/pulling calcs; full cost build-up with **live formulas**; findings on document errors |
| `data-hall-device-takeoff` | Elec | checks | `…/output/submission.zip` | **Symbol counting from images**; exact counts (no tolerance); assembly/BOM by condition; carton/spare purchase rules |
| `division-26-specifications` | Elec | checks | `…/output/submission.zip` | Edit guide specs into project sections (.docx text format matters); feeder/short-circuit/photometric/step-load calcs; no over-specification |
| `lv-cable-sizing` | Elec | checks-judge | `…/output/submission.zip` | Ampacity with corrections, voltage drop, grounding, raceway fill, ductbanks; codes of record + editions; cost minimisation |
| `heat-rejection-life-cycle-cost` | Mech | checks | `…/output/submission.zip` | Equipment selection per plant; annual bin simulation; water balance; federal LCC; DXF schedule; strict line formats in the design basis |
| `cooling-water-flush-plan` | Mech | checks | `…/output/submission.zip` | Hydraulics per circuit; chemistry dosing; scheduling under water/power/fleet limits; **scanned PDFs**; placeholder values are fatal |

### F2 — Scripted geometry / BIM model (3 tasks)
`checks`; the deliverable is an IFC model (or a script that writes one). Hard gates (schema, clash,
connectivity, feasibility) come before any partial credit.

| Task ID | Disc. | Grading | Deliverable | Distinctive demands |
|---|---|---|---|---|
| `data-hall-mep-routing` | Mech | checks | `…/output/solution.py` | Read a drawing set **as images**; rebuild the room; route three services clash-free; deterministic script with baked-in literals |
| `data-hall-mep-routing-offset` | Mech | checks | `…/output/solution.py` | Same, with a structural/tile grid conflict and a denser ceiling |
| `data-center-site-model` | Civil | checks | `…/submission/model.ifc` | Site layout under prose-only requirements; network routing; noise model; IFC written as raw STEP text with no BIM library |

### F3 — Records review → engineering determination memo (14 tasks)
`rubric`; a Word document at a **named path**, judged by an LLM against an expert rubric (10–48
criteria per task) together with the final message. Most run with local MCP app servers (mail,
calendar, spreadsheets, document store, case tracking, project management). Several also require
**actions in those systems** (log an item, record a decision, close a case, open a work package).

| Task ID | Disc. | Sub-family | Distinctive demands |
|---|---|---|---|
| `landscape-sheet-revision` | Civil | Project review (A) | Revision vs. current sheets vs. resubmittal tracker; schedule commitment call |
| `engineers-estimate-check` | Civil | Project review (A) | Quantity take-off from plan sheets vs. estimate; pricing rules; reconciliation table |
| `footing-settlement-verification` | Civil | Project review (A) | Consolidation settlement check; memo form; who must produce what |
| `fill-compaction-acceptance` | Civil | Project review (A) | Spec-based acceptance limits; adequacy of the testing itself |
| `shoring-design-verification` | Civil | Project review (A) | Revision authority (sealed vs. supplemented); groundwater vs. design; impact on built work |
| `emergency-spillway-check` | Civil | Project review (A) | Hydraulic check; master-study amendment trigger; overflow path |
| `solar-supplemental-review` | Elec | DER programme (B) | Screening procedure against interval-load data; disposition of record |
| `solar-witness-test-package` | Elec | DER programme (B) | Scope as of a date; certified-equipment carriage; **case-tracking actions** |
| `pre-application-capacity-response` | Elec | DER programme (B) | Capacity figure vs. queue; **record call + follow-up + close case** |
| `permission-to-operate-memo` | Elec | DER programme (B) | Operational authorisation vs. technical readiness; **open work package** |
| `backfeed-energization-reply` | Elec | DER programme (B) | Energisation prerequisites; letter to an external party; **open work package** |
| `fire-test-validation-memo` | Mech | Simulation validation (C) | Test vs. simulation; acceptance criterion and uncertainty; stamp language |
| `fire-solve-convergence` | Mech | Simulation validation (C) | Plume frequency physics; solver-control conformance; compute-cost projection |
| `les-mesh-resolution` | Mech | Simulation validation (C) | Resolution index; validity of ambient assumptions; closure criteria |

(Totals: F1 12 + F2 3 + F3 14 = 29.)

## 2. Cross-cutting failure patterns (ranked by tasks affected × consequence)

| # | Failure pattern | Families | Tasks | Consequence | REGIUS countermeasure |
|---|---|---|---|---|---|
| C1 | **No deliverable on disk** at timeout/crash/early stop | all | 29 | Task = 0 | Mission Control: write a schema-complete skeleton early; re-package after every improvement; cancel-safe `done` |
| C2 | **Wrong path, name, format, stale archive**, missing files in the zip | F1 F2 F3 | 29 | Task or item = 0 | Deliverable Contract + Release Gate (zip contents, exact paths, readability) |
| C3 | **Constraint register defects**: governing clause missing; superseded/cancelled/other-scope document cited; fabricated clause; row-format violations | F1 | ~11 | Hard families fail → objective credit lost; register can be voided | Evidence Intelligence: authority registry + register builder + register lint |
| C4 | **Wrong authoritative source**: superseded revision, cancelled volume, other building's study, ignored precedence clause, as-built vs. as-drawn | all | 29 | Wrong numbers everywhere downstream | Authority resolution before analysis; supersession graph; precedence rules extracted from the governing document |
| C5 | **Any hard-constraint miss** forfeits the 60 % objective term | F1 F2 | 15 | Score capped at 0.4 per item | Adversary: hard checks run deterministically before release; conservative-on-demand, never-unsafe policy |
| C6 | **Schema mismatches and placeholders**: sheet/column/layer names, enum tokens, `TBD`-type values, numbers stored as text | F1 F2 | 15 | Family loss up to package = 0 | Release Gate: header/sheet/layer/enum/placeholder checks against the extracted contract |
| C7 | **Reported values inconsistent with the agent's own design** (graders recompute from the declared design) | F1 | 12 | Reporting families fail | Single source of truth: compute every reported number from the same design object; consistency checks |
| C8 | **Information only in images or geometry**: drawing PNGs, scanned PDFs, PDF annotations, DXF/IFC geometry | F1 F2 F3 | ≥ 8 | Missing or invented inputs | Project Intelligence: format-aware extractors; vision only where text extraction is empty |
| C9 | **Rubric memo defects**: hedged or missing disposition, no units, wrong filename/location, weak final message, required system actions not performed | F3 | 14 | Rubric criteria missed | Memo contract: question → determination → basis → action checklist; MCP action verification |
| C10 | **Integrity rules**: verbatim copying from standards, clause numbers not in the documents | F1 | ≥ 3 | Hard family fails | Citation verifier against extracted document text; n-gram overlap check |
| C11 | **Feasible but not optimised**: objective credit is cost/savings relative to a bound | F1 F2 | ~12 | Lose up to 60 % per item | Design Alternative Frontier after feasibility; deterministic optimisers where the model is explicit |
| C12 | **Spreadsheets without live formulas** where formulas are required | F1 | ≥ 1 | Family fails | Artifact Mutation Lab: perturb inputs, recompute, confirm outputs move |

## 3. Opportunity scoring (internal heuristic, not a result)

`priority = (tasks affected × consequence weight) / implementation effort`, with consequence
weights 3 = task/item can drop to 0, 2 = hard gate / objective lost, 1 = single family. Effort is
1 (days) to 3 (weeks).

| Rank | Capability | Patterns | Tasks | Weight | Effort | Priority |
|---|---|---|---|---|---|---|
| 1 | Early-skeleton + cancel-safe Mission Control | C1 | 29 | 3 | 1 | 87 |
| 2 | Deliverable Contract + Release Gate | C2 C6 | 29 | 3 | 1 | 87 |
| 3 | Rubric memo contract + system-action checklist | C9 | 14 | 2 | 1 | 28 |
| 4 | Authority registry + constraint-register builder/lint | C3 C4 C10 | 12–29 | 2 | 2 | 18–29 |
| 5 | Format-aware extraction (PDF text, scanned PDF, DXF, IFC, XLSX, EML) | C8 C4 | 29 | 2 | 2 | 29 |
| 6 | Single-source design object + consistency checks | C7 | 12 | 2 | 2 | 12 |
| 7 | Deterministic hard-check Adversary | C5 | 15 | 2 | 3 | 10 |
| 8 | Optimisation frontier | C11 | 12 | 2 | 3 | 8 |
| 9 | Mutation lab for live formulas | C12 | few | 1 | 1 | ~2 |

## 4. Experiments needed before any claim

1. Baseline: `custom-openai` unchanged on the 29 dev tasks, same model, 3 runs → per-task scores, failure categories.
2. Ablation A: + Mission Control skeleton/cancel safety. Expect fewer zero scores (to be measured).
3. Ablation B: + Release Gate. Measure the share of structurally invalid deliverables before and after.
4. Ablation C: + register builder/lint on F1 tasks. Measure register-family pass rates.
5. Model comparison: at least two sponsored models (Writeup criterion 3) and the score/cost curve (criterion 4).

## 5. Count check

Recounted from `eval/dev_set.yaml`: `rubric` 14 (civil 6, electrical 5, mechanical 3), `checks` 12,
`checks-judge` 3. F1 = the 12 `checks`/`checks-judge` tasks with zip packages; F2 = the 3 IFC tasks.
