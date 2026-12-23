# REGIUS — Repository Audit

Audit date: 2026-12-23. Repository: `florina787/Data-sets`, branch `claude/gallant-hawking-v0joj9`
(based on `master` at `88a72f8`).

Labels used: **[verified]** = observed directly in this session; **[inference]** = my reading, not
tested; **[unverified]** = could not be checked.

## 1. What the repository contains today

| Area | Contents | Relevance to PLE |
|---|---|---|
| Root | 10 classic ML datasets (CSV, ZIP, RAR), 5 notebooks (OCR, object detection, Siamese networks) | None |
| `convolens/` | Customer-conversation analytics app (FastAPI + LangGraph + React, Gemini), with CI | None directly; general agent/eval patterns only |
| `lexguard/` | Legal-AI governance demo (FastAPI + Next.js, synthetic data) | None directly |
| `enterprise-agentic-ai/` | LangGraph + Claude RAG copilot demo | None directly |
| `.github/workflows/convolens-ci.yml` | pytest + frontend checks for `convolens/` only | Pattern for REGIUS CI |

**[verified]** There was no REGIUS or PLE code, documentation or configuration anywhere in the
repository before this session (searched for `REGIUS`, `PLE`, `Physical-Engineering`).

So the "existing implementation" of REGIUS is empty. Nothing was deleted or overwritten. All REGIUS
work lives under `regius/`.

## 2. Hard blockers found in the repository itself

1. **[verified] The repository is public** (`gh api repos/florina787/Data-sets` → `"visibility":
   "public"`). Competition rule B.4(b) forbids transmitting, duplicating, publishing or
   redistributing Competition Data to non-participants. Consequence: **no dev-task files,
   instructions, inputs or outputs derived verbatim from them may be committed here.** All task
   data in this session was kept in the session scratchpad, outside git.
2. **[verified] The root `LICENSE` is GPL-3.0.** An entry's repository root must carry an
   Apache-2.0 or MIT `LICENSE`, plus `submission.yaml`, `serve.py`, `harness.py` and `artifacts/`
   at the root ([Kaggle Evaluation page], [`kit/README.md`]). `regius/` therefore has its own
   Apache-2.0 `LICENSE`, and **the final entry must be its own repository** (root = harness).
3. **[verified] Repository size is 42 MB of unrelated data.** An entry is capped at 1 GiB, and
   `artifacts/` at 512 MiB / 10,000 files. Not a blocker, but another reason for a separate repo.

**Recommendation:** create a separate **private** GitHub repository (for example `regius`) for the
entry, install the `ple-submission` GitHub App on it, and make it public at competition close, as
the Kaggle Submission Requirements allow. Keep this folder as the design/documentation workspace
until then. This needs the owner's decision; it has not been done.

## 3. Execution environment (this cloud session)

| Need | State | Evidence |
|---|---|---|
| Docker daemon | **Works** after starting `dockerd` manually (v29.9.3) | `docker info` |
| `uv` | Installed | `/root/.local/bin/uv` |
| Harbor 0.20.0 | Not installed (installable with `uv tool install`) | [inference] |
| Dev-task data (gated HF dataset) | **Works** after a Hugging Face token was saved on the environment | `task_cards.jsonl` → HTTP 200 |
| Sponsored models (Vertex via `kit/model_proxy`) | **Missing**: no gcloud credentials, no Google Cloud project | `gcloud auth list` → none |
| Gemini API (`generativelanguage.googleapis.com`) | **Fails**: saved credential returns 401 `API_KEY_SERVICE_BLOCKED` | curl `generateContent` |
| Task container memory | Tasks request 4–12 GB each; this session's limits are unknown | [unverified] |

The baseline therefore **cannot be run yet**. See `experiments/BASELINE_REPORT.md`.

## 4. Official kit inspected

`google-research/ple` at commit `5cf736f8b6e6f28eea71cae52de0c3bedaa88fa2` (2026-11-23):
`docs/{rules,protocol,artifacts,models,local-models}.md`, `eval/dev_set.yaml`, `eval/run.py`,
`kit/` (check, artifacts, protocol, model proxy), and 8 sample harnesses. The most complete Python
sample is `custom-openai` (~1,800 lines: MCP tools, streaming, context compaction, deadline-aware
retries), on the shared `taskbridge.py` (~1,500 lines) that implements protocol v1.

**Decision:** REGIUS builds on `custom-openai` + `taskbridge.py` (both Apache-2.0) instead of
rewriting a protocol client. This follows "do not recreate working components".

## 5. Risks

| Risk | Kind | Mitigation |
|---|---|---|
| Publishing competition data in a public repo | Compliance | Data stays in scratchpad; public docs use only public metadata and original analysis |
| Reading dev-set graders (`tests/`) or reference files | Compliance (fair play) | Never downloaded; the harness must never read them at runtime either |
| Task-specific branching | Compliance (fair play) | Validators are driven by a contract the agent extracts from each instruction, never by task IDs |
| No model access → no baseline | Schedule | Needs a Vertex project or a working Gemini key (owner action) |
| Deadline 2027-01-05 23:59 UTC (13 days) | Schedule | Prioritise generic, high-leverage components; no dashboard work |
| Hugging Face token was shown in a screenshot in chat | Security | Owner advised to revoke that token and create a new one |

## 6. Recommended implementation sequence

See `research/REGIUS_ROADMAP.md`. In short: (1) deliverable contract + release gate (started this
session), (2) fork `custom-openai` into the REGIUS harness with early-skeleton deliverables and
cancel-safe finishing, (3) baseline on the dev set, (4) evidence/authority + constraint-register
builder, (5) document extraction (PDF text, scanned PDFs, DXF, IFC, XLSX), (6) ablations.

[Kaggle Evaluation page]: https://www.kaggle.com/competitions/physical-engineerings-last-exam/overview/evaluation
[`kit/README.md`]: https://github.com/google-research/ple/blob/main/kit/README.md
