# REGIUS — Starter Selection (2026-12-23)

## Official starters (google-research/ple `40357c9`, `sample_submissions/`)

| Starter | Lines | Declared model | MCP | Model API | Notes |
|---|---|---|---|---|---|
| minimal | 373 | gemini-3.8-flash | no | OpenAI-compatible | One loop, 3 tools |
| plan-verify | 518 | claude-opus-5-5 | no | OpenAI-compatible | Planner, worker and verifier conversations |
| custom-openai | ~1,800 | gpt-oss-120b | yes | OpenAI-compatible | The most complete: streaming, compaction, deadline retries, MCP find/call |
| local-model | ~1,800 | openai-compatible | yes | OpenAI-compatible | custom-openai for a self-served model |
| agy-gemini | 1,076 | gemini-3.8-flash | yes | Antigravity CLI | Subprocess agent; task tools exposed through MCP |
| hermes-opus, pi-opus, node-protocol | 412–550 | claude-opus-5-5 | mixed | Anthropic / Node | Claude-specific |

All of them use the official `taskbridge.py` (protocol v1, MCP client), except `node-protocol`.

## What REGIUS is built on

REGIUS v0 (`entry/serve.py`, ~480 lines) reuses the official, unmodified `taskbridge.py` for the protocol,
cancellation, the `done` grace period and the MCP client. It follows `minimal`'s single-loop structure and
borrows `custom-openai`'s MCP result formatting. It is **not** a fork of `custom-openai`, for one measured
reason: in this environment the only model access is an AI Studio key, which Gemini's OpenAI-compatible
endpoint rejects (401 `ACCESS_TOKEN_TYPE_UNSUPPORTED`). REGIUS therefore calls the native Gemini API, which
the official gateway also serves (`GOOGLE_GEMINI_BASE_URL`, `GEMINI_API_KEY`).

What REGIUS adds over the starters (all model-independent and deterministic):
- deliverable-path extraction, folder preparation and a writability check before the first model call;
- a skeleton check after 3 calls with reminders, and a release check that refuses to finish while named
  deliverables are missing, plus a factual note when releasing with defects;
- an honest harness-written fallback final message (never empty, never claiming work not done);
- worst-case cost reservation, PROTECT mode at 60% of the budget and wrap-up at 85%;
- batched, cache-friendly collapsing of old tool results, and a notes file as memory.

## Trade-off and recommendation

`custom-openai` has features REGIUS lacks: streaming, LLM-summary compaction and MCP search for large tool
sets. Under the official gateway it would run on Gemini unchanged. Recommendation:
1. **Baseline** (directive Phase 2: an untouched starter): run `custom-openai` unmodified with the selected
   Gemini model, through `kit/model_proxy` (LiteLLM). Locally that needs either Vertex AI access, or LiteLLM
   configured for AI Studio's native API. **Blocked on paid model access.**
2. Keep REGIUS on its own loop, and port only `custom-openai` features that a measured failure calls for.
   First candidate: streaming, needed once single calls approach the egress proxy's 30-minute idle limit.
