import { useMemo, useState } from "react";
import { Card, Notice, PageHeader, Tabs } from "../components/shared/ui";
import { FlowSteps } from "../components/diagram/FlowSteps";
import { DEVICES } from "../data/content";
import { mockRaw, normalise, type DeviceId } from "../logic/wearables";
import { useReduced } from "../hooks/useReducedMotion";

const CHAIN = ["Device", "Device platform / permission", "Device connector (adapter)", "Authentication", "Ingestion", "Normalisation", "Canonical health data model", "Longitudinal profile", "Feature engineering", "FEMORA intelligence", "Muse"];
const DEVS: { id: DeviceId; label: string }[] = [{ id: "apple", label: "Apple Watch" }, { id: "samsung", label: "Galaxy Watch" }, { id: "fitbit", label: "Fitbit" }, { id: "garmin", label: "Garmin" }, { id: "oura", label: "Oura Ring" }];

function Orbit() {
  const reduce = useReduced();
  const items = ["Apple Watch", "Galaxy Watch", "Fitbit", "Garmin", "Oura", "Future"];
  return (
    <svg viewBox="0 0 420 300" className="w-full h-auto" role="img" aria-label="Wearable devices around the FEMORA adapter layer">
      <circle cx="210" cy="150" r="110" fill="none" stroke="rgba(103,232,249,.2)" strokeDasharray="4 6" />
      <g>{!reduce && <animateTransform attributeName="transform" type="rotate" from="0 210 150" to="360 210 150" dur="60s" repeatCount="indefinite" />}
        {items.map((it, k) => { const a = (k / items.length) * Math.PI * 2; const x = 210 + Math.cos(a) * 110, y = 150 + Math.sin(a) * 110; return <g key={it}><line x1="210" y1="150" x2={x} y2={y} stroke="rgba(103,232,249,.25)" /><circle cx={x} cy={y} r="26" fill="#0d1532" stroke="#67e8f9" /><text x={x} y={y + 4} textAnchor="middle" fill="#fff" fontSize="8.5">{it}</text></g>; })}
      </g>
      <circle cx="210" cy="150" r="44" fill="#1a1540" stroke="#c4b5fd" /><text x="210" y="147" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="700">Adapter</text><text x="210" y="162" textAnchor="middle" fill="#c4b5fd" fontSize="9">layer</text>
    </svg>
  );
}

export default function Wearables() {
  const [dev, setDev] = useState<DeviceId>("apple");
  const raw = useMemo(() => mockRaw(dev, 7), [dev]);
  const out = raw.map((r) => normalise(dev, r));
  return (
    <div>
      <PageHeader eyebrow="Wearable integrations" title="Many devices, one canonical model" lead="Each manufacturer gets an adapter; the intelligence layer only ever sees canonical observations. Early development uses mock connectors and synthetic device data, as below." />
      <div className="grid xl:grid-cols-[1fr_360px] gap-5 mb-5">
        <Card title="Integration chain"><FlowSteps steps={CHAIN} label="Device integration chain" colors={CHAIN.map((_, i) => (i < 3 ? "#67e8f9" : i < 7 ? "#2dd4bf" : "#c4b5fd"))} /></Card>
        <Card><Orbit /></Card>
      </div>
      <Card title="Device compatibility matrix" className="mb-5">
        <div className="overflow-x-auto scroll-thin"><table className="table"><thead><tr><th>Device</th><th>Source platform</th><th>Permission</th><th>Data types</th><th>Update frequency</th><th>Normalised format</th><th>Data-quality considerations</th></tr></thead><tbody>
          {DEVICES.map((d) => <tr key={d.device}><td className="text-white">{d.device}</td><td>{d.platform}</td><td>{d.permission}</td><td>{d.data.join(", ")}</td><td>{d.frequency}</td><td>{d.format}</td><td>{d.quality}</td></tr>)}</tbody></table></div>
        <p className="text-[11px] text-off mt-2">Not every manufacturer exposes every metric through a public API. Vendor facts were checked on the vendors' developer pages; see FEMORA's wearable ecosystem page for sources.</p>
      </Card>
      <Card title="Mock connector (synthetic records)" right={<Tabs value={dev} onChange={setDev} items={DEVS} label="Device" />}>
        <div className="grid lg:grid-cols-2 gap-4">
          <div><div className="text-xs text-off mb-1">Vendor-shaped raw records</div><pre className="code max-h-80 scroll-thin">{JSON.stringify(raw, null, 2)}</pre></div>
          <div><div className="text-xs text-off mb-1">Canonical observations</div><pre className="code max-h-80 scroll-thin">{JSON.stringify(out, null, 2)}</pre></div>
        </div>
      </Card>
      <div className="mt-5"><Notice>HRV from Samsung/Health Connect is RMSSD; Apple reports SDNN. They are stored as different metrics. Wrist and finger temperature are device estimates, not core body temperature.</Notice></div>
    </div>
  );
}
