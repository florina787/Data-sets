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
| Release Gate (deliverable contract validator) | Implemented and unit-tested (16 tests): `regius/release_gate.py` |
| Harness (fork of the official `custom-openai` sample) | Not started |
| Baseline on the dev set | **Blocked**: no sponsored-model access yet (`experiments/BASELINE_REPORT.md`) |
| Research register | Not started |

**No benchmark score has been measured yet.** Nothing here claims an improvement.

## Layout

```
docs/          audit, competition rules, (later) architecture, safety, compliance
research/      opportunity map, roadmap, (later) research register
experiments/   baseline, ablations, regression reports
regius/        harness code; release_gate.py is standard-library only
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
