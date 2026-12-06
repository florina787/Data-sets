import { useEffect, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Menu, Pause, Play, X } from "lucide-react";
import { SECTIONS, type Section } from "../../data/sections";
import { go } from "../../hooks/useHashRoute";

const GROUPS: Section["group"][] = ["Story", "Architecture", "Intelligence", "Trust", "Business"];

function NavList({ route, onPick }: { route: string; onPick?: () => void }) {
  return (
    <nav aria-label="Sections" className="space-y-5">
      {GROUPS.map((g) => (
        <div key={g}>
          <div className="px-3 mb-1.5 text-[10px] uppercase tracking-[0.2em] text-off font-semibold">{g}</div>
          <ul className="space-y-0.5">
            {SECTIONS.filter((s) => s.group === g).map((s) => {
              const active = s.id === route; const Icon = s.icon;
              return (
                <li key={s.id}>
                  <a href={`#/${s.id}`} onClick={onPick} aria-current={active ? "page" : undefined}
                    className={`group flex items-center gap-2.5 rounded-xl px-3 py-2 text-[0.84rem] transition-all ${active ? "bg-gradient-to-r from-lav/20 to-rose/10 text-white border border-lav/25" : "text-mist hover:text-white hover:bg-white/[0.04] border border-transparent"}`}>
                    <Icon size={15} className={active ? "text-lav" : "text-off group-hover:text-lav"} />{s.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <a href="#/overview" className="flex items-center gap-3 px-2">
      <svg width="34" height="34" viewBox="0 0 64 64" aria-hidden><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#c9b8f5" /><stop offset="1" stopColor="#e3b7bd" /></linearGradient></defs><circle cx="32" cy="32" r="18" fill="none" stroke="url(#lg)" strokeWidth="3" /><circle cx="32" cy="32" r="6" fill="#e8d5b0" />{[[32, 8], [56, 32], [32, 56], [8, 32]].map(([x, y]) => <circle key={x + "-" + y} cx={x} cy={y} r="3" fill="#c9b8f5" />)}</svg>
      <div><div className="font-display text-lg tracking-wide text-white leading-none">FEMORA</div><div className="text-[10px] tracking-[0.18em] uppercase text-champ/80 mt-1">Connectivity Hub</div></div>
    </a>
  );
}

export function Shell({ route, reduce, setReduce, children }: { route: string; reduce: boolean; setReduce: (v: boolean) => void; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const idx = SECTIONS.findIndex((s) => s.id === route);
  const prev = SECTIONS[idx - 1], next = SECTIONS[idx + 1];
  useEffect(() => { document.title = `${SECTIONS[idx]?.label ?? "Overview"} · FEMORA Universal Health Connectivity Hub`; }, [idx]);
  const motionBtn = (
    <button className="btn !py-1.5 !px-3 !text-xs" onClick={() => setReduce(!reduce)} aria-pressed={reduce} title="Reduce motion">
      {reduce ? <Play size={13} /> : <Pause size={13} />}{reduce ? "Motion off" : "Motion on"}
    </button>
  );
  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] btn">Skip to content</a>
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-[268px] flex-col gap-6 border-r hairline bg-[#080c1a]/80 backdrop-blur-xl p-4 overflow-y-auto scroll-thin no-print">
        <Brand />
        <NavList route={route} />
        <div className="mt-auto space-y-2 text-[11px] text-off px-2">
          {motionBtn}
          <p>Architecture and product demonstration. Synthetic data only. Not connected to any health system.</p>
        </div>
      </aside>
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-[#080c1a]/85 backdrop-blur-xl border-b hairline no-print">
        <Brand />
        <div className="flex items-center gap-2">{motionBtn}<button className="btn !p-2" aria-label="Open navigation" aria-expanded={open} onClick={() => setOpen(true)}><Menu size={18} /></button></div>
      </header>
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 bg-[#070b18]/95 backdrop-blur-xl p-5 overflow-y-auto">
          <div className="flex justify-between items-center mb-6"><Brand /><button className="btn !p-2" aria-label="Close navigation" onClick={() => setOpen(false)}><X size={18} /></button></div>
          <NavList route={route} onPick={() => setOpen(false)} />
        </div>
      )}
      <div className="lg:pl-[268px]">
        <div className="no-print border-b hairline bg-rose/[0.06] px-5 py-2 text-center text-[11px] md:text-xs text-rose/90">
          Demonstration using synthetic data. Not connected to live hospital systems, wearables or health accounts. Not for real patient health information.
        </div>
        <main id="main" className="mx-auto max-w-[1280px] px-4 md:px-8 py-8 md:py-12">{children}</main>
        <footer className="no-print mx-auto max-w-[1280px] px-4 md:px-8 pb-10">
          <div className="flex flex-wrap items-center justify-between gap-3 border-t hairline pt-6">
            {prev ? <button className="btn" onClick={() => go(prev.id)}><ChevronLeft size={15} />{prev.label}</button> : <span />}
            {next ? <button className="btn btn-primary" onClick={() => go(next.id)}>{next.label}<ChevronRight size={15} /></button> : <span />}
          </div>
          <p className="mt-6 text-center text-xs text-off">FEMORA Universal Health Connectivity Hub · Created by Florina Regius · florinaregius@yahoo.com</p>
        </footer>
      </div>
    </div>
  );
}
