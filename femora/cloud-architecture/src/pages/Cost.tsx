import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, Notice, PageHeader, Tabs } from "../components/shared/ui";
import { estimate, FREE_ALERT, type CostInputs, type Scenario } from "../logic/cost";
import { AI, AWS, GCP, PRICING, type Unit } from "../data/config";
import { fmtNum } from "../utils/formatters";

const FIELDS: [keyof CostInputs, string, number][] = [["users", "Users", 1], ["dauShare", "Daily active share (0–1)", 0.05], ["apiCallsPerDau", "API calls per active user / day", 1], ["payloadKb", "Average response payload (KB)", 1], ["objectGb", "Object storage (GB)", 1], ["dbGb", "Database size (GB)", 1], ["backupMultiplier", "Backup multiplier", 0.5], ["modelRequestsPerDau", "Model requests per active user / day", 1], ["tokensIn", "Input tokens per request", 100], ["tokensOut", "Output tokens per request", 50]];
const SC: { id: Scenario; label: string }[] = [{ id: "zero", label: "$0 prototype" }, { id: "budget", label: "Low-budget launch" }, { id: "production", label: "Production-ready" }];

export default function Cost() {
  const [i, setI] = useState<CostInputs>({ users: 500, dauShare: 0.35, apiCallsPerDau: 40, payloadKb: 8, objectGb: 5, dbGb: 2, backupMultiplier: 2, modelRequestsPerDau: 3, tokensIn: 1500, tokensOut: 300, inference: "local", canadianRegion: true });
  const [sc, setSc] = useState<Scenario>("budget");
  const g = useMemo(() => estimate("gcp", sc, i), [sc, i]); const a = useMemo(() => estimate("aws", sc, i), [sc, i]);
  const data = g.lines.map((l, k) => ({ k: l.label, GCP: +l.usd.toFixed(2), AWS: +a.lines[k].usd.toFixed(2) }));
  const units: [string, Unit][] = [...Object.entries(GCP).map(([k, u]) => [`GCP ${k}`, u] as [string, Unit]), ...Object.entries(AWS).map(([k, u]) => [`AWS ${k}`, u] as [string, Unit]), ...Object.entries(AI).map(([k, u]) => [`AI ${k}`, u] as [string, Unit])];
  return (
    <div>
      <PageHeader eyebrow="Cost estimator" title="What would this cost per month?" lead="Separate Google Cloud and AWS estimates for three scenarios. Verified unit prices are marked; everything else is a labelled estimate. Nothing here deploys anything." />
      <div className="mb-4"><Tabs value={sc} onChange={setSc} items={SC} label="Scenario" /></div>
      <div className="grid xl:grid-cols-[320px_1fr] gap-5">
        <Card title="Inputs"><div className="space-y-2">{FIELDS.map(([k, l, step]) => <label key={k} className="block text-xs text-mist">{l}<input type="number" min={0} step={step} className="input mt-1" value={i[k] as number} onChange={(e) => setI({ ...i, [k]: Math.max(0, Number(e.target.value) || 0) })} /></label>)}
          <label className="block text-xs text-mist">Inference<select className="input mt-1" value={i.inference} onChange={(e) => setI({ ...i, inference: e.target.value as "local" | "hosted" })}><option value="local">Local model</option><option value="hosted">Hosted model (placeholder prices)</option></select></label>
          <label className="flex gap-2 items-center text-xs text-mist"><input type="checkbox" checked={i.canadianRegion} onChange={(e) => setI({ ...i, canadianRegion: e.target.checked })} />Canadian region</label></div></Card>
        <div className="space-y-5">
          <div className="grid sm:grid-cols-3 gap-3 text-center">{[["Google Cloud", g.total], ["AWS", a.total], ["Requests / month", null]].map(([k, val]) => <div key={k as string} className="glass p-3"><div className="text-[10px] uppercase tracking-wider text-off">{k}</div><div className="text-white font-semibold text-xl mt-1" aria-live="polite">{val === null ? fmtNum(Math.round(g.requests)) : `USD ${(val as number).toFixed(2)}`}</div></div>)}</div>
          {(g.exceedsFree || a.exceedsFree) && <Notice tone="warn">{FREE_ALERT}</Notice>}
          {[...new Set([...g.warnings, ...a.warnings])].map((w) => <p key={w} className="text-sm text-[#f6e2bd]">⚠ {w}</p>)}
          <Card title="Breakdown (USD / month)"><div className="h-64" role="img" aria-label="Cost per category for GCP and AWS"><ResponsiveContainer width="100%" height="100%"><BarChart data={data}><CartesianGrid stroke="rgba(255,255,255,.06)" /><XAxis dataKey="k" stroke="#8b93b0" fontSize={10} /><YAxis stroke="#8b93b0" fontSize={10} width={50} /><Tooltip contentStyle={{ background: "#0d1532", border: "1px solid rgba(196,181,253,.3)", borderRadius: 12, fontSize: 12 }} /><Legend wrapperStyle={{ fontSize: 11 }} /><Bar dataKey="GCP" fill="#67e8f9" isAnimationActive={false} /><Bar dataKey="AWS" fill="#c4b5fd" isAnimationActive={false} /></BarChart></ResponsiveContainer></div>
            <div className="overflow-x-auto scroll-thin mt-3"><table className="table"><thead><tr><th>Category</th><th>GCP</th><th>AWS</th><th>Notes (GCP / AWS)</th></tr></thead><tbody>{g.lines.map((l, k) => <tr key={l.key}><td className="text-white">{l.label}</td><td>{l.usd.toFixed(2)}{l.freeApplied && <span className="text-good text-[10px]"> free</span>}</td><td>{a.lines[k].usd.toFixed(2)}{a.lines[k].freeApplied && <span className="text-good text-[10px]"> free</span>}</td><td className="text-mist text-xs">{l.note} / {a.lines[k].note}</td></tr>)}</tbody></table></div></Card>
          <Card title="Unit prices used"><div className="overflow-x-auto scroll-thin max-h-72"><table className="table"><thead><tr><th>Unit</th><th>USD</th><th>Status</th></tr></thead><tbody>{units.map(([k, u]) => <tr key={k}><td>{k}</td><td>{u.value}</td><td className={u.status === "verified" ? "text-good" : "text-warn"}>{u.source ? <a className="link" href={u.source} target="_blank" rel="noreferrer">{u.status}</a> : u.status}</td></tr>)}</tbody></table></div>
            <p className="text-xs text-mist mt-2">Confirm with the official calculators: <a className="link" href={PRICING.calculators.gcp} target="_blank" rel="noreferrer">Google Cloud</a> · <a className="link" href={PRICING.calculators.aws} target="_blank" rel="noreferrer">AWS</a>. Taxes and currency conversion excluded.</p></Card>
        </div>
      </div>
    </div>
  );
}
