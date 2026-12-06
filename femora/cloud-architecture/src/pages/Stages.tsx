import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Bullets, Card, KV, Notice, PageHeader, Tabs } from "../components/shared/ui";
import { ArchitectureDiagram } from "../components/diagram/ArchitectureDiagram";
import { ComponentPanel } from "../components/diagram/ComponentPanel";
import { activeAt, COMPONENTS, STAGES, stageIndex, STAGE_ORDER, type Component, type Platform, type StageId } from "../data/components";
import { GROWTH_STOPS, simulate } from "../logic/growth";
import { fmtBytes } from "../logic/storage";
import { FREE_ALERT } from "../logic/cost";
import { ROUTE_NAME, type Route } from "../logic/routing";
import { PLATFORMS } from "./System";
import { fmtNum } from "../utils/formatters";

const PROTOTYPE = [
  ["Frontend", "Existing React + Vite site on GitHub Pages; synthetic demo data"],
  ["Backend", "FastAPI (Python) in Docker for reproducible local development"],
  ["Database", "Local PostgreSQL; SQLite only for isolated early tests, with PostgreSQL-compatible migrations"],
  ["AI", "Qwen3-4B-Instruct-2507 (Apache 2.0) quantised with llama.cpp behind a model-independent gateway; no paid API calls"],
  ["Hardware check", "Weights alone are ≈2.4 GB at Q4_K_M (estimate). Measure tokens/second on the actual laptop before committing"],
  ["Research", "NHANES files on local disk, data dictionary and quality reports; never mixed with user data"],
  ["Storage plan", "Code → GitHub · public model artefacts → Hugging Face (licence permitting) · research → local disk · prototype records → local PostgreSQL · no identifiable records in any public repository"],
];

