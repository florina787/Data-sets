// Isometric 3D architecture: 13 stacked layers drawn in SVG (no 3D library). Click a layer for details;
// pick a flow to watch data travel through the layers; pause the animation at any time.
import { useMemo, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { FLOWS, LAYERS, type Layer } from "../data/layers";
import { STATUS } from "../data/status";
import { StatusBadge, Tech, useView } from "./kit";

const S = 170, T = 10, GAP = 40, COS = Math.cos(Math.PI / 6), SIN = 0.5;
const iso = (x: number, y: number, z: number) => [(x - y) * COS, (x + y) * SIN - z] as const;
const pts = (a: (readonly [number, number])[]) => a.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
const zOf = (l: Layer) => (LAYERS.length - l.n) * GAP;

export function IsoStack() {
  const [sel, setSel] = useState<Layer>(LAYERS[1]);
  const [flow, setFlow] = useState<string | null>("conversation");
  const [paused, setPaused] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const view = useView();
  const f = FLOWS.find((x) => x.id === flow);
  const onFlow = new Set(f?.path ?? []);
  const TOP = (LAYERS.length - 1) * GAP + T + 16;
  const H = TOP + S + 20;
  const dotPath = useMemo(() => {
    if (!f) return "";
    return f.path.map((id, k) => { const l = LAYERS.find((x) => x.id === id)!; const off = k % 2 ? 0.75 : 0.25; const [x, y] = iso(S * off, S * (1 - off), zOf(l) + T); return `${k ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`; }).join(" ");
  }, [f]);
  const toggle = () => { const el = svg.current; if (!el) return; if (paused) el.unpauseAnimations?.(); else el.pauseAnimations?.(); setPaused(!paused); };

  return <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
    <div className="arch-card p-4">
      <div className="arch-noprint mb-3 flex flex-wrap items-center gap-2" role="group" aria-label="Data flows">
        {FLOWS.map((x) => <button key={x.id} className="arch-chip" aria-pressed={flow === x.id} onClick={() => setFlow(flow === x.id ? null : x.id)}>{x.label}</button>)}
        <button className="arch-chip ml-auto inline-flex items-center gap-1" onClick={toggle} aria-label={paused ? "Play animation" : "Pause animation"}>{paused ? <Play size={14} /> : <Pause size={14} />}{paused ? "Play" : "Pause"}</button>
      </div>
      <svg ref={svg} viewBox={`${-S * COS - 10} ${-TOP} ${S * COS * 2 + 240} ${H}`} className={`w-full ${paused ? "arch-paused" : ""}`} role="group" aria-label="FEMORA architecture: 13 stacked layers from Experience at the top to Observability at the base">
        {[...LAYERS].reverse().map((l) => {
          const z = zOf(l), c = STATUS[l.status].color, active = sel.id === l.id;
          const top = [iso(0, 0, z + T), iso(S, 0, z + T), iso(S, S, z + T), iso(0, S, z + T)];
          const left = [iso(0, S, z + T), iso(S, S, z + T), iso(S, S, z), iso(0, S, z)];
          const right = [iso(S, 0, z + T), iso(S, S, z + T), iso(S, S, z), iso(S, 0, z)];
          const dim = f && !onFlow.has(l.id);
          const [lx, ly] = iso(S, 0, z + T);
          return <g key={l.id} className={`arch-slab ${dim ? "arch-dim" : ""}`} tabIndex={0} role="button" aria-pressed={active} aria-label={`Layer ${l.n}: ${l.name}, ${STATUS[l.status].label}`}
            onClick={() => setSel(l)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel(l); } }}>
            <polygon points={pts(left)} fill={c} opacity={0.55} />
            <polygon points={pts(right)} fill={c} opacity={0.35} />
            <polygon points={pts(top)} fill={active ? "#e7cf9f" : c} opacity={active ? 0.95 : 0.8} stroke="#e7cf9f" strokeOpacity={active ? 1 : 0.25} />
            <line x1={lx} y1={ly} x2={lx + 30} y2={ly} stroke="#e7cf9f" strokeOpacity={0.3} />
            <text x={lx + 34} y={ly + 4} fill="#f4efe6" fontSize={12} fontWeight={active ? 700 : 500}>{l.n}. {l.name}</text>
          </g>;
        })}
        {f && <g aria-hidden>
          <path d={dotPath} fill="none" stroke="#e7cf9f" strokeWidth={2} className="arch-flow" />
          {[0, 1.2, 2.4].map((b) => <circle key={b} r={5} fill="#fff7e6"><animateMotion dur="3.6s" begin={`${b}s`} repeatCount="indefinite" path={dotPath} /></circle>)}
        </g>}
      </svg>
    </div>
    <div className="arch-card p-6" aria-live="polite">
      <p className="arch-gold text-xs font-semibold uppercase tracking-[0.2em]">Layer {sel.n} of 13</p>
      <h3 className="mt-1 font-display text-3xl">{sel.name}</h3>
      <p className="arch-mute">{sel.tagline}</p>
      <StatusBadge status={sel.status} className="mt-3" />
      <p className="mt-4 text-[15px] leading-relaxed">{sel.exec}</p>
      <div className="mt-4 flex flex-wrap gap-2">{sel.components.map((c) => <span key={c} className="arch-chip">{c}</span>)}</div>
      <Tech><ul className="mt-5 space-y-1.5 border-t border-[rgba(231,207,159,0.16)] pt-4 text-sm">{sel.tech.map((t) => <li key={t} className="arch-mute">› {t}</li>)}</ul></Tech>
      {view === "executive" && <p className="arch-mute mt-5 text-xs">Switch to the Technical view for implementation detail.</p>}
      {f && <p className="mt-5 text-sm"><b className="arch-gold">{f.label}:</b> {f.path.map((id) => LAYERS.find((l) => l.id === id)!.name).join(" → ")}</p>}
    </div>
  </div>;
}
