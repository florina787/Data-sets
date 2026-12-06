import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BrainCircuit, Send } from "lucide-react";
import { Bullets, Card, DemoBadge, Notice, PageHeader } from "../components/shared/ui";
import { baseline, cycleStats, forecastNextPeriod, scenarios } from "../services/intelligenceService";
import { LABS } from "../data/syntheticPatient";
import { fmtDate } from "../utils/formatters";
import { useReduced } from "../hooks/useReducedMotion";
import type { Provenance } from "../types/clinical";
import { PROVENANCE_LABEL } from "../types/clinical";

interface EvidenceNode { label: string; kind: Provenance }
interface Answer { q: string; text: string; evidence: EvidenceNode[]; limits: string[]; ask: string[] }

export function buildAnswers(): Answer[] {
  const sc = Object.fromEntries(scenarios().map((s) => [s.id, s]));
  const fc = forecastNextPeriod(); const cs = cycleStats(); const rhr = baseline("rhr");
  const fer = LABS.filter((l) => l.analyte === "Ferritin");
  return [
    { q: "Has my sleep changed?", text: sc.sleep.observation + " " + sc.sleep.association + " " + sc.sleep.notCausation,
      evidence: [{ label: "Sleep duration (Apple Watch, Oura)", kind: "device-estimate" }, { label: "Night-sweat log", kind: "patient-reported" }, { label: "Personal baseline", kind: "ai-inference" }], limits: sc.sleep.limitations, ask: ["Could night sweats be affecting my sleep?", "What can I try before considering treatment?"] },
    { q: "Has my resting heart rate changed compared with my baseline?", text: `${sc.rhr.observation} ${sc.rhr.notCausation}`,
      evidence: [{ label: "Resting HR (Apple Watch)", kind: "measured" }, { label: `Baseline of ${rhr.days} days`, kind: "ai-inference" }], limits: sc.rhr.limitations, ask: ["Is this change something to investigate?"] },
    { q: "Why am I feeling tired?", text: `I can't tell you the cause. What I can see: ${sc.fatigue.observation} ${sc.fatigue.notCausation}`,
      evidence: [{ label: "Fatigue log", kind: "patient-reported" }, { label: "Sleep trend", kind: "device-estimate" }, { label: `Ferritin ${fer.map((f) => f.value).join(" → ")} µg/L`, kind: "clinical" }], limits: sc.fatigue.limitations, ask: ["Should my ferritin be rechecked?", "Could my thyroid or perimenopause contribute?"] },
    { q: "When is my next period likely?", text: fc.declined ? `Recent cycles vary too much for a useful window (${cs.min}–${cs.max} days).` : `Most likely between ${fmtDate(fc.earliest)} and ${fmtDate(fc.latest)}, around ${fmtDate(fc.start)}. Confidence is ${fc.confidence}: your recent cycles ranged ${cs.min}–${cs.max} days.`,
      evidence: [{ label: `${cs.lengths.length} logged cycles`, kind: "patient-reported" }, { label: "Forecast model", kind: "ai-inference" }], limits: ["Not a contraceptive method", "Irregular cycles widen the window"], ask: ["Are my cycle changes consistent with perimenopause?"] },
    { q: "What patterns do you see in my cycle?", text: `${sc.cycle.observation} ${sc.cycle.notCausation}`,
      evidence: [{ label: "Cycle starts", kind: "patient-reported" }, { label: "Night-sweat log", kind: "patient-reported" }], limits: sc.cycle.limitations, ask: ["Would a hormone test on a specific cycle day help?"] },
    { q: "Am I in menopause?", text: "I can't determine that. Menopause is confirmed after 12 months without a period, and perimenopause is a clinical assessment. Your data shows more variable cycle lengths and more vasomotor symptoms in recent weeks, which are worth discussing with a clinician.",
      evidence: [{ label: "Cycle variability", kind: "ai-inference" }, { label: "Symptom log", kind: "patient-reported" }, { label: "FSH results (two dates)", kind: "clinical" }], limits: ["A single hormone result can't confirm a stage"], ask: ["What are my options for managing hot flushes and night sweats?"] },
  ];
}

const KIND_COLOR: Record<Provenance, string> = { measured: "#7fd1b0", clinical: "#e8d5b0", "patient-reported": "#e3b7bd", "device-estimate": "#c9b8f5", "ai-inference": "#8b90a8" };

