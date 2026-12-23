# REGIUS — Baseline Report

Status: **Full baseline NOT RUN.** One smoke run of the REGIUS v0 harness completed the official
pipeline end to end and scored 0.000, because the model's daily request quota ran out before any
deliverable was written. That 0.000 measures the quota, not the harness. No other score in this
repository is a measured result.

## Smoke run 1 — 2026-12-23 (measured)

| Field | Value |
|---|---|
| Harness | `regius/entry` (REGIUS v0, before the skeleton check was added) |
| Model | `google-cloud/gemini-4-hydrogen`, reached through `tools/gemini_gateway.py` with the owner's AI Studio key |
| Task | `wind-diaphragm-shear` (structural, `checks` grading; no judge needed) |
| Dataset revision | `a10b6d1b5653` (the runner downloads the latest commit, not the `b3857a3` named in `dev_set.yaml`) |
| Command | `uv run python eval/run.py <entry> --env-file local.env --tasks wind-diaphragm-shear --no-export --out <scratch>` |
| Official score | **0.000** (status `ok`, measured) |
| Runtime | 667 s |
| Tokens | input 322,394 (253,815 cached), output 8,443 |
| Model calls | 20 succeeded, then 429 `RESOURCE_EXHAUSTED` |

What happened, from the harness log:
1. The protocol, tools and task container all worked: 20 tool calls inventoried and extracted the project
   files (PDF, DOCX, XLSX, IFC, DXF) and read the authoritative criteria and the superseded revision.
2. Call 21 hit the AI Studio **free-tier limit of 20 `generateContent` requests per day per model**. The
   harness retried 7 times over about 10 minutes, then stopped cleanly with a final message. No deliverable
   existed, so the grader scored 0.
3. **REGIUS defect found (failure pattern C1):** the prompt asks for skeleton deliverables early, but the
   model spent every call on evidence. Fix: a deterministic skeleton check now runs after 6 model calls and
   names every missing deliverable. It is covered by unit tests but not yet measured on a task.

Machine-readable record: `experiments/runs/smoke1.json`.

## Kit check (measured, 2026-12-23)

`uv run python -m kit check regius/entry` passed every stage that ran: submission.yaml, build, model,
listen, smoke, mcp. Its one warning: the entry must be the root of its own repository.

## Local-environment adaptations (not part of the entry)

This cloud sandbox reaches the internet only through a TLS-intercepting proxy. To run the official kit here:
- `tools/gemini_gateway.py` serves the native Gemini API on `localhost:4000`, which becomes
  `MODEL_PROXY_URL`. The key is injected outside the process, so it never enters the harness. It also
  translates text-only chat calls for the kit's connectivity probe.
- The sandbox CA certificate was added to the kit's local builder image and to the local
  `python:3.12-slim` base image, so package installs during image builds work.
No task files, graders or kit grading code were changed.

## Blockers for the full baseline (29 tasks × 3 runs)

| Requirement | State | Needed from the owner |
|---|---|---|
| Model quota | **Blocking** (see `COST_AND_BILLING.md`: Cloud free-trial credit cannot pay for the Gemini API). Free tier allows 20 requests per day per model; one task likely needs well over 100 (the smoke run used 20 on evidence alone) | Enable billing on the key's Google Cloud project (pay-as-you-go tier), or provide Vertex AI access |
| Gemini 3.8 Flash | 503 "high demand" and up to 69 s latency during testing | Retry later; compare once quota allows |
| Judge for rubric and checks-judge tasks (17 of 29) | Not configured | `JUDGE_BASE_URL` and `JUDGE_API_KEY` for an OpenAI-compatible Claude Opus 5.5 endpoint, or accept checks-only (12 tasks) dev scores |
| Machine | 4 CPU / 15 GB; tasks run one at a time | 29 × up to 6 h is about a week serially; a larger machine or parallel trials would shorten it |

## Variance plan

Three repeats of the full dev set per configuration; report mean ± standard deviation per task and
overall. An improvement smaller than about 0.03 needs repeated runs before it is claimed.
