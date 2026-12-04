// Interactive wearable ecosystem map: zoom, pan, select a node to highlight its paths, switch between
// today's system and the planned one, and between low-cost, balanced and enterprise tiers.
import { useMemo, useRef, useState, type PointerEvent as RPointerEvent, type WheelEvent as RWheelEvent } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { VENDORS } from "../data/vendors";
import { ACCESS } from "../data/status";

type Tier = "low-cost" | "balanced" | "enterprise";
interface Node { id: string; label: string; sub?: string; x: number; y: number; w: number; kind: "vendor" | "route" | "core" | "app" | "unknown"; now: boolean }

const TIER_VENDORS: Record<Tier, string[]> = {
  "low-cost": ["apple", "health-connect", "samsung"],
  balanced: ["apple", "health-connect", "samsung", "oura", "polar", "withings"],
  enterprise: ["apple", "health-connect", "samsung", "oura", "polar", "withings", "whoop", "garmin", "google-fitbit"],
};

const NODES: Node[] = [
  ...VENDORS.map((v, i) => ({ id: v.id, label: v.name, sub: ACCESS[v.access[0]], x: 20, y: 30 + i * 62, w: 230, kind: (v.route === "none-found" ? "unknown" : "vendor") as Node["kind"], now: false })),
  { id: "native", label: "Native app adapters", sub: "HealthKit · Health Connect · Samsung SDK", x: 330, y: 70, w: 230, kind: "route", now: false },
  { id: "cloud", label: "Vendor cloud adapters", sub: "OAuth 2.0 · webhooks · pull", x: 330, y: 330, w: 230, kind: "route", now: false },
  { id: "unverified", label: "No verified route", sub: "Not integrated", x: 330, y: 620, w: 230, kind: "unknown", now: false },
  { id: "backend", label: "Secure backend", sub: "Token vault · consent · webhooks (not deployed)", x: 630, y: 330, w: 240, kind: "core", now: false },
  { id: "uwdl", label: "FEMORA Universal Wearable Data Layer", sub: "Canonical schema · normalise · de-duplicate", x: 630, y: 160, w: 240, kind: "core", now: false },
  { id: "intel", label: "Intelligence platform", sub: "Muse · timeline · Clinical Lens", x: 940, y: 160, w: 220, kind: "core", now: true },
  { id: "registry", label: "Vendor capability registry", sub: "Sources & dates (built)", x: 940, y: 420, w: 220, kind: "core", now: true },
  { id: "web", label: "Public web app", sub: "GitHub Pages · synthetic demos only", x: 1230, y: 90, w: 210, kind: "app", now: true },
  { id: "apps", label: "iOS & Android apps", sub: "Required for phone health data", x: 1230, y: 250, w: 210, kind: "app", now: false },
];
const EDGES: [string, string][] = [
  ...VENDORS.map((v) => [v.id, v.route === "on-device" ? "native" : v.route === "cloud-api" ? "cloud" : "unverified"] as [string, string]),
  ["native", "uwdl"], ["cloud", "backend"], ["backend", "uwdl"], ["uwdl", "intel"], ["registry", "cloud"], ["intel", "web"], ["intel", "apps"], ["apps", "native"],
];
const H = 56;
const byId = new Map(NODES.map((n) => [n.id, n]));
const center = (n: Node, side: "l" | "r") => [side === "l" ? n.x : n.x + n.w, n.y + H / 2] as const;
const FULL = { x: 0, y: 0, w: 1470, h: 740 };

