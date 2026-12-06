import { useMemo } from "react";
import { motion } from "framer-motion";
import { COMPONENTS, EDGES, LAYER_LABEL, type Component, type Layer, type Platform } from "../../data/components";
import { useReduced } from "../../hooks/useReducedMotion";

export const LAYER_COLOR: Record<Layer, string> = { client: "#c4b5fd", edge: "#67e8f9", app: "#8b5cf6", data: "#2dd4bf", ai: "#f0abfc", ops: "#fcd34d" };
const COLS: Layer[] = ["client", "edge", "app", "data", "ai"];
const W = 1040, H = 600, NW = 158, NH = 46;

interface Props { ids: string[]; platform: Platform; fresh?: Set<string>; selected?: string | null; onPick: (c: Component) => void; showFlow?: boolean; label: string }

export function layout(ids: string[]) {
  const list = COMPONENTS.filter((c) => ids.includes(c.id));
  const pos = new Map<string, { x: number; y: number }>();
  COLS.forEach((layer, ci) => {
    const col = list.filter((c) => c.layer === layer); const x = 30 + ci * ((W - 60 - NW) / (COLS.length - 1));
    const top = 50, bottom = H - 140; const step = col.length > 1 ? (bottom - top) / (col.length - 1) : 0;
    col.forEach((c, k) => pos.set(c.id, { x, y: col.length > 1 ? top + k * step : (top + bottom) / 2 }));
  });
  const ops = list.filter((c) => c.layer === "ops");
  ops.forEach((c, k) => pos.set(c.id, { x: 30 + (k * (W - 60 - NW)) / Math.max(1, ops.length - 1 || 1), y: H - 64 }));
  return { list, pos };
}

export function ArchitectureDiagram({ ids, platform, fresh, selected, onPick, showFlow = true, label }: Props) {
  const reduce = useReduced();
  const { list, pos } = useMemo(() => layout(ids), [ids]);
  const edges = EDGES.filter(([a, b]) => pos.has(a) && pos.has(b) && COMPONENTS.find((c) => c.id === b)?.layer !== "ops");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="group" aria-label={label}>
      <defs>
        <filter id="glow"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        <linearGradient id="nodeBg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#131c3d" /><stop offset="1" stopColor="#0b1230" /></linearGradient>
      </defs>
      {COLS.map((l, ci) => <text key={l} x={30 + ci * ((W - 60 - NW) / (COLS.length - 1)) + NW / 2} y={24} textAnchor="middle" fill="#8b93b0" fontSize="11" letterSpacing="2">{LAYER_LABEL[l].toUpperCase()}</text>)}
      <line x1="20" x2={W - 20} y1={H - 104} y2={H - 104} stroke="rgba(196,181,253,.12)" strokeDasharray="4 6" />
      <text x={W / 2} y={H - 90} textAnchor="middle" fill="#8b93b0" fontSize="11" letterSpacing="2">{LAYER_LABEL.ops.toUpperCase()}</text>
      {edges.map(([a, b], k) => {
        const p = pos.get(a)!, q = pos.get(b)!; const x1 = p.x + NW, y1 = p.y + NH / 2, x2 = q.x, y2 = q.y + NH / 2;
        const back = x2 <= x1; const d = back ? `M${p.x + NW / 2},${p.y + NH} C${p.x + NW / 2},${p.y + NH + 60} ${q.x + NW / 2},${q.y - 60} ${q.x + NW / 2},${q.y}` : `M${x1},${y1} C${x1 + 60},${y1} ${x2 - 60},${y2} ${x2},${y2}`;
        const id = `e-${a}-${b}`; const col = LAYER_COLOR[list.find((c) => c.id === a)!.layer]; const hot = selected && (a === selected || b === selected);
        return (
          <g key={id}>
            <path id={id} d={d} fill="none" stroke={col} strokeOpacity={hot ? 0.9 : 0.28} strokeWidth={hot ? 2 : 1.2} />
            {showFlow && !reduce && <circle r="3" fill={col} filter="url(#glow)"><animateMotion dur={`${2.4 + (k % 5) * 0.35}s`} repeatCount="indefinite" begin={`${(k % 7) * 0.3}s`}><mpath href={`#${id}`} /></animateMotion></circle>}
          </g>
        );
      })}
      {list.map((c) => {
        const p = pos.get(c.id)!; const col = LAYER_COLOR[c.layer]; const isNew = fresh?.has(c.id); const sel = selected === c.id; const impl = c.impl[platform];
        return (
          <motion.g key={c.id} role="button" tabIndex={0} aria-label={`${c.label}: ${impl}. Open details`} className="cursor-pointer focus:outline-none" onClick={() => onPick(c)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(c); } }}
            initial={reduce || !isNew ? false : { opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.45 }} style={{ transformOrigin: `${p.x + NW / 2}px ${p.y + NH / 2}px` }}>
            {isNew && !reduce && <rect x={p.x - 4} y={p.y - 4} width={NW + 8} height={NH + 8} rx="14" fill="none" stroke={col} strokeOpacity=".6"><animate attributeName="stroke-opacity" values=".7;0;.7" dur="1.8s" repeatCount="indefinite" /></rect>}
            <rect x={p.x} y={p.y} width={NW} height={NH} rx="11" fill="url(#nodeBg)" stroke={col} strokeWidth={sel ? 2.2 : 1.1} strokeOpacity={sel ? 1 : 0.7} />
            <rect x={p.x} y={p.y} width="4" height={NH} rx="2" fill={col} />
            <text x={p.x + 12} y={p.y + 19} fill="#fff" fontSize="12.5" fontWeight="600">{c.label}</text>
            <text x={p.x + 12} y={p.y + 35} fill={col} fontSize="10">{impl.length > 25 ? impl.slice(0, 24) + "…" : impl}</text>
          </motion.g>
        );
      })}
    </svg>
  );
}