export default function Stages() {
  const [stage, setStage] = useState<StageId>("prototype");
  const [platform, setPlatform] = useState<Platform>("gcp");
  const [pick, setPick] = useState<Component | null>(null);
  const [stop, setStop] = useState(2);
  const [simPlatform, setSimPlatform] = useState<Platform>("gcp");
  const s = STAGES.find((x) => x.id === stage)!;
  const plat = stage === "prototype" ? "local" : platform;
  const ids = activeAt(stage).filter((c) => plat !== "local" || c.impl.local !== "—").map((c) => c.id);
  const fresh = new Set(COMPONENTS.filter((c) => c.from === stage).map((c) => c.id));
  const users = GROWTH_STOPS[stop];
  const sim = useMemo(() => simulate(users, simPlatform), [users, simPlatform]);
  const prevIds = useMemo(() => new Set(stop > 0 ? simulate(GROWTH_STOPS[stop - 1], simPlatform).nodes.map((n) => n.id) : []), [stop, simPlatform]);
  const simFresh = new Set(sim.nodes.map((n) => n.id).filter((id) => !prevIds.has(id)));

  return (
    <div>
      <PageHeader eyebrow="Five scaling stages" title="Add infrastructure only when the workload needs it" lead="Pick a stage to see its architecture, what's new (pulsing), its limitations and its checklist. Then use the simulator to watch the architecture grow from one user to a million." />
      <div className="mb-4"><Tabs value={stage} onChange={setStage} items={STAGES.map((x, k) => ({ id: x.id, label: `${k + 1}. ${x.name}` }))} label="Scaling stage" /></div>
      <div className="grid xl:grid-cols-[1.6fr_1fr] gap-5">
        <Card title={`${s.name} · ${s.users} users`} right={stage !== "prototype" ? <Tabs value={platform} onChange={setPlatform} items={PLATFORMS.filter((p) => p.id !== "local")} label="Platform for this stage" /> : <span className="chip">Local</span>}>
          <ArchitectureDiagram ids={ids} platform={plat} fresh={fresh} selected={pick?.id} onPick={setPick} label={`${s.name} stage architecture`} />
        </Card>
        <div className="space-y-5">
          <Card title="Goal"><p className="text-sm text-[#d7dbee]">{s.goal}</p><div className="grid grid-cols-2 gap-2 mt-3 text-center text-xs"><div className="glass p-2"><div className="text-off">Storage envelope</div><div className="text-white font-semibold">{s.storage}</div></div><div className="glass p-2"><div className="text-off">Cost target</div><div className="text-white font-semibold">{s.target}</div></div></div></Card>
          <Card title="New at this stage">{fresh.size ? <div className="flex flex-wrap gap-1.5">{[...fresh].map((id) => { const c = COMPONENTS.find((x) => x.id === id)!; return <button key={id} className="chip cursor-pointer" onClick={() => setPick(c)}>{c.label}</button>; })}</div> : <p className="text-sm text-mist">Nothing new.</p>}</Card>
          <Card title="Limitations"><Bullets items={s.limitations} /></Card>
          <Card title="Checklist"><ul className="space-y-1.5 text-sm">{s.checklist.map((x) => <li key={x} className="flex gap-2 text-[#d7dbee]"><CheckCircle2 size={15} className="text-teal shrink-0 mt-0.5" />{x}</li>)}</ul></Card>
        </div>
      </div>
      {stage === "prototype" && <Card title="Stage 1 in detail: the $0 prototype" className="mt-5">{PROTOTYPE.map(([k, v]) => <KV key={k} k={k}>{v}</KV>)}</Card>}

      <h2 className="font-display text-2xl text-white mt-12 mb-2">User-growth simulator</h2>
      <p className="text-sm text-mist mb-4">Drag the slider. Components are added, storage and traffic grow, routing shifts and the estimated monthly cost updates. Assumes profile B (normal wearable data), 35% daily active, 40 API calls per active user, local inference, Canadian region.</p>
      <Card>
        <div className="flex flex-wrap items-center gap-4 mb-4">
          <label className="flex-1 min-w-[240px]"><span className="text-xs text-mist">Users: <strong className="text-white text-base">{fmtNum(users)}</strong></span>
            <input type="range" min={0} max={GROWTH_STOPS.length - 1} step={1} value={stop} onChange={(e) => setStop(Number(e.target.value))} className="w-full accent-[#22d3ee]" aria-label="Number of users" aria-valuetext={`${fmtNum(users)} users`} />
            <div className="flex justify-between text-[10px] text-off">{GROWTH_STOPS.map((g) => <span key={g}>{fmtNum(g)}</span>)}</div></label>
          <Tabs value={simPlatform} onChange={setSimPlatform} items={PLATFORMS} label="Simulator platform" />
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-4 text-center">
          {[["Stage", STAGES[stageIndex(sim.stage)].name], ["Components", String(sim.nodes.length)], ["Stored data (12 mo.)", fmtBytes(sim.storageGb)], ["API requests / day", fmtNum(sim.reqPerDay)], ["Est. monthly cost", `USD ${fmtNum(sim.cost.total)}`]].map(([k, v]) => <div key={k} className="glass p-3"><div className="text-[10px] uppercase tracking-wider text-off">{k}</div><div className="text-white font-semibold text-lg mt-1" aria-live="polite">{v}</div></div>)}
        </div>
        <ArchitectureDiagram ids={sim.nodes.map((n) => n.id)} platform={simPlatform} fresh={simFresh} onPick={setPick} label={`Architecture for ${fmtNum(users)} users`} />
        <div className="grid lg:grid-cols-2 gap-5 mt-4">
          <div><div className="text-sm text-white font-semibold mb-2">Routing mix (share of requests, illustrative)</div>
            <div className="h-40" role="img" aria-label="Share of requests per AI route"><ResponsiveContainer width="100%" height="100%"><BarChart data={(Object.keys(sim.routing) as Route[]).map((r) => ({ r: ROUTE_NAME[r], v: sim.routing[r] }))} layout="vertical" margin={{ left: 30 }}>
              <XAxis type="number" stroke="#8b93b0" fontSize={10} unit="%" /><YAxis type="category" dataKey="r" stroke="#8b93b0" fontSize={10} width={130} /><Tooltip contentStyle={{ background: "#0d1532", border: "1px solid rgba(196,181,253,.3)", borderRadius: 12, fontSize: 12 }} />
              <Bar dataKey="v" isAnimationActive={false} radius={[0, 6, 6, 0]}>{["#2dd4bf", "#fcd34d", "#c4b5fd", "#f0abfc", "#fb7185"].map((c) => <Cell key={c} fill={c} />)}</Bar></BarChart></ResponsiveContainer></div></div>
          <div className="space-y-2">{sim.cost.exceedsFree && sim.stage !== "prototype" && <Notice tone="warn">{FREE_ALERT}</Notice>}
            {sim.warnings.map((w) => <div key={w} className="flex gap-2 text-sm text-[#f6e2bd]"><AlertTriangle size={15} className="shrink-0 mt-0.5 text-warn" />{w}</div>)}
            {!sim.warnings.length && <p className="text-sm text-mist">No migration warnings at this size.</p>}
            <p className="text-[11px] text-off">Recommended next stage after this: {STAGES[Math.min(4, stageIndex(sim.stage) + 1)].name}. Move when the migration triggers are measured, not when a user count is reached.</p></div>
        </div>
      </Card>
      <p className="text-[11px] text-off mt-2">Stage order: {STAGE_ORDER.map((x) => STAGES.find((y) => y.id === x)!.name).join(" → ")}.</p>
      <ComponentPanel c={pick} platform={stage === "prototype" ? "local" : platform} onClose={() => setPick(null)} />
    </div>
  );
}
