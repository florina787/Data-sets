import { useState } from "react";
import { Card, KV, Notice, PageHeader } from "../components/shared/ui";
import { FlowSteps } from "../components/diagram/FlowSteps";
import { CLASS_COLOR, CLASS_LABEL, LINEAGE, LINEAGE_EDGES, PIPELINE, PIPELINE_DETAIL, type DataClass } from "../data/content";
import { useReduced } from "../hooks/useReducedMotion";

const SOURCES: { cls: DataClass; items: string[] }[] = [
  { cls: "population", items: ["Women's health surveys", "Menopause research", "NHANES (in use, public domain)", "SWAN, WHI (restricted: data-use agreements required)"] },
  { cls: "individual", items: ["Profile & age range", "Menstrual cycle", "Symptoms, lifestyle, sleep, nutrition", "Medication, labs, medical records", "Observations & permitted conversations"] },
  { cls: "device", items: ["Apple Health", "Samsung Health / Health Connect", "Fitbit (Google Health API)", "Garmin", "Oura", "Other supported devices"] },
];

function SeparatedStreams() {
  const reduce = useReduced();
  const lanes: DataClass[] = ["population", "evidence", "individual", "device", "ai"];
  const stages = ["Source", "Validate", "Classify", "Store", "Use"];
  const stores: Record<DataClass, string> = { population: "Research store (aggregates)", evidence: "Knowledge base", individual: "Longitudinal store", device: "Longitudinal store (device-tagged)", ai: "Labelled AI output" };
  return (
    <svg viewBox="0 0 900 300" className="w-full h-auto" role="img" aria-label="Five data classes flow in separate lanes from source to use and are never merged">
      {stages.map((s, k) => <text key={s} x={110 + k * 170} y={18} textAnchor="middle" fill="#8b93b0" fontSize="11" letterSpacing="2">{s.toUpperCase()}</text>)}
      {lanes.map((l, k) => { const y = 50 + k * 52; const id = `lane-${l}`; return (
        <g key={l}>
          <path id={id} d={`M30,${y} L870,${y}`} stroke={CLASS_COLOR[l]} strokeOpacity=".35" strokeWidth="10" strokeLinecap="round" />
          {!reduce && [0, 1, 2, 3].map((j) => <circle key={j} r="4" fill={CLASS_COLOR[l]}><animateMotion dur={`${4 + k * 0.4}s`} begin={`${j * 1.1}s`} repeatCount="indefinite"><mpath href={`#${id}`} /></animateMotion></circle>)}
          <text x={34} y={y - 10} fill={CLASS_COLOR[l]} fontSize="11" fontWeight="700">{CLASS_LABEL[l]}</text>
          <text x={866} y={y - 10} textAnchor="end" fill="#a9b1cf" fontSize="10">{stores[l]}</text>
        </g>); })}
    </svg>
  );
}

export default function Ingestion() {
  const [step, setStep] = useState(0);
  const [node, setNode] = useState(LINEAGE[8]);
  const reduce = useReduced();
  const pos = Object.fromEntries(LINEAGE.map((n) => [n.id, n]));
  return (
    <div>
      <PageHeader eyebrow="Data ingestion pipeline" title="Twelve steps from source to experience" lead="Population research, individual records and device data each enter on their own path. Every record is classified and keeps its provenance; the five data classes are never merged." />
      <div className="grid lg:grid-cols-3 gap-5 mb-6">{SOURCES.map((s) => <Card key={s.cls} title={CLASS_LABEL[s.cls]} icon={<span className="h-2.5 w-2.5 rounded-full" style={{ background: CLASS_COLOR[s.cls] }} />}><ul className="text-sm text-[#d7dbee] list-disc pl-4 space-y-1">{s.items.map((i) => <li key={i}>{i}</li>)}</ul></Card>)}</div>
      <div className="grid xl:grid-cols-[360px_1fr] gap-5">
        <Card title="Pipeline"><FlowSteps steps={PIPELINE} active={step} onPick={setStep} label="Ingestion pipeline steps" colors={PIPELINE.map((_, i) => ["#67e8f9", "#c4b5fd", "#8b5cf6", "#2dd4bf"][Math.floor(i / 3)])} /></Card>
        <div className="space-y-5">
          <Card title={`${step + 1}. ${PIPELINE[step]}`}><p className="text-[#e4e7f5] leading-relaxed">{PIPELINE_DETAIL[PIPELINE[step]]}</p>
            <div className="flex gap-2 mt-4"><button className="btn" disabled={step === 0} onClick={() => setStep(step - 1)}>Previous step</button><button className="btn btn-primary" disabled={step === PIPELINE.length - 1} onClick={() => setStep(step + 1)}>Next step</button></div></Card>
          <Card title="Five data classes, five separate lanes"><SeparatedStreams /></Card>
        </div>
      </div>

      <h2 className="font-display text-2xl text-white mt-10 mb-4">Interactive data lineage</h2>
      <div className="grid xl:grid-cols-[1.6fr_1fr] gap-5">
        <Card>
          <svg viewBox="0 0 900 400" className="w-full h-auto" role="group" aria-label="Data lineage graph: select a node to see its provenance">
            {LINEAGE_EDGES.map(([a, b]) => { const p = pos[a], q = pos[b]; const id = `ln-${a}-${b}`; const hot = node.id === a || node.id === b; return <g key={id}><path id={id} d={`M${p.x + 60},${p.y} C${p.x + 120},${p.y} ${q.x - 80},${q.y} ${q.x - 60},${q.y}`} stroke={CLASS_COLOR[p.cls]} strokeOpacity={hot ? 0.95 : 0.35} strokeWidth={hot ? 2.4 : 1.4} fill="none" />{!reduce && <circle r="3" fill={CLASS_COLOR[p.cls]}><animateMotion dur="2.4s" repeatCount="indefinite"><mpath href={`#${id}`} /></animateMotion></circle>}</g>; })}
            {LINEAGE.map((n) => <g key={n.id} role="button" tabIndex={0} aria-label={`${n.label}, ${CLASS_LABEL[n.cls]}`} className="cursor-pointer" onClick={() => setNode(n)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setNode(n))}>
              <rect x={n.x - 60} y={n.y - 20} width="120" height="40" rx="12" fill="#0d1532" stroke={CLASS_COLOR[n.cls]} strokeWidth={node.id === n.id ? 2.4 : 1} />
              <text x={n.x} y={n.y + 4} textAnchor="middle" fill="#fff" fontSize="11">{n.label}</text></g>)}
          </svg>
        </Card>
        <Card title={node.label} right={<span className="chip" style={{ color: CLASS_COLOR[node.cls] }}>{CLASS_LABEL[node.cls]}</span>}>
          <p className="text-sm text-[#d7dbee]">{node.detail}</p>
          <KV k="Upstream">{LINEAGE_EDGES.filter(([, b]) => b === node.id).map(([a]) => pos[a].label).join(", ") || "Origin"}</KV>
          <KV k="Downstream">{LINEAGE_EDGES.filter(([a]) => a === node.id).map(([, b]) => pos[b].label).join(", ") || "End user"}</KV>
        </Card>
      </div>
      <div className="mt-5"><Notice>Population research only ever reaches Muse as aggregate statistics with their source, never as an individual participant's row. Muse's answer is always labelled as AI-generated.</Notice></div>
    </div>
  );
}
