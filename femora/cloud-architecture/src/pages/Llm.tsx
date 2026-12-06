import { useState } from "react";
import { Lock, ShieldAlert } from "lucide-react";
import { Card, KV, Notice, PageHeader, Sources } from "../components/shared/ui";
import { FlowSteps } from "../components/diagram/FlowSteps";
import { inferenceMemoryGb, MODELS, QUANT_BITS, trainingHours, trainingMemoryGb, type Method, type Quant } from "../logic/models";
import { TECHNIQUES } from "../data/content";
import { PRICING } from "../data/config";

const ORDER = ["Structured analytics and data validation", "Curated medical knowledge base with provenance and retrieval", "Muse behind a model-independent gateway", "Evaluation dataset (reviewed questions and expected behaviour)", "Fine-tune only if evaluation shows a measurable gain"];
const TRAIN_FLOW = ["Reviewed examples (no identifiable data)", "Licence and privacy check", "Train/validation split", "LoRA / QLoRA run (PEFT + TRL or Unsloth)", "Evaluate vs base model", "Adapter versioned (private)", "Gateway A/B behind a flag"];
const INFER_FLOW = ["Request + verified user ID", "Router chooses route", "Context assembly", "Gateway → model (local Qwen)", "Output checks (no invented values)", "Answer with provenance", "Audit log"];

