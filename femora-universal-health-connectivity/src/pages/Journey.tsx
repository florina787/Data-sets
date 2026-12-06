import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Pause, Play, SkipForward } from "lucide-react";
import { Bullets, DemoBadge, KV, PageHeader, SidePanel, Tabs } from "../components/shared/ui";
import { JOURNEY, LAYERS } from "../data/architecture";
import { useReduced } from "../hooks/useReducedMotion";

const LAYER_COLOR: Record<string, string> = { external: "#e3b7bd", hub: "#c9b8f5", normalization: "#9fb8f5", longitudinal: "#9fd8c4", intelligence: "#e8d5b0", muse: "#f2b9d6" };

export default function Journey() {
  const reduce = useReduced();
  const [mode, setMode] = useState<"animated" | "static">(reduce ? "static" : "animated");
  const [active, setActive] = useState(0);
  const [running, setRunning] = useState(!reduce);
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => {
    if (mode !== "animated" || !running) return;
    const t = setInterval(() => setActive((a) => (a + 1) % JOURNEY.length), 1600);
    return () => clearInterval(t);
  }, [mode, running]);
  const st = open !== null ? JOURNEY[open] : undefined;
  return (
    <div>
      <PageHeader eyebrow="End-to-end journey" title="From her wrist to an insight she can trust"
        lead="Sixteen stages, from an Apple Watch to the FEMORA dashboard. Select any stage to see what happens, why, the technology, inputs, outputs, security and cost basis.">
        <DemoBadge text="Architecture illustration" />
      </PageHeader>
      <div className="flex flex-wrap items-center gap-3 mb-6 no-print">
        <Tabs label="Journey view mode" value={mode} onChange={setMode} items={[{ id: "animated", label: "Animated data flow" }, { id: "static", label: "Static architecture" }]} />
        {mode === "animated" && <>
          <button className="btn !py-1.5 !text-xs" onClick={() => setRunning(!running)} aria-pressed={!running}>{running ? <Pause size={13} /> : <Play size={13} />}{running ? "Pause" : "Play"}</button>
          <button className="btn !py-1.5 !text-xs" onClick={() => setActive((a) => (a + 1) % JOURNEY.length)}><SkipForward size={13} />Next stage</button>
          <span className="text-xs text-mist" aria-live="polite">Stage {active + 1} of {JOURNEY.length}: {JOURNEY[active].title}</span>
        </>}
      </div>
      <div className="flex flex-wrap gap-3 mb-5 text-[11px]">{LAYERS.map((l) => <span key={l.id} className="chip" style={{ color: LAYER_COLOR[l.id], borderColor: LAYER_COLOR[l.id] + "55" }}>{l.name}</span>)}</div>
      <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 relative">
        {JOURNEY.map((s, k) => {
          const on = mode === "animated" && k === active; const done = mode === "animated" && k < active;
          return (
            <li key={s.id}>
              <motion.button onClick={() => setOpen(k)} className={`glass w-full h-full p-4 text-left relative overflow-hidden transition-all ${on ? "!border-champ/70 shadow-[0_0_40px_-10px_rgba(232,213,176,.6)]" : ""}`}
                animate={on && !reduce ? { y: -4 } : { y: 0 }} aria-label={`Stage ${s.n}: ${s.title}. Open details`}>
                <div className="absolute left-0 top-0 h-full w-1" style={{ background: LAYER_COLOR[s.layer] }} />
                <div className="flex items-center justify-between"><span className="font-display text-2xl" style={{ color: LAYER_COLOR[s.layer] }}>{String(s.n).padStart(2, "0")}</span>
                  {(on || done) && <span className={`chip ${on ? "!text-champ" : "!text-good"}`}>{on ? "Processing" : "Done"}</span>}</div>
                <div className="mt-2 text-white font-semibold text-sm">{s.title}</div>
                <div className="mt-1 text-xs text-mist line-clamp-3">{s.what}</div>
                {on && !reduce && <motion.div className="absolute bottom-0 left-0 h-0.5 bg-gradient-to-r from-lav to-champ" initial={{ width: 0 }} animate={{ width: "100%" }} transition={{ duration: 1.5, ease: "linear" }} />}
              </motion.button>
            </li>
          );
        })}
      </ol>
      <SidePanel open={!!st} onClose={() => setOpen(null)} title={st ? `${st.n}. ${st.title}` : ""}>
        {st && (<div>
          <span className="chip mb-3" style={{ color: LAYER_COLOR[st.layer] }}>{LAYERS.find((l) => l.id === st.layer)?.name}</span>
          <KV k="What happens">{st.what}</KV><KV k="Why it exists">{st.why}</KV>
          <KV k="Technology"><div className="flex flex-wrap gap-1.5">{st.tech.map((t) => <span key={t} className="chip">{t}</span>)}</div></KV>
          <KV k="Implementation steps"><Bullets items={st.steps} /></KV>
          <KV k="Inputs"><Bullets items={st.inputs} /></KV><KV k="Outputs"><Bullets items={st.outputs} /></KV>
          <KV k="Security requirements"><Bullets items={st.security} /></KV><KV k="Estimated cost">{st.cost}</KV>
          <div className="flex justify-between mt-5">
            <button className="btn" disabled={open === 0} onClick={() => setOpen((o) => (o ?? 1) - 1)}>Previous stage</button>
            <button className="btn btn-primary" disabled={open === JOURNEY.length - 1} onClick={() => setOpen((o) => (o ?? 0) + 1)}>Next stage</button>
          </div>
        </div>)}
      </SidePanel>
    </div>
  );
}
