import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, Printer } from "lucide-react";
import { useReduced } from "../hooks/useReducedMotion";
import { INTEGRATIONS } from "../data/integrations";
import { LAYERS } from "../data/architecture";
import { CONTROLS } from "./Security";
import { POINTS } from "./ExecutiveSummary";
import { RISKS, PHASES } from "../data/plan";
import { VERIFIED_FEES } from "../services/costService";

const B = ({ items }: { items: ReactNode[] }) => <ul className="space-y-3 text-lg md:text-xl text-[#dfe3f3]">{items.map((x, i) => <li key={i} className="flex gap-3"><span className="mt-3 h-1.5 w-1.5 rounded-full bg-champ shrink-0" />{x}</li>)}</ul>;

export const SLIDES: { title: string; body: ReactNode }[] = [
  { title: "FEMORA Universal Health Connectivity", body: <p className="text-2xl text-mist max-w-3xl">Connecting the health data women already have (phones, wearables, hospitals, labs) into one consented, explainable record.</p> },
  { title: "The problem", body: <B items={["Data is spread across apps, devices, portals and paper", "No single view compares a woman with her own baseline", "Perimenopause changes are easy to miss and hard to explain"]} /> },
  { title: "The approach: connect, don't rebuild", body: <B items={["No proprietary hardware", "Use Apple Health and Health Connect as the main on-ramps", "Add direct vendor and clinical integrations where they add value"]} /> },
  { title: "Integration landscape", body: <B items={[`${INTEGRATIONS.filter((i) => i.availability === "green").length} sources publicly available now (green)`, `${INTEGRATIONS.filter((i) => i.availability === "amber").length} needing approval or contracts (amber)`, `${INTEGRATIONS.filter((i) => i.availability === "grey").length} with no public integration found (grey)`]} /> },
  { title: "Architecture", body: <B items={LAYERS.map((l) => <><strong className="text-white">{l.name}</strong>: {l.summary}</>)} /> },
  { title: "Normalization and provenance", body: <B items={["One canonical schema for every source", "LOINC/UCUM where verified; unmapped flagged, not guessed", "Every value records where it came from and under which consent"]} /> },
  { title: "Intelligence", body: <B items={["Personal baselines, not population thresholds", "Cycle forecasts that decline when cycles are too irregular", "Associations, never causes"]} /> },
  { title: "FEMORA Muse", body: <B items={["Explains her data with a visible evidence graph", "Numbers come from analytics, not the language model", "Suggests questions for her clinician; no diagnosis"]} /> },
  { title: "Security and privacy", body: <B items={CONTROLS.slice(0, 6).map((c) => c.t)} /> },
  { title: "Deployment", body: <B items={["This demo: static GitHub Pages, synthetic data only", "MVP: FastAPI + managed Postgres in a Canadian region", "Scale: AWS, Azure or Google Cloud managed services"]} /> },
  { title: "Costs", body: <B items={[...VERIFIED_FEES.map((f) => `${f.item}: ${f.fee} (verified)`), "Cloud, AI usage and team costs: editable assumptions", "Partners, legal, security assessment: quotes required"]} /> },
  { title: "Roadmap (estimate)", body: <B items={PHASES.map((p) => `Weeks ${p.weeks[0]}–${p.weeks[1]}: ${p.name}`)} /> },
  { title: "Top risks", body: <B items={RISKS.filter((r) => r.impact === "High").map((r) => `${r.risk}: ${r.mitigation}`)} /> },
  { title: "Recommendation", body: <><B items={[POINTS[9], "Start with the Lean MVP", "Decide now: hosting region, privacy advisor, vendor programme applications"]} /><p className="mt-8 text-sm text-off">Synthetic demonstration. Not connected to live systems.</p></> },
];

export default function Leadership() {
  const [i, setI] = useState(0);
  const [full, setFull] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReduced();
  const next = useCallback(() => setI((x) => Math.min(SLIDES.length - 1, x + 1)), []);
  const prev = useCallback(() => setI((x) => Math.max(0, x - 1)), []);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null; if (t && /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") { e.preventDefault(); next(); }
      else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); prev(); }
      else if (e.key === "Home") setI(0); else if (e.key === "End") setI(SLIDES.length - 1);
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [next, prev]);
  useEffect(() => { const f = () => setFull(!!document.fullscreenElement); document.addEventListener("fullscreenchange", f); return () => document.removeEventListener("fullscreenchange", f); }, []);
  const toggleFull = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await ref.current?.requestFullscreen(); } catch { /* fullscreen not permitted */ } };

  const s = SLIDES[i];
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-4 no-print">
        <h1 className="font-display text-2xl text-white mr-auto">Leadership presentation</h1>
        <button className="btn" onClick={toggleFull}>{full ? <Minimize2 size={14} /> : <Maximize2 size={14} />}{full ? "Exit full screen" : "Full screen"}</button>
        <button className="btn" onClick={() => window.print()}><Printer size={14} />Print all slides</button>
      </div>
      <div ref={ref} className={`relative glass-strong overflow-hidden no-print ${full ? "!rounded-none h-screen grid place-items-center p-10" : "aspect-video p-8 md:p-14"}`} role="region" aria-roledescription="carousel" aria-label="Presentation">
        <AnimatePresence mode="wait">
          <motion.section key={i} aria-roledescription="slide" aria-label={`Slide ${i + 1} of ${SLIDES.length}: ${s.title}`} initial={reduce ? false : { opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={reduce ? undefined : { opacity: 0, x: -30 }} transition={{ duration: 0.3 }} className="w-full max-w-5xl">
            <div className="eyebrow">FEMORA · {String(i + 1).padStart(2, "0")} / {SLIDES.length}</div>
            <h2 className="font-display text-3xl md:text-5xl text-gradient mt-3 mb-8">{s.title}</h2>
            {s.body}
          </motion.section>
        </AnimatePresence>
        <div className="absolute bottom-4 right-4 flex items-center gap-2">
          <button className="btn !p-2" onClick={prev} disabled={i === 0} aria-label="Previous slide"><ChevronLeft size={18} /></button>
          <span className="text-xs text-mist w-14 text-center" aria-live="polite">{i + 1} / {SLIDES.length}</span>
          <button className="btn !p-2" onClick={next} disabled={i === SLIDES.length - 1} aria-label="Next slide"><ChevronRight size={18} /></button>
        </div>
        <div className="absolute bottom-0 left-0 h-1 bg-gradient-to-r from-lav to-rose transition-all" style={{ width: `${((i + 1) / SLIDES.length) * 100}%` }} />
      </div>
      <p className="text-xs text-off mt-3 no-print">Keyboard: ← → to move, Home/End to jump.</p>
      <div className="hidden print:block">{SLIDES.map((x, k) => <section key={x.title} className="print-slide"><div className="eyebrow">FEMORA · {k + 1} / {SLIDES.length}</div><h2 className="font-display text-4xl mb-6">{x.title}</h2>{x.body}</section>)}</div>
    </div>
  );
}