export default function Llm() {
  const [modelId, setModelId] = useState("qwen3-4b");
  const [quant, setQuant] = useState<Quant>("Q4_K_M");
  const [ctx, setCtx] = useState(8192);
  const [method, setMethod] = useState<Method>("QLoRA");
  const [tokens, setTokens] = useState(2_000_000);
  const [epochs, setEpochs] = useState(2);
  const [hw, setHw] = useState<"local" | "hosted">("local");
  const [tflops, setTflops] = useState(30);
  const [rate, setRate] = useState(0);
  const [approved, setApproved] = useState(false);
  const m = MODELS.find((x) => x.id === modelId)!;
  const mem = inferenceMemoryGb(m, quant, ctx);
  const tm = trainingMemoryGb(m, method);
  const hrs = trainingHours(m, tokens, epochs, tflops);
  const cost = hw === "hosted" && hrs ? hrs * rate : 0;
  const adapterGb = method === "Full fine-tuning" ? (m.params * 2) / 1e9 : 0.1;
  const paid = hw === "hosted" && rate > 0;

  return (
    <div>
      <PageHeader eyebrow="LLM selection and training" title="Start small, measure, then decide" lead="Qwen3-4B-Instruct-2507 is the recommended model to evaluate first, not an assumed winner. The AI gateway keeps the model swappable, and fine-tuning happens only if evaluation shows a measurable gain." />
      <Card title="Model comparison" className="mb-5">
        <div className="overflow-x-auto scroll-thin"><table className="table"><thead><tr><th>Model</th><th>Role</th><th>Parameters</th><th>Context</th><th>Licence</th><th>Tool calling</th><th>Privacy</th><th>Deployment</th><th>Speed / quality</th></tr></thead><tbody>
          {MODELS.map((x) => <tr key={x.id}><td className="text-white">{x.name}{x.source && <div><a className="text-[10px] text-lav hover:underline" href={x.source} target="_blank" rel="noopener noreferrer">model card</a></div>}</td><td>{x.role}</td>
            <td>{x.params ? `${(x.params / 1e9).toFixed(1)}B${x.activeParams !== x.params ? ` (${(x.activeParams / 1e9).toFixed(1)}B active)` : ""}` : "Undisclosed"}</td><td>{x.maxContext ? `${x.maxContext.toLocaleString("en-CA")} tokens` : "Per provider"}</td><td>{x.licence}</td><td>{x.toolCalling}</td><td>{x.privacy}</td><td>{x.complexity}</td>
            <td className="text-xs">{x.params ? "Not yet benchmarked by FEMORA: measure on target hardware and on the FEMORA evaluation set" : "Benchmark reference only; per-token cost from the provider's price page"}</td></tr>)}</tbody></table></div>
        <p className="text-[11px] text-off mt-2">Parameters, context and licence read from each model's Hugging Face card and config on 6 Dec 2026. Vendor benchmark scores aren't shown because they don't measure FEMORA's tasks.</p>
      </Card>

      <div className="grid xl:grid-cols-2 gap-5 mb-5">
        <Card title="Inference memory estimator">
          <div className="grid sm:grid-cols-3 gap-3 mb-4">
            <label className="text-xs text-mist">Model<select className="field w-full mt-1" value={modelId} onChange={(e) => setModelId(e.target.value)}>{MODELS.filter((x) => x.params).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
            <label className="text-xs text-mist">Quantisation<select className="field w-full mt-1" value={quant} onChange={(e) => setQuant(e.target.value as Quant)}>{Object.keys(QUANT_BITS).map((q) => <option key={q}>{q}</option>)}</select></label>
            <label className="text-xs text-mist">Context (tokens)<select className="field w-full mt-1" value={ctx} onChange={(e) => setCtx(Number(e.target.value))}>{[4096, 8192, 32768, 131072].map((c) => <option key={c} value={c}>{c.toLocaleString("en-CA")}</option>)}</select></label>
          </div>
          {mem && <><div className="flex h-6 rounded-full overflow-hidden" role="img" aria-label={`Weights ${mem.weights.toFixed(1)} GB, KV cache ${mem.kv.toFixed(1)} GB, overhead ${mem.overhead} GB`}>
            <div style={{ flex: mem.weights, background: "#8b5cf6" }} /><div style={{ flex: mem.kv, background: "#22d3ee" }} /><div style={{ flex: mem.overhead, background: "#fcd34d" }} /></div>
            <div className="grid grid-cols-4 gap-2 mt-3 text-center text-xs">{[["Weights", mem.weights], ["KV cache", mem.kv], ["Runtime", mem.overhead], ["Total", mem.total]].map(([k, v]) => <div key={k as string} className="glass p-2"><div className="text-off">{k}</div><div className="text-white font-semibold">{(v as number).toFixed(1)} GB</div></div>)}</div>
            <p className="text-xs text-mist mt-3">{mem.total <= 6 ? "Likely fits a 16 GB laptop alongside the OS and apps." : mem.total <= 12 ? "Needs a 16–32 GB machine; check free RAM first." : "Needs a workstation or GPU server."} Estimate only: measure with the real runtime.</p></>}
        </Card>
        <Card title="Recommended development order"><FlowSteps steps={ORDER} label="Recommended order" colors={["#2dd4bf", "#fcd34d", "#c4b5fd", "#67e8f9", "#f0abfc"]} /></Card>
      </div>

      <Card title="Prompting, retrieval, fine-tuning and statistics" className="mb-5">
        <div className="overflow-x-auto scroll-thin"><table className="table"><thead><tr><th>Technique</th><th>What it is</th><th>Data needed</th><th>Cost</th><th>Use when</th><th>Risk</th></tr></thead><tbody>{TECHNIQUES.map((t) => <tr key={t.name}><td className="text-white">{t.name}</td><td>{t.what}</td><td>{t.data}</td><td>{t.cost}</td><td>{t.when}</td><td>{t.risk}</td></tr>)}</tbody></table></div>
      </Card>

      <div className="grid xl:grid-cols-[1.2fr_1fr] gap-5 mb-5">
        <Card title="Training estimator and approval gate" icon={<Lock size={16} className="text-warn" />}>
          <div className="grid sm:grid-cols-3 gap-3 mb-3">
            <label className="text-xs text-mist">Method<select className="field w-full mt-1" value={method} onChange={(e) => setMethod(e.target.value as Method)}>{(["QLoRA", "LoRA", "Full fine-tuning"] as Method[]).map((x) => <option key={x}>{x}</option>)}</select></label>
            <label className="text-xs text-mist">Training tokens<input type="number" className="field w-full mt-1" value={tokens} step={100000} min={0} onChange={(e) => setTokens(Number(e.target.value) || 0)} /></label>
            <label className="text-xs text-mist">Epochs<input type="number" className="field w-full mt-1" value={epochs} min={1} onChange={(e) => setEpochs(Number(e.target.value) || 1)} /></label>
            <label className="text-xs text-mist">Hardware<select className="field w-full mt-1" value={hw} onChange={(e) => { setHw(e.target.value as "local" | "hosted"); setApproved(false); }}><option value="local">Local GPU (owned)</option><option value="hosted">Hosted GPU (paid)</option></select></label>
            <label className="text-xs text-mist">GPU throughput (TFLOPS, bf16)<input type="number" className="field w-full mt-1" value={tflops} min={1} onChange={(e) => setTflops(Number(e.target.value) || 1)} /></label>
            {hw === "hosted" && <label className="text-xs text-mist">Price per GPU-hour (USD)<input type="number" className="field w-full mt-1" value={rate} step={0.1} min={0} onChange={(e) => { setRate(Number(e.target.value) || 0); setApproved(false); }} /></label>}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">{[["GPU memory (est.)", tm ? `${tm.toFixed(1)} GB` : "—"], ["Training time (est.)", hrs ? `${hrs < 1 ? (hrs * 60).toFixed(0) + " min" : hrs.toFixed(1) + " h"}` : "—"], ["Storage", `${adapterGb < 1 ? (adapterGb * 1000).toFixed(0) + " MB adapter" : adapterGb.toFixed(1) + " GB"}`], ["Expected cost", hw === "local" ? "USD 0 (owned)" : `USD ${cost.toFixed(2)}`]].map(([k, v]) => <div key={k} className="glass p-2"><div className="text-off">{k}</div><div className="text-white font-semibold">{v}</div></div>)}</div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {paid && <label className="flex items-center gap-2 text-sm text-warn"><input type="checkbox" checked={approved} onChange={(e) => setApproved(e.target.checked)} className="h-4 w-4 accent-[#fcd34d]" />I approve spending up to USD {cost.toFixed(2)}</label>}
            <button className="btn btn-primary" disabled={(paid && !approved) || (hw === "hosted" && rate === 0)}>{paid ? "Request approved run (simulation)" : "Plan local run (simulation)"}</button>
          </div>
          {hw === "hosted" && rate === 0 && <p className="text-xs text-warn mt-2">Enter the provider's GPU-hour price before a hosted run can be planned.</p>}
          <p className="text-[11px] text-off mt-3">Estimates use rules of thumb: QLoRA ≈ 0.7 bytes/parameter, LoRA ≈ 2.2, full fine-tuning ≈ 16 (weights, gradients, Adam states), plus activations; time ≈ 6 × active parameters × tokens ÷ (TFLOPS × 35% utilisation). Nothing is started from this page, and no paid job ever starts without explicit approval. Free research compute is never assumed.</p>
          <Notice tone="warn"><ShieldAlert size={14} className="inline mr-1" />Never train on identifiable patient information. Training data is synthetic or reviewed, de-identified examples with a licence that permits the use.</Notice>
        </Card>
        <div className="space-y-5">
          <Card title="Training pipeline"><FlowSteps steps={TRAIN_FLOW} label="Training pipeline" colors={TRAIN_FLOW.map(() => "#f0abfc")} /></Card>
          <Card title="Inference pipeline"><FlowSteps steps={INFER_FLOW} label="Inference pipeline" colors={INFER_FLOW.map(() => "#22d3ee")} /></Card>
        </div>
      </div>

      <Card title="Hugging Face: experimentation ecosystem, not a health database">
        <div className="grid md:grid-cols-2 gap-6">
          <div><div className="text-sm text-white font-semibold mb-2">Use it for</div><ul className="text-sm text-[#d7dbee] list-disc pl-4 space-y-1"><li>Model discovery, model cards and licences</li><li>Downloading model artefacts (e.g. GGUF builds)</li><li>Public datasets whose licences permit the use</li><li>Private LoRA adapters (no user data inside)</li><li>Static demo Spaces and research experiments</li></ul></div>
          <div><div className="text-sm text-white font-semibold mb-2">Verified limits</div>{PRICING.providers.huggingface.facts.map((f) => <KV key={f.item} k={f.item}>{f.value}</KV>)}</div>
        </div>
        <Notice tone="warn">Public model storage is not a private health database. Static Spaces aren't production inference. Free CPU hardware doesn't mean unlimited free inference, and GPU hardware is billed by the hour. Never upload identifiable FEMORA user data to public repositories or Spaces.</Notice>
        <div className="mt-3"><Sources items={[{ label: "Hugging Face storage limits", url: "https://huggingface.co/docs/hub/storage-limits" }, { label: "Spaces overview", url: "https://huggingface.co/docs/hub/spaces-overview" }, { label: "Hugging Face pricing", url: "https://huggingface.co/pricing" }]} checked="6 Dec 2026" /></div>
      </Card>
    </div>
  );
}
