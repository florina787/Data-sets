// Model sizing. Architecture numbers come from each model's config.json on Hugging Face (read 2026-12-06).
// Memory and training figures are rule-of-thumb ESTIMATES: measure on your own hardware before deciding.
export interface ModelSpec { id: string; name: string; role: string; params: number; activeParams: number; layers: number; kvHeads: number; headDim: number; maxContext: number; licence: string; toolCalling: string; privacy: string; complexity: string; source: string }
export const MODELS: ModelSpec[] = [
  { id: "qwen3-4b", name: "Qwen3-4B-Instruct-2507", role: "Recommended starting point", params: 4.022e9, activeParams: 4.022e9, layers: 36, kvHeads: 8, headDim: 128, maxContext: 262144, licence: "Apache 2.0", toolCalling: "Yes: model card describes tool calling (Qwen-Agent)", privacy: "Runs fully locally; no data leaves the machine", complexity: "Low: llama.cpp / Ollama / LM Studio builds exist", source: "https://huggingface.co/Qwen/Qwen3-4B-Instruct-2507" },
  { id: "qwen3-30b-a3b", name: "Qwen3-30B-A3B-Instruct-2507", role: "Larger Qwen (mixture of experts)", params: 30.53e9, activeParams: 3.3e9, layers: 48, kvHeads: 4, headDim: 128, maxContext: 262144, licence: "Apache 2.0", toolCalling: "Yes: same Qwen3 tool-calling support", privacy: "Local or self-hosted; needs far more memory (all experts must be loaded)", complexity: "Medium: needs a workstation or GPU server", source: "https://huggingface.co/Qwen/Qwen3-30B-A3B-Instruct-2507" },
  { id: "phi-4-mini", name: "Phi-4-mini-instruct", role: "Small alternative (different family)", params: 3.836e9, activeParams: 3.836e9, layers: 32, kvHeads: 8, headDim: 128, maxContext: 131072, licence: "MIT", toolCalling: "Yes: model card lists function calling", privacy: "Runs fully locally", complexity: "Low", source: "https://huggingface.co/microsoft/Phi-4-mini-instruct" },
  { id: "hosted", name: "Hosted commercial model (benchmark only)", role: "Optional quality benchmark", params: 0, activeParams: 0, layers: 0, kvHeads: 0, headDim: 0, maxContext: 0, licence: "Provider terms of service", toolCalling: "Usually yes", privacy: "Data leaves FEMORA: only with consent, a data processing agreement and a privacy review", complexity: "Lowest to start; vendor dependency", source: "" },
];

export const QUANT_BITS = { "BF16 (full)": 16, "Q8_0": 8.5, "Q5_K_M": 5.7, "Q4_K_M": 4.8 } as const;
export type Quant = keyof typeof QUANT_BITS;

export function inferenceMemoryGb(m: ModelSpec, quant: Quant, context: number) {
  if (!m.params) return null;
  const weights = (m.params * QUANT_BITS[quant]) / 8 / 1e9;
  const kv = (2 * m.layers * m.kvHeads * m.headDim * context * 2) / 1e9; // K and V, 16-bit cache
  const overhead = 0.6; // runtime buffers (estimate)
  return { weights, kv, overhead, total: weights + kv + overhead };
}

export type Method = "LoRA" | "QLoRA" | "Full fine-tuning";
/** Rule-of-thumb GPU memory for fine-tuning (bytes per parameter + activations). */
export function trainingMemoryGb(m: ModelSpec, method: Method, seqLen = 2048, batch = 1) {
  if (!m.params) return null;
  const perParam = method === "Full fine-tuning" ? 16 : method === "LoRA" ? 2.2 : 0.7; // weights (+grads +Adam for full)
  const activations = (m.layers * seqLen * batch * (m.kvHeads * m.headDim * 12)) / 1e9 * 2;
  return (m.params * perParam) / 1e9 + activations + 1;
}
/** Training time ≈ 6 × params × tokens FLOPs ÷ (GPU TFLOPS × utilisation). LoRA/QLoRA still run the full forward/backward pass. */
export function trainingHours(m: ModelSpec, tokens: number, epochs: number, gpuTflops: number, utilisation = 0.35) {
  if (!m.params || gpuTflops <= 0) return null;
  return (6 * m.activeParams * tokens * epochs) / (gpuTflops * 1e12 * utilisation) / 3600;
}
