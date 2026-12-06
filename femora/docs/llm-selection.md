# LLM selection and training strategy

## Candidates (model cards read 2026-12-06)
| Model | Licence | Params | Context | Notes |
|---|---|---|---|---|
| Qwen3-4B-Instruct-2507 | Apache-2.0 | 4.02B | 262,144 | Non-thinking; tool calling; GGUF builds; runs in llama.cpp, Ollama, LM Studio, MLX |
| Qwen3-30B-A3B-Instruct-2507 | Apache-2.0 | 30.5B (3.3B active, MoE) | 262,144 | Better quality; needs about 18 GB+ at Q4 |
| Phi-4-mini-instruct | MIT | 3.84B | 131,072 | Function calling; small alternative |
| Hosted model (optional) | Provider terms | — | — | Only after privacy, cost and data-processing review |

**Recommendation:** start with Qwen3-4B-Instruct-2507 at Q4_K_M (≈2.4 GB weights, estimate) through llama.cpp behind a model-independent gateway. Measure on the target hardware.

Memory estimate = weights (params × bits / 8) + KV cache (2 × layers × KV heads × head_dim × context × 2 bytes) + about 0.6 GB runtime. The site's LLM section calculates this per quantisation and context length.

## Development order
1. Prompt engineering → 2. RAG over curated evidence → 3. evaluation set → 4. LoRA/QLoRA SFT only if evaluations show a gap (PEFT, TRL or Unsloth) → 5. full fine-tuning is rarely justified. Statistical modelling stays outside the LLM.

## Before any training
- Estimate VRAM, time, storage and cost (the LLM section has a calculator).
- Get **explicit approval for any paid GPU**. Never start one silently.
- **Never train on identifiable patient data.** Use synthetic or licensed de-identified data only.
