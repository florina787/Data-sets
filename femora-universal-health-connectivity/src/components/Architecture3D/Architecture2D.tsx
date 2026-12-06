// 2D fallback (no WebGL, reduced capability, or by choice): the same clusters and sources as accessible buttons.
import { CLUSTERS } from "../../data/architecture";
import { useReduced } from "../../hooks/useReducedMotion";

const POS = { hospitals: [140, 160], wearables: [660, 160], apps: [140, 440], labs: [660, 440] } as const;

export function Architecture2D({ onPick, showFlow = true }: { onPick: (cluster: string, label: string) => void; showFlow?: boolean }) {
  const reduce = useReduced();
  return (
    <svg viewBox="0 0 800 600" className="w-full h-full" role="group" aria-label="Two-dimensional connectivity architecture">
      <defs><radialGradient id="h2" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#e8d5b0" stopOpacity=".9" /><stop offset="1" stopColor="#c9b8f5" stopOpacity="0" /></radialGradient></defs>
      {CLUSTERS.map((c) => { const [cx, cy] = POS[c.id]; return c.items.map((_it, k) => {
        const a = (k / c.items.length) * Math.PI * 2; const x = cx + Math.cos(a) * 78, y = cy + Math.sin(a) * 62; const id = `l2-${c.id}-${k}`;
        return (<g key={id}>
          {showFlow && <path id={id} d={`M${x},${y} Q${(x + 400) / 2},${(y + 300) / 2 - 40} 400,300`} stroke={c.color} strokeOpacity=".3" fill="none" className={reduce ? "" : "anim-dash"} />}
          {showFlow && !reduce && <circle r="3" fill={c.color}><animateMotion dur={`${2.4 + k * 0.4}s`} repeatCount="indefinite"><mpath href={`#${id}`} /></animateMotion></circle>}
        </g>); }); })}
      <circle cx="400" cy="300" r="110" fill="url(#h2)" /><circle cx="400" cy="300" r="62" fill="#0e1530" stroke="#c9b8f5" strokeWidth="2" />
      <text x="400" y="296" textAnchor="middle" fill="#fff" fontSize="20" className="font-display" letterSpacing="2">FEMORA</text>
      <text x="400" y="316" textAnchor="middle" fill="#e8d5b0" fontSize="8.5" letterSpacing="1.5">CONNECTIVITY ENGINE</text>
      {CLUSTERS.map((c) => { const [cx, cy] = POS[c.id]; return (
        <g key={c.id}>
          <ellipse cx={cx} cy={cy} rx="120" ry="95" fill="rgba(21,29,64,.55)" stroke={c.color} strokeOpacity=".5" />
          <text x={cx} y={cy - 104} textAnchor="middle" fill={c.color} fontSize="12" fontWeight="700" letterSpacing="1.5">{c.name.toUpperCase()}</text>
          {c.items.map((it, k) => { const a = (k / c.items.length) * Math.PI * 2; const x = cx + Math.cos(a) * 78, y = cy + Math.sin(a) * 62; return (
            <g key={it.label} role="button" tabIndex={0} aria-label={`${it.label}: open details`} className="cursor-pointer" onClick={() => onPick(c.id, it.label)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onPick(c.id, it.label))}>
              <rect x={x - 46} y={y - 15} width="92" height="30" rx="15" fill="#0e1530" stroke={c.color} className="hover:stroke-[2.5]" />
              <text x={x} y={y + 4} textAnchor="middle" fill="#f1ecff" fontSize="10.5" fontWeight="600">{it.label}</text>
            </g>); })}
        </g>); })}
    </svg>
  );
}
