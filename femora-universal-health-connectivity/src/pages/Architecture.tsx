import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Eye, EyeOff, Maximize2, Minimize2, Pause, Play, RotateCcw, RotateCw, ZoomIn, ZoomOut, Box, Square } from "lucide-react";
import { Card, DemoBadge, KV, PageHeader, SidePanel, Notice } from "../components/shared/ui";
import { IntegrationDetail } from "../components/IntegrationCards/IntegrationDetail";
import { Architecture2D } from "../components/Architecture3D/Architecture2D";
import type { ConnectivityScene, Pickable } from "../components/Architecture3D/scene";
import { webglAvailable } from "../components/Architecture3D/webgl";
import { CLUSTERS, LAYERS } from "../data/architecture";
import { integrationById } from "../data/integrations";
import { useReduced } from "../hooks/useReducedMotion";
import { fmtTime } from "../utils/formatters";

interface StreamRow { source: string; type: string; time: string; status: "Connected" | "Simulated" | "Awaiting partner"; dest: string; sync: "Synced" | "Syncing" | "Queued" }

function useStreams(paused: boolean) {
  const items = useMemo(() => CLUSTERS.flatMap((c) => c.items.map((i) => ({ ...i, cluster: c.id }))), []);
  const [tick, setTick] = useState(0);
  useEffect(() => { if (paused) return; const t = setInterval(() => setTick((x) => x + 1), 1500); return () => clearInterval(t); }, [paused]);
  return useMemo<StreamRow[]>(() => { const now = Date.now(); return items.map((it, k) => {
    const av = it.integration ? integrationById(it.integration)?.availability : "grey";
    const phase = (tick + k) % 3;
    return { source: it.label, type: it.dataType, time: fmtTime(new Date(now - ((k * 7) % 40) * 1000)), status: av === "green" ? "Simulated" : av === "amber" ? "Awaiting partner" : "Awaiting partner",
      dest: it.cluster === "hospitals" || it.cluster === "labs" ? "FHIR normalization" : "Wearable ingestion", sync: av === "grey" ? "Queued" : phase === 0 ? "Syncing" : "Synced" };
  }); }, [items, tick]);
}

