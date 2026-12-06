import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Pause, Play, PlayCircle, RotateCcw } from "lucide-react";
import { Card, DemoBadge, Notice, PageHeader } from "../components/shared/ui";
import { enqueue, initialSim, SIM_SOURCES, STAGES, step, type SimState } from "../services/mockIntegrationService";
import { PATIENT } from "../data/syntheticPatient";
import { useReduced } from "../hooks/useReducedMotion";

export default function DataFlow() {
  const reduce = useReduced();
  const [s, setS] = useState<SimState>(initialSim);
  const [paused, setPaused] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const speed = reduce ? 250 : 650;

  useEffect(() => {
    if (!s.running || paused) return;
    const t = setTimeout(() => setS((x) => step(x)), speed);
    return () => clearTimeout(t);
  }, [s, paused, speed]);
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight }); }, [s.log.length]);

  const busy = s.running && !paused;
  const current = SIM_SOURCES.find((x) => x.id === s.current);
  const allDone = SIM_SOURCES.every((x) => s.done[x.id]);

  return (
    <div>
      <PageHeader eyebrow="Live data flow simulator" title="Watch a synchronization, stage by stage"
        lead={<>A fictional patient, <strong className="text-white">{PATIENT.name}</strong> ({PATIENT.city}), connects her sources. Each record passes through authentication, consent, validation, normalization, de-duplication and provenance before it reaches her timeline and Muse.</>}>
        <DemoBadge text="Demonstration: synthetic records, simulated adapters" />
      </PageHeader>

      <div className="flex flex-wrap gap-2 mb-5 no-print" role="toolbar" aria-label="Simulator controls">
        <button className="btn btn-primary" onClick={() => { setPaused(false); setS((x) => enqueue(x, SIM_SOURCES.filter((y) => !x.done[y.id]).map((y) => y.id))); }} disabled={allDone && !s.running}>
          <PlayCircle size={15} />{s.log.length ? "Run all remaining sources" : "Start synchronization (all sources)"}</button>
        <button className="btn" onClick={() => setPaused(true)} disabled={!busy}><Pause size={15} />Pause</button>
        <button className="btn" onClick={() => setPaused(false)} disabled={!paused || !s.running}><Play size={15} />Resume</button>
        <button className="btn" onClick={() => { setPaused(false); setS(initialSim()); }} disabled={!s.log.length}><RotateCcw size={15} />Reset</button>
      </div>

      <div className="grid xl:grid-cols-[300px_1fr] gap-5">
        <Card title="Connected sources">
          <ul className="space-y-2">
            {SIM_SOURCES.map((src) => {
              const p = s.progress[src.id]; const done = s.done[src.id]; const active = s.current === src.id; const queued = s.queue.includes(src.id);
              return (
                <li key={src.id} className={`rounded-xl border p-3 ${active ? "border-champ/60 bg-champ/5" : "hairline"}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div><div className="text-sm font-semibold text-white">{src.name}</div><div className="text-[11px] text-off">{src.records} records · {src.kind}</div></div>
                    {done ? <CheckCircle2 size={18} className="text-good" aria-label="Synchronized" /> :
                      <button className="btn !py-1 !px-2.5 !text-xs" onClick={() => { setPaused(false); setS((x) => enqueue(x, [src.id])); }} disabled={active || queued} aria-label={`Run ${src.name}`}>{active ? "Running" : queued ? "Queued" : "Run"}</button>}
                  </div>
                  <div className="mt-2 h-1.5 rounded-full bg-white/5 overflow-hidden"><motion.div className="h-full bg-gradient-to-r from-lav to-champ" animate={{ width: `${done ? 100 : p !== undefined ? ((p + 1) / STAGES.length) * 100 : 0}%` }} transition={{ duration: reduce ? 0 : 0.4 }} /></div>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 glass p-3 text-center"><div className="text-[11px] uppercase tracking-wider text-champ/80">Timeline records added</div><div className="font-display text-3xl text-white" aria-live="polite">{s.timeline}</div></div>
        </Card>

        <div className="space-y-5">
          <Card title="Pipeline" right={<span className="chip" aria-live="polite">{current ? `Processing: ${current.name}` : allDone ? "All sources synchronized" : paused ? "Paused" : "Idle"}</span>}>
            <ol className="grid sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-6 gap-2">
              {STAGES.map((st, k) => {
                const on = s.current !== null && s.stage === k; const passed = s.current !== null && s.stage > k;
                return (
                  <li key={st} className={`relative rounded-xl border px-3 py-3 text-xs transition-colors ${on ? "border-champ bg-champ/10 text-white" : passed ? "border-good/40 bg-good/5 text-[#cfeee0]" : "hairline text-mist"}`}>
                    <div className="font-display text-base opacity-80">{String(k + 1).padStart(2, "0")}</div>
                    <div className="font-semibold mt-0.5">{st}</div>
                    {on && !reduce && <motion.span className="absolute inset-0 rounded-xl border-2 border-champ" initial={{ opacity: 0.9 }} animate={{ opacity: 0 }} transition={{ duration: 0.65, repeat: Infinity }} />}
                  </li>
                );
              })}
            </ol>
          </Card>
          <Card title="Event log" right={<span className="text-[11px] text-off">Times shown in Toronto time</span>}>
            <div ref={logRef} className="code !whitespace-normal h-[300px] overflow-y-auto scroll-thin" role="log" aria-live="polite" aria-label="Synchronization events">
              {!s.log.length && <p className="text-off">Press "Start synchronization" or run a single source.</p>}
              {s.log.map((e, k) => <div key={k} className="flex gap-3 py-0.5"><span className="text-off shrink-0">{e.at}</span><span className="text-lav shrink-0 w-32 truncate">{e.source}</span><span className={e.level === "warn" ? "text-warn" : e.level === "ok" ? "text-good" : "text-[#d7dcf2]"}>{e.text}</span></div>)}
            </div>
          </Card>
          <Notice>Nothing here connects to a real account. Authentication and consent steps show where real checks run in production: tokens are verified server-side, consent scopes are checked per data type, and every step writes to an audit trail.</Notice>
        </div>
      </div>
    </div>
  );
}
