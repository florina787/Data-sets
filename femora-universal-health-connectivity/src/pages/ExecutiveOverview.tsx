import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Factory, Layers, Network, Sparkles } from "lucide-react";
import { EcosystemOrbit, ORBIT_COLORS } from "../components/IntegrationCards/EcosystemOrbit";
import { IntegrationDetail } from "../components/IntegrationCards/IntegrationDetail";
import { Card, CountUp, DemoBadge, SidePanel, Bullets } from "../components/shared/ui";
import { integrationById, CATEGORY_LABEL, INTEGRATIONS } from "../data/integrations";
import { LAYERS } from "../data/architecture";
import { go } from "../hooks/useHashRoute";
import { useReduced } from "../hooks/useReducedMotion";

const STATS = [
  { n: 5, s: "", l: "Integration categories mapped", note: "clinical, device platforms, wearables, labs, women's apps" },
  { n: 6, s: "", l: "Architectural layers" },
  { n: 10, s: "", l: "Intelligence modules" },
  { n: 1, s: "", l: "Unified health timeline" },
  { n: INTEGRATIONS.length, s: "", l: "Providers assessed", note: "each with a verified-status label" },
  { n: 100, s: "%", l: "Patient-controlled permissions", note: "every source is opt-in and revocable" },
];

export default function ExecutiveOverview() {
  const [pick, setPick] = useState<string>();
  const reduce = useReduced();
  const sel = pick ? integrationById(pick) : undefined;
  return (
    <div>
      <section className="grid xl:grid-cols-[1.05fr_1fr] gap-8 items-center">
        <div>
          <div className="flex flex-wrap gap-2 mb-5"><span className="chip">Executive overview</span><DemoBadge text="Illustrative demonstration" /></div>
          <motion.h1 initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}
            className="font-display text-4xl md:text-6xl leading-[1.05] text-gradient">Your health data is everywhere. FEMORA makes it intelligent.</motion.h1>
          <p className="mt-6 text-mist text-lg leading-relaxed max-w-2xl">Connecting existing clinical records, diagnostic laboratories, wearable ecosystems and women's health applications into one longitudinal health intelligence platform.</p>
          <p className="mt-4 text-champ/90 font-display text-xl italic">One intelligent health platform. Every connected health record. One longitudinal intelligence layer.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button className="btn btn-primary" onClick={() => go("architecture")}>Explore the 3D architecture <ArrowRight size={15} /></button>
            <button className="btn" onClick={() => go("simulator")}>Run the data simulator</button>
            <button className="btn" onClick={() => go("present")}>Leadership presentation</button>
          </div>
        </div>
        <div className="glass p-3 md:p-5 relative">
          <EcosystemOrbit onPick={setPick} selected={pick} />
          <div className="flex flex-wrap gap-3 justify-center text-[11px] text-mist pb-1">
            {Object.entries(ORBIT_COLORS).map(([k, c]) => <span key={k} className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: c }} />{CATEGORY_LABEL[k]}</span>)}
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-good" />Green · <span className="h-2 w-2 rounded-full bg-warn" />Amber · <span className="h-2 w-2 rounded-full bg-off" />Grey</span>
          </div>
          <p className="text-center text-xs text-off mt-1">Select any source for its verified integration details.</p>
        </div>
      </section>

      <section className="mt-12 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4" aria-label="Key figures">
        {STATS.map((s, k) => (
          <motion.div key={s.l} className="glass p-5" initial={reduce ? false : { opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: k * 0.07 }}>
            <div className="font-display text-4xl text-gradient"><CountUp to={s.n} suffix={s.s} /></div>
            <div className="mt-2 text-sm text-white font-medium">{s.l}</div>
            {s.note && <div className="mt-1 text-[11px] text-off">{s.note}</div>}
          </motion.div>
        ))}
      </section>
      <p className="mt-3 text-[11px] text-off">Figures describe this demonstration's scope, not production metrics.</p>

      <section className="mt-12 grid lg:grid-cols-3 gap-5">
        <Card title="The problem" icon={<Network size={17} className="text-rose" />}>
          <p className="text-sm text-mist leading-relaxed">A woman in Toronto may track cycles in one app, wear an Apple Watch or Oura Ring, see hospital results in MyChart and lab results in a lab portal. Each holds part of her story; none shows the whole picture over time.</p>
        </Card>
        <Card title="The principle" icon={<Layers size={17} className="text-lav" />}>
          <p className="text-sm text-mist leading-relaxed"><strong className="text-white">Don't rebuild every hospital connector.</strong> Start with the device health platforms she already uses (Apple Health, Health Connect), patient-authorized FHIR and established aggregators, behind one adapter interface.</p>
        </Card>
        <Card title="The differentiator" icon={<Sparkles size={17} className="text-champ" />}>
          <p className="text-sm text-mist leading-relaxed">FEMORA owns the <strong className="text-white">intelligence layer</strong>: normalization, personal baselines, cycle and menopause context, and Muse explanations that cite the measurements they use.</p>
        </Card>
      </section>

      <section className="mt-12">
        <Card title="Why integrate with existing wearables instead of manufacturing hardware" icon={<Factory size={17} className="text-champ" />}>
          <div className="grid md:grid-cols-2 gap-6">
            <Bullets items={[
              <><strong className="text-white">Hardware development:</strong> no sensor, firmware or industrial design programme to fund.</>,
              <><strong className="text-white">Manufacturing:</strong> no contract manufacturing, tooling or yield risk.</>,
              <><strong className="text-white">Certification:</strong> no radio, electrical-safety or device certifications for a new product.</>,
              <><strong className="text-white">Inventory:</strong> no stock to finance, store or write off.</>,
              <><strong className="text-white">Time to market:</strong> software reaches users who already own a device.</>,
              <><strong className="text-white">Maintenance:</strong> no warranty, repairs or firmware updates.</>,
            ]} />
            <div className="text-sm text-mist leading-relaxed space-y-3">
              <p>Manufacturers compete on sensors and hardware. Each one shows its own data in its own app. A woman who changes devices, or uses several, loses continuity.</p>
              <p>FEMORA's opportunity is the layer above all of them: <span className="text-white">one longitudinal, women's-health-specific view that survives device changes</span>. The value is in interpretation, context and continuity, which software can deliver across every ecosystem at once.</p>
              <p className="text-off text-xs">Hardware could be revisited later if a measured need appears that no existing device meets.</p>
            </div>
          </div>
        </Card>
      </section>

      <section className="mt-12">
        <div className="eyebrow mb-3">Six layers</div>
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {LAYERS.map((l, k) => (
            <button key={l.id} onClick={() => go("architecture")} className="glass p-5 text-left hover:border-lav/40 transition-colors">
              <div className="flex items-center gap-3"><span className="font-display text-3xl text-champ/80">{k + 1}</span><span className="font-semibold text-white">{l.name}</span></div>
              <p className="mt-2 text-sm text-mist">{l.summary}</p>
            </button>
          ))}
        </div>
      </section>

      <SidePanel open={!!sel} onClose={() => setPick(undefined)} title={sel?.name ?? ""}>{sel && <IntegrationDetail i={sel} />}</SidePanel>
    </div>
  );
}