export default function Architecture() {
  const reduce = useReduced();
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<ConnectivityScene | null>(null);
  const [gl] = useState(() => webglAvailable());
  const [mode, setMode] = useState<"3d" | "2d">(() => (webglAvailable() ? "3d" : "2d"));
  const [paused, setPaused] = useState(reduce);
  const [flow, setFlow] = useState(true);
  const [rotate, setRotate] = useState(!reduce);
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pick, setPick] = useState<Pickable | null>(null);
  const [hover, setHover] = useState<{ p: Pickable; x: number; y: number } | null>(null);
  const rows = useStreams(paused);

  useEffect(() => {
    if (mode !== "3d" || !hostRef.current) return;
    let alive = true; let ro: ResizeObserver | undefined; let io: IntersectionObserver | undefined;
    const vis = () => sceneRef.current?.setVisible(!document.hidden);
    import("../components/Architecture3D/scene").then(({ ConnectivityScene }) => {
      if (!alive || !hostRef.current) return;
      try {
        const s = new ConnectivityScene(hostRef.current, reduce); sceneRef.current = s;
        s.onPick = (p) => setPick(p); s.onHover = (p, x, y) => setHover(p ? { p, x, y } : null);
        ro = new ResizeObserver(() => s.resize()); ro.observe(hostRef.current);
        io = new IntersectionObserver(([e]) => s.setVisible(e.isIntersecting)); io.observe(hostRef.current);
        document.addEventListener("visibilitychange", vis);
      } catch { setMode("2d"); }
      setLoading(false);
    });
    return () => { alive = false; ro?.disconnect(); io?.disconnect(); document.removeEventListener("visibilitychange", vis); sceneRef.current?.dispose(); sceneRef.current = null; };
  }, [mode, reduce]);

  useEffect(() => { const s = sceneRef.current; if (!s) return; s.paused = paused; s.showFlow = flow; s.autoRotate = rotate; s.expanded = expanded; }, [paused, flow, rotate, expanded, loading]);

  const pick2d = useCallback((cluster: string, label: string) => { const it = CLUSTERS.find((c) => c.id === cluster)!.items.find((i) => i.label === label)!; setPick({ cluster: cluster as Pickable["cluster"], ...it }); }, []);
  const integ = pick?.integration ? integrationById(pick.integration) : undefined;
  const row = pick ? rows.find((r) => r.source === pick.label) : undefined;

  const Ctl = ({ on, label, icon, onClick, disabled }: { on?: boolean; label: string; icon: ReactNode; onClick: () => void; disabled?: boolean }) =>
    <button className={`btn !py-1.5 !px-3 !text-xs ${on ? "!bg-lav/20 !border-lav/50" : ""}`} aria-pressed={on} onClick={onClick} disabled={disabled}>{icon}{label}</button>;

  return (
    <div>
      <PageHeader eyebrow="Universal connectivity architecture" title="One hub. Four ecosystems. One longitudinal layer."
        lead="Drag to orbit, scroll or use the buttons to zoom, and select any hospital, wearable, app or lab to see how it connects, what it provides and what it depends on.">
        <DemoBadge text="Simulated data streams" />
      </PageHeader>

      <div className="flex flex-wrap gap-2 mb-3 no-print" role="toolbar" aria-label="Architecture controls">
        <Ctl on={mode === "3d"} label="3D view" icon={<Box size={13} />} onClick={() => setMode("3d")} disabled={!gl} />
        <Ctl on={mode === "2d"} label="2D view" icon={<Square size={13} />} onClick={() => setMode("2d")} />
        <span className="w-px bg-white/10 mx-1" />
        <Ctl on={rotate} label="Rotate" icon={<RotateCw size={13} />} onClick={() => setRotate(!rotate)} disabled={mode !== "3d"} />
        <Ctl label="Zoom in" icon={<ZoomIn size={13} />} onClick={() => sceneRef.current?.zoom(0.8)} disabled={mode !== "3d"} />
        <Ctl label="Zoom out" icon={<ZoomOut size={13} />} onClick={() => sceneRef.current?.zoom(1.25)} disabled={mode !== "3d"} />
        <Ctl label="Reset view" icon={<RotateCcw size={13} />} onClick={() => { sceneRef.current?.resetView(); setExpanded(false); }} disabled={mode !== "3d"} />
        <Ctl on={paused} label={paused ? "Resume animation" : "Pause animation"} icon={paused ? <Play size={13} /> : <Pause size={13} />} onClick={() => setPaused(!paused)} />
        <Ctl on={flow} label={flow ? "Hide data flow" : "Show data flow"} icon={flow ? <EyeOff size={13} /> : <Eye size={13} />} onClick={() => setFlow(!flow)} />
        <Ctl on={expanded} label={expanded ? "Collapse" : "Expand architecture"} icon={expanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />} onClick={() => setExpanded(!expanded)} disabled={mode !== "3d"} />
      </div>
      {!gl && <div className="mb-3"><Notice tone="warn">WebGL isn't available in this browser, so the 2D architecture is shown. All information is the same.</Notice></div>}

      <div className="glass relative overflow-hidden h-[460px] md:h-[600px]">
        {mode === "3d" ? <div ref={hostRef} className="absolute inset-0" data-testid="three-host" /> : <div className="absolute inset-0 p-2"><Architecture2D onPick={pick2d} showFlow={flow} /></div>}
        {mode === "3d" && loading && <div className="absolute inset-0 grid place-items-center text-mist text-sm" role="status">Loading 3D architecture…</div>}
        {hover && mode === "3d" && <div className="pointer-events-none absolute glass-strong px-3 py-2 text-xs" style={{ left: hover.x + 14, top: hover.y + 14 }}><div className="font-semibold text-white">{hover.p.label}</div><div className="text-mist">{hover.p.dataType} · click for details</div></div>}
        <div className="absolute left-3 bottom-3 flex flex-wrap gap-2 text-[11px]">{CLUSTERS.map((c) => <span key={c.id} className="chip !bg-black/40" style={{ color: c.color, borderColor: c.color + "55" }}>{c.name}</span>)}</div>
      </div>

      <div className="grid xl:grid-cols-[1.4fr_1fr] gap-5 mt-6">
        <Card title="Live stream monitor" right={<span className="chip">{paused ? "Paused" : "Updating"}</span>}>
          <div className="overflow-x-auto scroll-thin max-h-[380px]">
            <table className="table min-w-[720px]"><thead><tr><th>Source</th><th>Data type</th><th>Timestamp</th><th>Connection</th><th>Destination</th><th>Sync</th></tr></thead>
              <tbody>{rows.map((r) => (<tr key={r.source}><td className="text-white font-medium">{r.source}</td><td className="text-mist">{r.type}</td><td className="font-mono text-xs text-mist">{r.time}</td>
                <td><span className={`chip ${r.status === "Simulated" ? "!text-good !border-good/40" : "!text-warn !border-warn/40"}`}>{r.status}</span></td><td className="text-mist">{r.dest}</td>
                <td><span className={`chip ${r.sync === "Synced" ? "!text-good" : r.sync === "Syncing" ? "!text-lav" : "!text-off"}`}>{r.sync}</span></td></tr>))}</tbody></table>
          </div>
          <p className="mt-3 text-[11px] text-off">"Simulated" means a publicly documented route animated here with synthetic data. "Awaiting partner" means validation, partnership or research is needed first. No stream is a live connection.</p>
        </Card>
        <Card title="Six architectural layers">
          <ol className="space-y-3">{LAYERS.map((l, k) => <li key={l.id} className="flex gap-3"><span className="font-display text-2xl text-champ/70 w-6">{k + 1}</span><div><div className="text-white font-medium text-sm">{l.name}</div><div className="text-xs text-mist">{l.summary}</div></div></li>)}</ol>
        </Card>
      </div>

      <SidePanel open={!!pick} onClose={() => setPick(null)} title={pick?.label ?? ""}>
        {pick && (<div>
          {row && <div className="glass p-4 mb-5 grid grid-cols-2 gap-x-4 text-xs"><KV k="Data type">{row.type}</KV><KV k="Timestamp">{row.time}</KV><KV k="Connection">{row.status}</KV><KV k="Sync">{row.sync}</KV><KV k="Destination">{row.dest}</KV><KV k="Cluster">{CLUSTERS.find((c) => c.id === pick.cluster)?.name}</KV></div>}
          {integ ? <IntegrationDetail i={integ} /> : <p className="text-sm text-mist">No integration record.</p>}
        </div>)}
      </SidePanel>
    </div>
  );
}
