import { useMemo, useState } from "react";
import { Card, KV, Notice, PageHeader } from "../components/shared/ui";
import { classify, EXAMPLES, localConfidence, route, ROUTE_NAME, type Policy, type Route } from "../logic/routing";

const COLORS: Record<Route, string> = { A: "#2dd4bf", B: "#fcd34d", C: "#c4b5fd", D: "#f0abfc", E: "#fb7185" };
const TREE: { id: Route; q: string }[] = [{ id: "E", q: "Urgent symptoms?" }, { id: "A", q: "Pure calculation?" }, { id: "B", q: "Needs medical evidence?" }, { id: "C", q: "Local confidence ≥ threshold?" }, { id: "D", q: "Policy + consent + budget allow hosted?" }];

export default function Routing() {
  const [text, setText] = useState(EXAMPLES[0]);
  const [p, setP] = useState<Policy>({ localModel: "Qwen3-4B-Instruct-2507 (Q4_K_M)", hostedModel: "Hosted model (reviewed provider)", allowHosted: false, userConsentHosted: false, confidenceThreshold: 0.6, costCeilingUsd: 0, spentUsd: 0, estCostPerHostedCall: 0.002, requestsToday: 3, dailyLimit: 200 });
  const f = useMemo(() => classify(text), [text]);
  const d = useMemo(() => route(f, p), [f, p]);
  const set = <K extends keyof Policy>(k: K, val: Policy[K]) => setP({ ...p, [k]: val });
  const num = (k: keyof Policy, label: string, step = 1) => <label className="block text-xs text-mist">{label}<input type="number" step={step} min={0} className="input mt-1" value={p[k] as number} onChange={(e) => set(k, Math.max(0, Number(e.target.value) || 0) as never)} /></label>;
  const chk = (k: keyof Policy, label: string) => <label className="flex gap-2 items-center text-xs text-mist"><input type="checkbox" checked={p[k] as boolean} onChange={(e) => set(k, e.target.checked as never)} />{label}</label>;
  return (
    <div>
      <PageHeader eyebrow="Model routing engine" title="The cheapest safe answer wins" lead="Every request goes through deterministic rules first. Calculations never reach an LLM; urgent symptoms bypass all models; hosted models need policy, consent and budget. Try a question." />
      <div className="grid xl:grid-cols-[1.2fr_1fr] gap-5">
        <div className="space-y-5">
          <Card title="Question"><textarea className="input min-h-20" value={text} onChange={(e) => setText(e.target.value)} aria-label="Question to route" />
            <div className="flex flex-wrap gap-1.5 mt-2">{EXAMPLES.map((x) => <button key={x} className="chip cursor-pointer text-left" onClick={() => setText(x)}>{x.length > 48 ? x.slice(0, 46) + "…" : x}</button>)}</div></Card>
          <Card title="Decision tree">
            <ol className="space-y-2" aria-live="polite">{TREE.map((n) => { const hit = d.route === n.id; return <li key={n.id} className="glass p-3 flex items-center gap-3" style={{ borderColor: hit ? COLORS[n.id] : undefined, boxShadow: hit ? `0 0 0 1px ${COLORS[n.id]}` : undefined }}><span className="h-7 w-7 rounded-full grid place-items-center text-xs font-bold text-ink" style={{ background: COLORS[n.id] }}>{n.id}</span><span className="text-sm text-white flex-1">{n.q}</span><span className="text-xs" style={{ color: COLORS[n.id] }}>{ROUTE_NAME[n.id]}</span></li>; })}</ol>
          </Card>
          <Card title={<span>Result: <span style={{ color: COLORS[d.route] }}>Route {d.route} · {ROUTE_NAME[d.route]}</span></span>}>
            <KV k="Handled by">{d.model}</KV><KV k="Task">{f.task}</KV><KV k="Complexity">{(f.complexity * 100).toFixed(0)}%</KV><KV k="Local confidence">{(localConfidence(f) * 100).toFixed(0)}%</KV><KV k="Personal data">{f.containsHealthData ? "Yes" : "No"}</KV>
            {d.blocked && <Notice tone="warn">{d.blocked}</Notice>}
            <ol className="list-decimal pl-5 text-xs text-[#d7dbee] mt-3 space-y-1">{d.path.map((x, i) => <li key={i}>{x}</li>)}</ol></Card>
        </div>
        <Card title="Policy controls"><div className="space-y-2.5">
          <label className="block text-xs text-mist">Local model<input className="input mt-1" value={p.localModel} onChange={(e) => set("localModel", e.target.value)} /></label>
          <label className="block text-xs text-mist">Hosted model<input className="input mt-1" value={p.hostedModel} onChange={(e) => set("hostedModel", e.target.value)} /></label>
          {chk("allowHosted", "Organisation policy allows hosted models")}{chk("userConsentHosted", "User consented to hosted processing")}
          <label className="block text-xs text-mist">Confidence threshold: {(p.confidenceThreshold * 100).toFixed(0)}%<input type="range" min={0} max={1} step={0.05} value={p.confidenceThreshold} onChange={(e) => set("confidenceThreshold", Number(e.target.value))} className="w-full accent-[#22d3ee]" /></label>
          {num("costCeilingUsd", "Monthly cost ceiling (USD)", 1)}{num("spentUsd", "Spent this month (USD)", 0.5)}{num("estCostPerHostedCall", "Estimated cost per hosted call (USD)", 0.001)}{num("requestsToday", "Requests today")}{num("dailyLimit", "Daily request limit")}
          <p className="text-[11px] text-off">Defaults: hosted disabled, $0 ceiling. Raising the ceiling is an owner decision, never automatic.</p></div></Card>
      </div>
    </div>
  );
}
