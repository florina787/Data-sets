// Animated 2D ecosystem: sources around a central FEMORA hub with particles flowing inward. Every node is a button.
import { useMemo } from "react";
import { INTEGRATIONS } from "../../data/integrations";
import type { Category } from "../../types/integrations";
import { useReduced } from "../../hooks/useReducedMotion";

const PICK = ["epic", "guava", "careclinic", "oracle-health", "apple-health", "health-connect", "samsung", "fitbit", "garmin", "oura", "whoop", "lifelabs", "dynacare", "flo", "clue", "natural-cycles"];
const COLOR: Record<Category, string> = { clinical: "#c9b8f5", platform: "#e8d5b0", wearable: "#e3b7bd", laboratory: "#9fd8c4", "womens-health": "#f2b9d6" };

export function EcosystemOrbit({ onPick, selected }: { onPick: (id: string) => void; selected?: string }) {
  const reduce = useReduced();
  const nodes = useMemo(() => PICK.map((id, k) => {
    const i = INTEGRATIONS.find((x) => x.id === id)!;
    const a = (k / PICK.length) * Math.PI * 2 - Math.PI / 2; const r = k % 2 ? 205 : 245;
    return { i, x: 300 + Math.cos(a) * r, y: 300 + Math.sin(a) * r * 0.78, k };
  }), []);
  return (
    <svg viewBox="0 0 600 600" className="w-full h-auto max-h-[620px]" role="group" aria-label="FEMORA ecosystem: select a source to see integration details">
      <defs>
        <radialGradient id="hub" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#e8d5b0" stopOpacity="0.95" /><stop offset="0.45" stopColor="#c9b8f5" stopOpacity="0.55" /><stop offset="1" stopColor="#c9b8f5" stopOpacity="0" /></radialGradient>
        <filter id="glow"><feGaussianBlur stdDeviation="4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <ellipse cx="300" cy="300" rx="245" ry="191" fill="none" stroke="rgba(201,184,245,0.08)" />
      <ellipse cx="300" cy="300" rx="205" ry="160" fill="none" stroke="rgba(201,184,245,0.06)" strokeDasharray="2 6" />
      {nodes.map(({ i, x, y, k }) => {
        const id = `p-${i.id}`; const d = `M${x},${y} L300,300`;
        return (
          <g key={i.id}>
            <path id={id} d={d} stroke={COLOR[i.category]} strokeOpacity={i.availability === "grey" ? 0.15 : 0.32} strokeWidth="1" className={reduce ? "" : "anim-dash"} fill="none" />
            {!reduce && i.availability !== "grey" && [0, 1].map((n) => (
              <circle key={n} r="2.6" fill={COLOR[i.category]} filter="url(#glow)">
                <animateMotion dur={`${2.6 + (k % 4) * 0.5}s`} begin={`${n * 1.3 + k * 0.17}s`} repeatCount="indefinite"><mpath href={`#${id}`} /></animateMotion>
              </circle>
            ))}
          </g>
        );
      })}
      <circle cx="300" cy="300" r="95" fill="url(#hub)" />
      {!reduce && <circle cx="300" cy="300" r="52" fill="none" stroke="#c9b8f5" strokeOpacity="0.6" className="anim-pulse-ring" />}
      <circle cx="300" cy="300" r="52" fill="#0e1530" stroke="#c9b8f5" strokeWidth="1.5" />
      <text x="300" y="296" textAnchor="middle" className="font-display" fill="#fff" fontSize="17" letterSpacing="2">FEMORA</text>
      <text x="300" y="314" textAnchor="middle" fill="#e8d5b0" fontSize="8" letterSpacing="2">CONNECTIVITY HUB</text>
      {nodes.map(({ i, x, y }) => {
        const sel = selected === i.id;
        return (
          <g key={i.id + "n"} role="button" tabIndex={0} aria-label={`${i.name}: ${i.availability} availability. Open details`} className="cursor-pointer focus:outline-none group"
            onClick={() => onPick(i.id)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onPick(i.id))}>
            <circle cx={x} cy={y} r={sel ? 27 : 23} fill="#0e1530" stroke={COLOR[i.category]} strokeOpacity={i.availability === "grey" ? 0.45 : 0.9} strokeWidth={sel ? 2.5 : 1.4} strokeDasharray={i.availability === "grey" ? "3 3" : undefined} className="transition-all group-hover:stroke-[2.5] group-focus-visible:stroke-[3]" />
            <text x={x} y={y + 4} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={COLOR[i.category]}>{i.name.split(/[ /(]/)[0].slice(0, 9)}</text>
            <circle cx={x + 17} cy={y - 17} r="4" fill={i.availability === "green" ? "#7fd1b0" : i.availability === "amber" ? "#f0c27a" : "#8b90a8"} />
          </g>
        );
      })}
    </svg>
  );
}
export const ORBIT_COLORS = COLOR;
