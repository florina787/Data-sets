import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ExternalLink, FlaskConical, Info, X } from "lucide-react";
import type { Availability, Source } from "../../types/integrations";
import { AVAILABILITY_LABEL } from "../../data/integrations";
import { useReduced } from "../../hooks/useReducedMotion";

export function PageHeader({ eyebrow, title, lead, children }: { eyebrow: string; title: ReactNode; lead?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-8">
      <div className="eyebrow">{eyebrow}</div>
      <h1 className="font-display text-3xl md:text-5xl leading-tight mt-2 text-gradient">{title}</h1>
      {lead && <p className="mt-4 max-w-3xl text-mist text-base md:text-lg leading-relaxed">{lead}</p>}
      {children && <div className="mt-5 flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export function Card({ title, icon, children, className = "", right }: { title?: ReactNode; icon?: ReactNode; children: ReactNode; className?: string; right?: ReactNode }) {
  return (
    <section className={`glass p-5 md:p-6 ${className}`}>
      {(title || right) && <div className="flex items-start justify-between gap-3 mb-4"><h2 className="flex items-center gap-2 font-semibold text-[1.02rem] text-white">{icon}{title}</h2>{right}</div>}
      {children}
    </section>
  );
}

const AV_STYLE: Record<Availability, string> = { green: "bg-good/15 text-good border-good/40", amber: "bg-warn/15 text-warn border-warn/40", grey: "bg-off/15 text-off border-off/40" };
export function AvailabilityPill({ a, short }: { a: Availability; short?: boolean }) {
  return <span className={`chip ${AV_STYLE[a]}`} title={AVAILABILITY_LABEL[a]}><span className="h-1.5 w-1.5 rounded-full bg-current" />{short ? a.toUpperCase() : `${a.toUpperCase()} · ${AVAILABILITY_LABEL[a]}`}</span>;
}

export const DemoBadge = ({ text = "Synthetic demonstration data" }: { text?: string }) => <span className="chip !bg-rose/10 !border-rose/30 !text-rose"><FlaskConical size={12} />{text}</span>;

export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warn" }) {
  return <div className={`flex gap-3 rounded-2xl border p-4 text-sm leading-relaxed ${tone === "warn" ? "border-warn/30 bg-warn/5 text-[#f6e2bd]" : "border-lav/20 bg-lav/5 text-[#dcd6f5]"}`}><Info size={18} className="shrink-0 mt-0.5" /><div>{children}</div></div>;
}

export function Sources({ items, checked }: { items: Source[]; checked?: string }) {
  if (!items.length) return <p className="text-xs text-off">No public source verified{checked ? ` (checked ${checked})` : ""}.</p>;
  return (
    <ul className="space-y-1">{items.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-lav hover:underline">{s.label}<ExternalLink size={11} /></a></li>)}
      {checked && <li className="text-[11px] text-off">Checked {checked}</li>}</ul>
  );
}

/** Slide-over panel: Escape closes it, focus moves into it and returns afterwards. */
export function SidePanel({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReduced();
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => { window.removeEventListener("keydown", k); prev?.focus?.(); };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-40 bg-black/50 no-print" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : "Details"}
            className="fixed right-0 top-0 z-50 h-full w-full max-w-xl overflow-y-auto glass-strong !rounded-none md:!rounded-l-3xl p-6 scroll-thin outline-none"
            initial={reduce ? { opacity: 0 } : { x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={reduce ? { opacity: 0 } : { x: 60, opacity: 0 }} transition={{ type: "tween", duration: 0.25 }}>
            <div className="flex items-start justify-between gap-4 mb-5">
              <h2 className="font-display text-2xl text-white">{title}</h2>
              <button className="btn !p-2" onClick={onClose} aria-label="Close panel"><X size={16} /></button>
            </div>
            {children}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

export function Tabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { id: T; label: string }[]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-1.5 p-1 rounded-full bg-white/[0.04] border hairline w-fit max-w-full overflow-x-auto">
      {items.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          className={`px-3.5 py-1.5 rounded-full text-xs md:text-sm font-semibold transition-colors whitespace-nowrap ${value === t.id ? "bg-gradient-to-r from-lav to-rose text-[#191230]" : "text-mist hover:text-white"}`}>{t.label}</button>
      ))}
    </div>
  );
}

/** Counts up once when visible (instantly with reduced motion). */
export function CountUp({ to, suffix = "", duration = 1200 }: { to: number; suffix?: string; duration?: number }) {
  const reduce = useReduced();
  const [v, setV] = useState(reduce ? to : 0);
  useEffect(() => {
    if (reduce) { setV(to); return; }
    let raf = 0; const t0 = performance.now();
    const step = (t: number) => { const p = Math.min(1, (t - t0) / duration); setV(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, duration, reduce]);
  return <>{v}{suffix}</>;
}

export const KV = ({ k, children }: { k: string; children: ReactNode }) => (
  <div className="py-2.5 border-b hairline last:border-0"><div className="text-[11px] uppercase tracking-wider text-champ/80 font-semibold mb-1">{k}</div><div className="text-sm text-[#dfe3f3] leading-relaxed">{children}</div></div>
);
export const Bullets = ({ items }: { items: ReactNode[] }) => <ul className="space-y-1.5 text-sm text-[#d7dbee]">{items.map((x, i) => <li key={i} className="flex gap-2"><span className="mt-2 h-1 w-1 rounded-full bg-lav shrink-0" /><span>{x}</span></li>)}</ul>;