function EvidenceGraph({ a }: { a: Answer }) {
  const reduce = useReduced();
  const n = a.evidence.length;
  return (
    <svg viewBox="0 0 420 240" className="w-full h-auto" role="img" aria-label={`Evidence graph: ${a.evidence.map((e) => e.label).join(", ")}`}>
      {a.evidence.map((e, k) => { const y = n === 1 ? 120 : 30 + (k * 180) / (n - 1); return (
        <g key={e.label}>
          <motion.path d={`M150,${y} C230,${y} 240,120 300,120`} stroke={KIND_COLOR[e.kind]} strokeOpacity=".6" fill="none" strokeWidth="1.5" initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6, delay: k * 0.1 }} />
          <rect x="4" y={y - 16} width="146" height="32" rx="10" fill="#0e1530" stroke={KIND_COLOR[e.kind]} />
          <text x="77" y={y - 1} textAnchor="middle" fill="#fff" fontSize="9.5">{e.label.length > 28 ? e.label.slice(0, 27) + "…" : e.label}</text>
          <text x="77" y={y + 10} textAnchor="middle" fill={KIND_COLOR[e.kind]} fontSize="8">{PROVENANCE_LABEL[e.kind]}</text>
        </g>); })}
      <circle cx="350" cy="120" r="48" fill="url(#mg)" stroke="#e8d5b0" />
      <defs><radialGradient id="mg"><stop offset="0" stopColor="#3b2f6b" /><stop offset="1" stopColor="#1a1638" /></radialGradient></defs>
      <text x="350" y="117" textAnchor="middle" fill="#fff" fontSize="13" fontWeight="700">Muse</text>
      <text x="350" y="133" textAnchor="middle" fill="#e8d5b0" fontSize="9">answer</text>
    </svg>
  );
}

const PIPELINE = ["Question received", "Safety screen (urgent symptoms routed to care advice first)", "Consent check: which sources may be used", "Retrieve her records (timeline, baselines, labs)", "Run deterministic analytics (baselines, patterns, forecast)", "Assemble evidence with provenance", "Language model drafts the explanation from that evidence only", "Guardrails: no diagnosis, no dosing, no invented numbers", "Answer with evidence, limitations and questions for her clinician", "Audit log entry"];

export default function MuseAI() {
  const answers = useMemo(buildAnswers, []);
  const [i, setI] = useState(0);
  const a = answers[i];
  const reduce = useReduced();
  return (
    <div>
      <PageHeader eyebrow="FEMORA Muse AI" title="Answers she can trace back to her data"
        lead="Muse explains, it doesn't diagnose. Every answer here is assembled from the synthetic record by deterministic rules, with the evidence graph showing exactly what was used and how each piece of data came to exist.">
        <DemoBadge text="Simulated: no language model is called from this page" />
      </PageHeader>

      <div className="grid xl:grid-cols-[300px_1fr] gap-5">
        <Card title="Ask Muse">
          <div className="flex flex-col gap-2">
            {answers.map((x, k) => <button key={x.q} onClick={() => setI(k)} aria-pressed={k === i} className={`text-left rounded-xl px-3 py-2.5 text-sm border ${k === i ? "border-lav/50 bg-lav/10 text-white" : "hairline text-mist hover:bg-white/5"}`}><Send size={12} className="inline mr-2 opacity-60" />{x.q}</button>)}
          </div>
        </Card>
        <div className="space-y-5">
          <AnimatePresence mode="wait">
            <motion.div key={i} initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? undefined : { opacity: 0 }}>
              <Card>
                <div className="flex justify-end mb-3"><div className="rounded-2xl rounded-br-sm bg-gradient-to-r from-lav to-rose text-[#191230] px-4 py-2 text-sm font-semibold max-w-md">{a.q}</div></div>
                <div className="flex gap-3"><div className="h-9 w-9 shrink-0 rounded-full bg-lav/15 grid place-items-center"><BrainCircuit size={18} className="text-lav" /></div>
                  <div className="glass p-4 text-[#e4e7f5] leading-relaxed text-sm">{a.text}</div></div>
              </Card>
            </motion.div>
          </AnimatePresence>
          <div className="grid lg:grid-cols-[1.2fr_1fr] gap-5">
            <Card title="Evidence graph"><EvidenceGraph a={a} /></Card>
            <div className="space-y-5">
              <Card title="Limitations"><Bullets items={a.limits} /></Card>
              <Card title="Questions for her clinician"><Bullets items={a.ask} /></Card>
            </div>
          </div>
        </div>
      </div>

      <h2 className="font-display text-2xl text-white mt-10 mb-4">AI orchestration pipeline (production design)</h2>
      <Card>
        <ol className="grid md:grid-cols-2 xl:grid-cols-5 gap-2">
          {PIPELINE.map((p, k) => <li key={p} className="rounded-xl border hairline p-3 text-xs text-mist"><div className="font-display text-lg text-champ">{String(k + 1).padStart(2, "0")}</div>{p}</li>)}
        </ol>
      </Card>
      <div className="mt-5"><Notice>In production the language model runs behind FEMORA's server with keys held in a secrets manager; the browser never holds a model key. Numbers in answers come from the analytics layer, not from the model. This page makes no model calls.</Notice></div>
    </div>
  );
}
