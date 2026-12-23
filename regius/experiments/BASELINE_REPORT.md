# REGIUS — Baseline Report

Status: **NOT RUN (BLOCKED).** No score in this repository is a measured result yet.

## Planned baseline

- Harness: official `sample_submissions/custom-openai` from `google-research/ple` @ `5cf736f8`, unmodified.
- Model: one `google-cloud/*` sponsored model through `kit/model_proxy`. The choice is still open (Q5 in the rules doc).
- Command: `uv run python eval/run.py ../regius-baseline` (29 dev tasks), repeated 3 times for variance.
- Judge: whatever the kit configures. Local judge scores can differ from the official judge (Claude Opus 5.5); record which one was used.
- Records: `manifest.json` per run + per-task score, runtime, tokens (from `usage` frames), failure category.

## What blocks it (checked 2026-12-23)

| Requirement | State | Needed from the owner |
|---|---|---|
| Docker | OK (daemon started in-session) | — |
| Dev data (gated HF dataset) | OK (Hugging Face token saved on the environment) | — |
| Sponsored-model access | **Missing.** No Google Cloud project or ADC credentials in the session; the saved Gemini API credential returns 401 `API_KEY_SERVICE_BLOCKED` | A Vertex AI project with the models enabled (official path), or a working Gemini API key sent in the `x-goog-api-key` header (personal-model path, allowed for local dev if documented per the Kaggle Evaluation page) |
| Container memory | Unknown. Tasks request 4–12 GB each | Run tasks one at a time, or run on a larger machine |
| Harbor 0.20.0 | Not installed yet (installable) | — |

## Variance plan

Three repeats of the full dev set per configuration; report mean ± standard deviation per task and
overall. The official leaderboard shows ±0.003 to ±0.020 between runs for native harnesses, so an
improvement smaller than about 0.03 needs repeated runs before it is claimed.
