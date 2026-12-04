import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Maximize2, Printer, StickyNote, X } from "lucide-react";
import { STATUS, type Status } from "../data/status";
import { Credit } from "../../components/Credit";

export type View = "executive" | "technical";
export const ViewContext = createContext<View>("executive");
export const useView = () => useContext(ViewContext);
/** Renders children only in the technical view. */
export const Tech = ({ children }: { children: ReactNode }) => (useView() === "technical" ? <>{children}</> : null);

export function StatusBadge({ status, className = "" }: { status: Status; className?: string }) {
  const s = STATUS[status];
  return <span className={`arch-badge inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`} style={{ background: s.color + "33", color: "#f4efe6", border: `1px solid ${s.color}` }} title={s.description}>
    <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.label}</span>;
}

export function Legend({ compact = false }: { compact?: boolean }) {
  return <ul className={`flex flex-wrap gap-x-3 gap-y-1 ${compact ? "text-[11px]" : "text-xs"}`} aria-label="Status legend">
    {(Object.keys(STATUS) as Status[]).map((k) => <li key={k} className="flex items-center gap-1.5" title={STATUS[k].description}><span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS[k].color }} />{STATUS[k].label}</li>)}
  </ul>;
}

export interface SectionDef { id: string; title: string; kicker: string; notes: string; render: () => ReactNode }

export function Section({ def, n }: { def: SectionDef; n: number }) {
  return <section id={def.id} aria-labelledby={`${def.id}-h`} className="arch-section scroll-mt-36 py-14">
    <p className="arch-gold text-xs font-semibold uppercase tracking-[0.25em]">{String(n).padStart(2, "0")} · {def.kicker}</p>
    <h2 id={`${def.id}-h`} className="mt-2 font-display text-4xl md:text-5xl">{def.title}</h2>
    <div className="mt-8">{def.render()}</div>
  </section>;
}

/** Full-screen presentation: one section per slide, arrow keys to move, N for speaker notes, Esc to exit. */
export function Presentation({ sections, start, onClose }: { sections: SectionDef[]; start: number; onClose: () => void }) {
  const [i, setI] = useState(start);
  const [notes, setNotes] = useState(false);
  const go = useCallback((d: number) => setI((x) => Math.min(sections.length - 1, Math.max(0, x + d))), [sections.length]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.("input,select,textarea")) return;
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") { e.preventDefault(); go(1); }
      else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); go(-1); }
      else if (e.key.toLowerCase() === "n") setNotes((v) => !v);
      else if (e.key === "Escape") onClose();
    };
    addEventListener("keydown", on);
    document.documentElement.requestFullscreen?.().catch(() => {});
    return () => { removeEventListener("keydown", on); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); };
  }, [go, onClose]);
  const s = sections[i];
  return <div className="arch arch-present" role="dialog" aria-modal="true" aria-label={`Presentation: slide ${i + 1} of ${sections.length}, ${s.title}`}>
    <div className="mx-auto flex min-h-full max-w-6xl flex-col px-6 py-8">
      <div className="flex items-center gap-3 text-sm">
        <span className="arch-gold font-semibold">{i + 1} / {sections.length}</span><span className="arch-mute truncate">{s.kicker}</span>
        <div className="ml-auto flex gap-2">
          <button className="arch-chip inline-flex items-center gap-1" aria-pressed={notes} onClick={() => setNotes(!notes)}><StickyNote size={14} /> Notes (N)</button>
          <button className="arch-chip inline-flex items-center gap-1" onClick={onClose}><X size={14} /> Exit (Esc)</button>
        </div>
      </div>
      <div className="flex-1 py-6"><h2 className="font-display text-5xl">{s.title}</h2><div className="mt-8">{s.render()}</div></div>
      {notes && <aside className="arch-card mb-4 p-5 text-[15px]" aria-label="Speaker notes"><p className="arch-gold text-xs font-semibold uppercase tracking-widest">Speaker notes</p><p className="mt-2 leading-relaxed">{s.notes}</p></aside>}
      <div className="flex items-center justify-between">
        <button className="arch-chip inline-flex items-center gap-1 disabled:opacity-40" disabled={i === 0} onClick={() => go(-1)}><ChevronLeft size={16} /> Previous</button>
        <div className="flex items-center gap-1" aria-hidden>{sections.map((x, k) => <span key={x.id} className="h-1.5 rounded-full transition-all" style={{ width: k === i ? 24 : 6, background: k === i ? "#e7cf9f" : "rgba(255,255,255,0.2)" }} />)}</div>
        <button className="arch-chip inline-flex items-center gap-1 disabled:opacity-40" disabled={i === sections.length - 1} onClick={() => go(1)}>Next <ChevronRight size={16} /></button>
      </div>
    </div>
  </div>;
}

