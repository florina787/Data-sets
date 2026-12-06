import { motion } from "framer-motion";
import { useReduced } from "../../hooks/useReducedMotion";

/** Animated vertical chain of steps. A pulse travels down the chain; each step is a button. */
export function FlowSteps({ steps, active, onPick, colors, label }: { steps: string[]; active?: number; onPick?: (i: number) => void; colors?: string[]; label: string }) {
  const reduce = useReduced();
  return (
    <ol className="relative space-y-2" aria-label={label}>
      <span aria-hidden className="absolute left-[19px] top-3 bottom-3 w-px bg-gradient-to-b from-lav/50 via-cyan/40 to-teal/50" />
      {!reduce && <motion.span aria-hidden className="absolute left-[16px] h-2 w-2 rounded-full bg-cyan shadow-[0_0_12px_#22d3ee]" animate={{ top: ["2%", "96%"] }} transition={{ duration: steps.length * 0.45, repeat: Infinity, ease: "linear" }} />}
      {steps.map((s, i) => (
        <li key={s} className="relative pl-12">
          <span className="absolute left-2 top-1/2 -translate-y-1/2 grid place-items-center h-6 w-6 rounded-full text-[10px] font-bold text-[#0b1030]" style={{ background: colors?.[i] ?? "#c4b5fd" }}>{i + 1}</span>
          <button onClick={() => onPick?.(i)} aria-pressed={active === i} className={`w-full text-left rounded-xl border px-3 py-2 text-sm transition-colors ${active === i ? "border-cyan/60 bg-cyan/10 text-white" : "hairline text-[#d9dcf0] hover:bg-white/5"}`}>{s}</button>
        </li>
      ))}
    </ol>
  );
}
