# REGIUS — Google Cloud Credit Plan (proposal only: nothing deployed)

The $427.17 Welcome credit (valid until 2027-03-07) **cannot pay for Gemini**. This plan lists eligible
infrastructure that could help REGIUS, with estimated costs. **Every item needs the owner's approval
before any resource is created.** Prices come from Google's public pricing pages, read 2026-12-23
([Cloud Run](https://cloud.google.com/run/pricing),
[accelerator VMs](https://cloud.google.com/products/compute/pricing/accelerator-optimized?region=us-central1),
[GPU pricing](https://cloud.google.com/products/compute/gpus-pricing)), and a third-party calculator
([Holori, g2-standard-8](https://calculator.holori.com/gcp/vm/g2-standard-8)). They are **estimates**;
check the live page before approving anything.

## What the credit can and cannot buy for REGIUS

The competition needs model calls far more than hosting. Google's evaluator runs the harness itself in
Stage 2, so **REGIUS needs no cloud hosting to compete**. The only credit-funded item that could raise the
score is model compute, and the only eligible model we could run ourselves is the open-weights
sponsored model **Gemma 4 26B** (`google-cloud/gemma-4-26b`), served by us on a Compute Engine GPU.

| Option | Purpose | Estimated cost | Value to the score | Recommendation |
|---|---|---|---|---|
| A. Compute Engine GPU VM serving Gemma 4 26B (e.g. one L4, g2-standard-8, spot) | Zero-Gemini-cost dev runs. Cross-model evidence (Stage 1, 15 points: "any local open-weight … models" are allowed). Harness debugging on real tasks | ~$0.68–0.85/h → ~$16–21/day; a 29-task × 1 run sweep at up to ~1–3 h/task ≈ $25–75 | **High** for the cross-model criterion and for debugging on real tasks; it does not test Gemini itself | **Propose first.** Needs approval, GPU quota (new accounts often have 0 GPU quota; a quota request is an account change) and a check that GPUs are within the credit's terms |
| B. Cloud Storage bucket for run logs and artifacts | Durable copy of runs (this container is ephemeral) | Standard storage, a few GB → under $1/month | Low–medium | Optional; GitHub (private repo) does the same for free |
| C. Artifact Registry | Store the serve image | Pennies per GB-month | None: the evaluator builds from the repository | Not needed |
| D. Cloud Run | Host the harness | Free tier covers 180k–240k vCPU-s/month | None: the protocol is driven by Google's evaluator, not a public URL | Not needed |
| E. Cloud Logging / Monitoring | Watch the VM in option A | Free allotment likely sufficient | Low | Only alongside A |

Caveats (untested assumptions):
- A 26B mixture-of-experts model (A4B) in 16-bit needs ~52 GB of VRAM, which is more than one L4 (24 GB).
  On one L4 it needs 4-bit quantisation; otherwise an A100 80GB / H100 (a2/a3 machines), at several times
  the price. Speed and quality on real tasks are **not measured**.
- The kit supports such runs for local development (`openai-compatible/<model>` with `model_base_url`).
  Artifacts produced this way cannot be the final artifacts if the final model is Gemini (see
  `docs/COMPETITION_FACTS.md`, U1).
- Credit terms can exclude some products (the trial excludes GPUs in some cases). Check in the console
  before relying on it.

## Proposed approval request (when the owner is ready)

"Create one spot g2-standard-8 VM with one L4 GPU in us-central1, a hard stop after 8 hours and a $25
budget alert. Serve Gemma 4 26B (quantised) with an OpenAI-compatible server. Run 4 representative dev
tasks with REGIUS. Then delete the VM." Estimated total under $10.
