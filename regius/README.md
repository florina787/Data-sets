# REGIUS — Engineering Intelligence & Verification System

*Every decision justified. Every dependency traced. Every deliverable verified.*

REGIUS is an agent harness being built for the
[PLE competition](https://www.kaggle.com/competitions/physical-engineerings-last-exam)
(Physical-Engineering's Last Exam: 85 long-horizon engineering tasks, 29 public dev tasks).

## Status (2026-12-23)

| Part | State |
|---|---|
| Repository audit, rules and requirements | Done: `docs/` |
| 29-task opportunity map, roadmap | Done (public-safe edition): `research/` |
| Release Gate (deliverable contract validator) | Implemented and unit-tested (16 tests): `regius/release_gate.py` (not yet wired into the harness) |
| Harness v0 (`entry/`: native Gemini API loop, MCP tools, retries, deadline wrap-up, pre-model deliverable preparation, skeleton and release checks, cost guard, batched context collapsing) | Implemented; the official `kit check` passed before the cost guard was added; 19 harness + 9 budget unit tests |
| Cost and billing analysis | `experiments/COST_AND_BILLING.md` (estimates; no paid run yet) |
| Readiness (verified / estimated / untested / blockers) | `experiments/READINESS_REPORT.md` |
| Competition facts, rechecked against kit `40357c9` | `docs/COMPETITION_FACTS.md` |
| Starter comparison | `docs/STARTER_SELECTION.md` |
| Model selection (Gate 0: blocked on paid access) | `experiments/MODEL_SELECTION.md` |
| Cloud credit plan (proposal; nothing deployed) | `experiments/INFRASTRUCTURE_CREDIT_PLAN.md` |
| Two-task paid pilot protocol (awaiting approval) | `experiments/TWO_TASK_PROTOCOL.md`; cost model `tools/cost_model.py` |
| Private entry repository plan (awaiting approval) | `docs/ENTRY_REPO_PLAN.md` |
| Offline test tools | `tools/mock_gemini.py` (zero-cost Gemini stand-in), `tools/gemini_gateway.py --upstream` |
| Smoke run (1 dev task) | Ran end to end; official score 0.000 because the free-tier quota (20 requests/day) ran out (`experiments/BASELINE_REPORT.md`) |
| Baseline on the dev set | **Blocked**: needs a billed Gemini quota and a judge endpoint |
| Research register | Not started |

**No benchmark score has been measured yet.** Nothing here claims an improvement.

## Layout

```
docs/          audit, competition rules, (later) architecture, safety, compliance
research/      opportunity map, roadmap, (later) research register
experiments/   baseline, ablations, regression reports
regius/        release_gate.py (standard-library only)
entry/         the competition entry: submission.yaml, serve.py, taskbridge.py (official, Apache-2.0), LICENSE
tools/         local development only (gemini_gateway.py); not part of the entry
tests/         pytest suite on synthetic fixtures (no competition data)
```

## Release Gate

```bash
python3 regius/release_gate.py contract.json --root /path/to/workdir
```

The contract is a JSON object describing the deliverables the task instruction asks for: paths,
archive members, required columns/sheets/keys/layers, numeric columns, the constraint-register rules
and placeholder tokens. The gate reports `PASS`, `FAIL` or `NOT_VERIFIED` per check, and exits 1
unless everything passed. A check that cannot run is `NOT_VERIFIED`, which also blocks release.
The gate checks structure and integrity only, not engineering correctness.

## Tests

```bash
cd regius && python3 -m pytest -q
```

Test strategy: unit tests with synthetic fixtures for every checker; one test per failure pattern
(missing file, missing/extra archive member, stale archive, placeholder, register defects, unreadable
file, wrong IFC schema, unknown format). Every failure found later in a dev-set run becomes a
regression test here. Benchmark claims will come only from `eval/run.py`, never from unit tests.

## Compliance notes

- This folder sits inside a **public** repository. Competition data (task instructions, inputs,
  outputs) must not be committed here. The entry itself must be a separate repository whose root
  holds `submission.yaml`, `serve.py`, `harness.py`, `LICENSE` and `artifacts/`.
- REGIUS never reads dev-set graders or reference files, and contains no task-specific logic.

License: Apache-2.0 (`LICENSE`). Parts of the harness will derive from the Apache-2.0 samples in
[`google-research/ple`](https://github.com/google-research/ple).