export function EcosystemMap() {
  const [vb, setVb] = useState(FULL);
  const [sel, setSel] = useState<string | null>(null);
  const [future, setFuture] = useState(true);
  const [tier, setTier] = useState<Tier>("balanced");
  const drag = useRef<{ x: number; y: number; vb: typeof FULL } | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  const active = (id: string) => {
    const n = byId.get(id)!;
    if (!future) return n.now;
    if (n.kind === "vendor") return TIER_VENDORS[tier].includes(id);
    if (n.kind === "unknown") return false;
    if (id === "cloud" || id === "backend") return tier !== "low-cost" || id === "backend";
    return true;
  };
  const lit = useMemo(() => {
    if (!sel) return null;
    const edges = EDGES.filter(([a, b]) => !(a === "apps" && b === "native"));   // ignore the loop back for highlighting
    const walk = (dir: 0 | 1) => { const seen = new Set([sel]); const q = [sel]; while (q.length) { const c = q.pop()!; for (const e of edges) if (e[dir] === c && !seen.has(e[1 - dir])) { seen.add(e[1 - dir]); q.push(e[1 - dir]); } } return seen; };
    return new Set([...walk(0), ...walk(1)]);
  }, [sel]);

  const zoom = (f: number, cx = vb.x + vb.w / 2, cy = vb.y + vb.h / 2) => {
    const w = Math.min(FULL.w * 1.5, Math.max(300, vb.w * f)), h = w * (FULL.h / FULL.w);
    setVb({ x: cx - ((cx - vb.x) * w) / vb.w, y: cy - ((cy - vb.y) * h) / vb.h, w, h });
  };
  const toSvg = (e: { clientX: number; clientY: number }) => { const r = svg.current!.getBoundingClientRect(); return [vb.x + ((e.clientX - r.left) / r.width) * vb.w, vb.y + ((e.clientY - r.top) / r.height) * vb.h]; };
  const onWheel = (e: RWheelEvent) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const [x, y] = toSvg(e); zoom(e.deltaY > 0 ? 1.15 : 0.87, x, y); };
  const onDown = (e: RPointerEvent) => { if ((e.target as Element).closest("[data-node]")) return; drag.current = { x: e.clientX, y: e.clientY, vb }; (e.target as Element).setPointerCapture?.(e.pointerId); };
  const onMove = (e: RPointerEvent) => { const d = drag.current; if (!d) return; const r = svg.current!.getBoundingClientRect(); setVb({ ...d.vb, x: d.vb.x - ((e.clientX - d.x) / r.width) * d.vb.w, y: d.vb.y - ((e.clientY - d.y) / r.height) * d.vb.h }); };
  const selNode = sel ? byId.get(sel) : null;
  const vendor = sel ? VENDORS.find((v) => v.id === sel) : undefined;

  return <div className="space-y-3">
    <div className="arch-noprint flex flex-wrap items-center gap-2">
      <div role="group" aria-label="Time view" className="flex gap-1"><button className="arch-chip" aria-pressed={!future} onClick={() => setFuture(false)}>Built today</button><button className="arch-chip" aria-pressed={future} onClick={() => setFuture(true)}>Planned</button></div>
      <div role="group" aria-label="Tier" className="flex gap-1">{(Object.keys(TIER_VENDORS) as Tier[]).map((t) => <button key={t} className="arch-chip capitalize" aria-pressed={tier === t} disabled={!future} onClick={() => setTier(t)}>{t}</button>)}</div>
      <div className="ml-auto flex gap-1">
        <button className="arch-chip" aria-label="Zoom in" onClick={() => zoom(0.8)}><Plus size={14} /></button>
        <button className="arch-chip" aria-label="Zoom out" onClick={() => zoom(1.25)}><Minus size={14} /></button>
        <button className="arch-chip inline-flex items-center gap-1" onClick={() => { setVb(FULL); setSel(null); setFuture(true); setTier("balanced"); }}><RotateCcw size={14} /> Reset</button>
      </div>
    </div>
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="arch-card overflow-hidden">
        <svg ref={svg} viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} className="h-[520px] w-full touch-none select-none" style={{ cursor: drag.current ? "grabbing" : "grab" }}
          onWheel={onWheel} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => (drag.current = null)} onPointerLeave={() => (drag.current = null)}
          role="group" aria-label="Wearable ecosystem map. Devices on the left connect through native app or vendor cloud adapters to the FEMORA Universal Wearable Data Layer, then to the intelligence platform and apps.">
          <rect x={610} y={300} width={280} height={110} rx={18} fill="none" stroke="#3b5b8c" strokeDasharray="6 6" /><text x={620} y={295} fontSize={12} fill="#9db4d8">Secure backend boundary (not on GitHub Pages)</text>
          <rect x={1215} y={70} width={240} height={100} rx={18} fill="none" stroke="#2f6a4a" strokeDasharray="6 6" /><text x={1222} y={64} fontSize={12} fill="#9fd3b0">Public frontend (no health records)</text>
          {EDGES.map(([a, b]) => {
            const A = byId.get(a)!, B = byId.get(b)!; const back = B.x < A.x;
            const [x1, y1] = center(A, back ? "l" : "r"); const [x2, y2] = center(B, back ? "r" : "l");
            const on = active(a) && active(b); const hl = lit ? lit.has(a) && lit.has(b) : false;
            const mx = (x1 + x2) / 2;
            return <path key={a + b} d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`} fill="none" stroke={hl ? "#e7cf9f" : "#e7cf9f"} strokeOpacity={hl ? 1 : on ? (lit ? 0.12 : 0.45) : 0.08} strokeWidth={hl ? 2.5 : 1.5} className={on && (hl || !lit) ? "arch-flow" : ""} strokeDasharray={on ? undefined : "3 6"} />;
          })}
          {NODES.map((n) => {
            const on = active(n.id); const hl = lit?.has(n.id); const fill = n.kind === "core" ? "#2a231b" : n.kind === "app" ? "#1d2a22" : n.kind === "unknown" ? "#1e1e1e" : "#1f1a16";
            return <g key={n.id} data-node tabIndex={0} role="button" aria-pressed={sel === n.id} aria-label={`${n.label}${n.sub ? ", " + n.sub : ""}`} style={{ cursor: "pointer" }} opacity={lit ? (hl ? 1 : 0.3) : on ? 1 : 0.4}
              onClick={() => setSel(sel === n.id ? null : n.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel(sel === n.id ? null : n.id); } }}>
              <rect x={n.x} y={n.y} width={n.w} height={H} rx={12} fill={fill} stroke={sel === n.id ? "#e7cf9f" : "rgba(231,207,159,0.3)"} strokeWidth={sel === n.id ? 2 : 1} strokeDasharray={n.kind === "unknown" ? "4 4" : undefined} />
              <text x={n.x + 12} y={n.y + 23} fontSize={n.id === "uwdl" ? 12 : 13} fontWeight={600} fill="#f4efe6">{n.label}</text>
              {n.sub && <text x={n.x + 12} y={n.y + 42} fontSize={10.5} fill="#b9ae9c">{n.sub}</text>}
            </g>;
          })}
        </svg>
        <p className="arch-mute border-t border-[rgba(231,207,159,0.16)] px-4 py-2 text-xs">Drag to pan · Ctrl/⌘ + scroll or the buttons to zoom · click or press Enter on a box to highlight its path.</p>
      </div>
      <aside className="arch-card p-4 text-sm" aria-live="polite">
        {!selNode && <><h3 className="font-display text-2xl">Select anything</h3><p className="arch-mute mt-2">Pick a device to see its verified route, restrictions and source. Pick a platform box to see what flows through it.</p>
          <p className="mt-3">{future ? <>Showing the <b>planned</b> system, <b>{tier}</b> tier: {TIER_VENDORS[tier].length} sources.</> : <>Showing what is <b>built today</b>: the web app, Muse and the vendor registry. No wearable is connected yet.</>}</p></>}
        {selNode && <><h3 className="font-display text-2xl">{selNode.label}</h3>{selNode.sub && <p className="arch-mute">{selNode.sub}</p>}
          {vendor && <>
            <ul className="mt-3 flex flex-wrap gap-1">{vendor.access.map((a) => <li key={a} className="arch-chip !py-0.5 text-xs">{ACCESS[a]}</li>)}</ul>
            {vendor.auth && <p className="mt-2">Auth: {vendor.auth}</p>}
            <ul className="mt-2 space-y-1">{[...vendor.restrictions, ...vendor.notes].map((r) => <li key={r}>› {r}</li>)}</ul>
            <p className="mt-3"><a className="underline" href={vendor.url} rel="noopener" target="_blank">Source</a> <span className="arch-mute">· verified {vendor.verified}</span></p></>}
        </>}
      </aside>
    </div>
  </div>;
}