/** Page shell: sticky section nav, view switch, present and print, persistent legend, credit footer. */
export function ShowcaseShell({ title, subtitle, sections, children, links }: { title: string; subtitle: string; sections: SectionDef[]; children?: ReactNode; links?: ReactNode }) {
  const [view, setView] = useState<View>("executive");
  const [present, setPresent] = useState<number | null>(null);
  return <ViewContext.Provider value={view}>
    <div className="arch min-h-screen">
      <header className="arch-noprint relative z-40 md:sticky md:top-0 border-b border-[rgba(231,207,159,0.16)] bg-[#0f0d0b]/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-5 py-3">
          <a href="#top" className="font-display text-xl">FEMORA <span className="arch-gold">Architecture</span></a>
          {links}
          <div className="ml-auto flex flex-wrap items-center gap-2" role="group" aria-label="View">
            <button className="arch-chip" aria-pressed={view === "executive"} onClick={() => setView("executive")}>Executive</button>
            <button className="arch-chip" aria-pressed={view === "technical"} onClick={() => setView("technical")}>Technical</button>
            <button className="arch-chip inline-flex items-center gap-1" onClick={() => setPresent(0)}><Maximize2 size={14} /> Present</button>
            <button className="arch-chip inline-flex items-center gap-1" onClick={() => print()}><Printer size={14} /> Print / PDF</button>
          </div>
        </div>
        <nav aria-label="Sections" className="mx-auto max-w-7xl overflow-x-auto px-5 pb-2"><ol className="flex gap-4 whitespace-nowrap text-[13px]">
          {sections.map((s, i) => <li key={s.id}><a className="arch-mute hover:text-[#e7cf9f]" href={`#${s.id}`}>{i + 1}. {s.title.split(":")[0]}</a></li>)}</ol></nav>
        <div className="mx-auto hidden max-w-7xl px-5 pb-2 md:block"><Legend compact /></div>
      </header>
      <main id="top" className="mx-auto max-w-7xl px-5">
        <div className="pt-14"><h1 className="font-display text-5xl leading-tight md:text-7xl">{title}</h1><p className="arch-mute mt-4 max-w-3xl text-lg md:text-xl">{subtitle}</p>{children}</div>
        {sections.map((s, i) => <Section key={s.id} def={s} n={i + 1} />)}
      </main>
      <footer className="border-t border-[rgba(231,207,159,0.16)] px-5 pb-10 pt-10 text-center text-sm">
        <p className="arch-mute mx-auto max-w-3xl">This page is a public architecture showcase. It contains no real health records: every person, report and value shown is synthetic. GitHub Pages hosts this demonstration only; it is not intended for commercial SaaS, and FEMORA's secure backend is not deployed here.</p>
        <Credit className="mt-4 !text-[#b9ae9c]" />
      </footer>
      <details className="arch-noprint fixed bottom-3 right-3 z-40 max-w-[92vw] rounded-2xl border border-[rgba(231,207,159,0.25)] bg-[#0f0d0b]/95 px-3 py-2 text-sm shadow-xl md:hidden"><summary className="cursor-pointer">Status key</summary><div className="mt-2"><Legend compact /></div></details>
      {present !== null && <Presentation sections={sections} start={present} onClose={() => setPresent(null)} />}
    </div>
  </ViewContext.Provider>;
}

export const Pill = ({ children }: { children: ReactNode }) => <span className="arch-chip inline-block">{children}</span>;
export function Bullets({ items, className = "" }: { items: ReactNode[]; className?: string }) {
  return <ul className={`space-y-2 text-[15px] ${className}`}>{items.map((x, i) => <li key={i} className="flex gap-2"><span aria-hidden className="arch-gold">◆</span><span>{x}</span></li>)}</ul>;
}
