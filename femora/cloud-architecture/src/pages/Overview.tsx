import { motion } from "framer-motion";
import { ArrowRight, Cpu, Database, ShieldCheck, Smartphone, Sparkles, Wallet } from "lucide-react";
import { Card, CountUp, Notice, PageHeader } from "../components/shared/ui";
import { STAGES } from "../data/components";
import { go } from "../hooks/useHashRoute";
import { useReduced } from "../hooks/useReducedMotion";
import { SCALING } from "../data/config";

function HeroFlow() {
  const reduce = useReduced();
  const nodes = [{ x: 90, label: "Devices & user", sub: "Apple Watch · phone · entries", c: "#67e8f9", I: Smartphone }, { x: 330, label: "Secure cloud", sub: "Consent · API · PostgreSQL", c: "#2dd4bf", I: Database }, { x: 570, label: "Intelligence", sub: "Statistics · context · gateway", c: "#8b5cf6", I: Cpu }, { x: 810, label: "Muse", sub: "Explains, cites, asks", c: "#f0abfc", I: Sparkles }];
  return (
    <svg viewBox="0 0 900 220" className="w-full h-auto" role="img" aria-label="Data flows from devices and the user, through the secure cloud and intelligence layer, to Muse">
      {nodes.slice(0, -1).map((n, k) => { const id = `hf${k}`; return <g key={id}><path id={id} d={`M${n.x + 60},110 C${n.x + 120},${k % 2 ? 60 : 160} ${nodes[k + 1].x - 120},${k % 2 ? 160 : 60} ${nodes[k + 1].x - 60},110`} stroke={n.c} strokeOpacity=".4" fill="none" strokeWidth="1.5" />
        {!reduce && [0, 1, 2].map((j) => <circle key={j} r="3.5" fill={n.c}><animateMotion dur="2.6s" begin={`${j * 0.85}s`} repeatCount="indefinite"><mpath href={`#${id}`} /></animateMotion></circle>)}</g>; })}
      {nodes.map((n) => <g key={n.label}><circle cx={n.x} cy={110} r="58" fill="#0d1532" stroke={n.c} strokeOpacity=".7" />{!reduce && <circle cx={n.x} cy={110} r="58" fill="none" stroke={n.c}><animate attributeName="r" values="58;72" dur="2.4s" repeatCount="indefinite" /><animate attributeName="stroke-opacity" values=".5;0" dur="2.4s" repeatCount="indefinite" /></circle>}
        <text x={n.x} y={106} textAnchor="middle" fill="#fff" fontSize="14" fontWeight="700">{n.label}</text><text x={n.x} y={124} textAnchor="middle" fill={n.c} fontSize="9.5">{n.sub}</text></g>)}
    </svg>
  );
}

export default function Overview() {
  const reduce = useReduced();
  return (
    <div>
      <PageHeader eyebrow="FEMORA cloud architecture" title="Start at $0. Grow to 100,000+ users without a redesign."
        lead="How FEMORA moves from a local prototype to an enterprise women's health intelligence platform. Every component has a measured trigger for introducing it and a clear path to its production replacement.">
        <span className="chip !text-good">Synthetic data only</span><span className="chip !text-cyan">Verified free tiers checked 6 Dec 2026</span><span className="chip !text-warn">Costs are estimates unless marked verified</span>
      </PageHeader>
      <Card className="mb-6"><HeroFlow /></Card>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[{ k: "Starting infrastructure cost", v: <>$<CountUp to={0} /></> }, { k: "Scaling stages", v: <CountUp to={5} /> }, { k: "Women in NHANES source files", v: <CountUp to={SCALING.research.womenInSourceFiles} /> }, { k: "Routes in the AI router", v: <CountUp to={5} /> }].map((s) => (
          <Card key={s.k}><div className="text-[11px] uppercase tracking-wider text-cyan/80">{s.k}</div><div className="font-display text-4xl text-white mt-1">{s.v}</div></Card>))}
      </div>
      <h2 className="font-display text-2xl text-white mb-4">Five stages</h2>
      <div className="grid md:grid-cols-5 gap-3 mb-8">
        {STAGES.map((s, k) => (
          <motion.button key={s.id} onClick={() => go("stages")} className="glass p-4 text-left hover:border-cyan/40" initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: k * 0.07 }}>
            <div className="text-[10px] uppercase tracking-widest text-off">Stage {k + 1}</div><div className="text-white font-semibold mt-1">{s.name}</div><div className="text-cyan text-sm">{s.users} users</div><div className="text-[11px] text-mist mt-2">{s.storage} · {s.target}</div>
          </motion.button>))}
      </div>
      <div className="grid lg:grid-cols-3 gap-5 mb-8">
        <Card title="Starting strategy" icon={<Wallet size={16} className="text-teal" />}><ul className="space-y-1.5 text-sm text-[#d7dbee] list-disc pl-4"><li>Keep the frontend on GitHub Pages</li><li>Develop FastAPI and PostgreSQL locally in Docker</li><li>Evaluate Qwen3-4B-Instruct-2507 locally</li><li>Hugging Face for public model artefacts only</li><li>Synthetic data in every public demo</li><li>Delay managed cloud until measurements require it</li></ul></Card>
        <Card title="Design rules" icon={<ShieldCheck size={16} className="text-lav" />}><ul className="space-y-1.5 text-sm text-[#d7dbee] list-disc pl-4"><li>Calculations are deterministic code, never an LLM</li><li>The model never queries the database</li><li>Research and personal data are never merged</li><li>Model-independent AI gateway</li><li>No paid resource without explicit approval</li></ul></Card>
        <Card title="Where to go next" icon={<ArrowRight size={16} className="text-cyan" />}><div className="flex flex-col gap-2">{[["system", "See the full architecture"], ["stages", "Simulate growth from 1 to 1,000,000"], ["cost", "Estimate monthly cost"], ["compare", "GCP vs AWS recommendation"]].map(([id, l]) => <button key={id} className="btn justify-between" onClick={() => go(id)}>{l}<ArrowRight size={14} /></button>)}</div></Card>
      </div>
      <Notice>Nothing on this site is deployed infrastructure. Diagrams, calculators and pipelines run in your browser on synthetic data. Free-tier figures were read on official provider pages on 6 December 2026 and are kept in <span className="font-mono">femora/config/cloud-pricing.json</span> so they can be updated without changing the interface.</Notice>
    </div>
  );
}
