import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Card, PageHeader, Tabs } from "../components/shared/ui";
import { COMPONENTS, STAGES, type StageId } from "../data/components";
const TRIGGERS: [string, string][] = [
  ["Database", "CPU > 60% sustained, p95 query > 200 ms, storage > 70% of provisioned, or connections near the limit"],
  ["API compute", "p95 latency > 500 ms, cold starts hurting UX, or instances at the concurrency limit"],
  ["Background work", "Wearable syncs or reports slowing user-facing requests"],
  ["Local model", "Tokens/second below a usable level, or queue wait > 5 s at peak"],
  ["Storage", "Raw device data growing faster than 20% a month, or documents dominating database size"],
  ["Cost", "Any free allowance > 80% used, or month-to-date spend > 75% of budget"],
  ["Reliability", "Users depend on the service daily; downtime has real consequences → HA + DR"],
  ["Customers", "A clinic or enterprise requires SSO, audit exports, FHIR or a data-processing agreement"],
];
export default function Migration() {
  const [s, setS] = useState<StageId>("early");
  const st = STAGES.find((x) => x.id === s)!;
  return (
    <div>
      <PageHeader eyebrow="Migration roadmap" title="Move on measured triggers, not on user counts" lead="User numbers are only a guide. Migrate a component when its own measurement crosses a threshold." />
      <Card title="Measured triggers" className="mb-5"><div className="overflow-x-auto scroll-thin"><table className="table"><thead><tr><th>Area</th><th>Trigger</th></tr></thead><tbody>{TRIGGERS.map(([a, t]) => <tr key={a}><td className="text-white">{a}</td><td>{t}</td></tr>)}</tbody></table></div></Card>
      <div className="mb-4"><Tabs value={s} onChange={setS} items={STAGES.map((x) => ({ id: x.id, label: x.name }))} label="Migration checklist stage" /></div>
      <div className="grid lg:grid-cols-2 gap-5">
        <Card title={`Checklist: ${st.name}`}><ul className="space-y-1.5 text-sm">{st.checklist.map((x) => <li key={x} className="flex gap-2 text-[#d7dbee]"><CheckCircle2 size={15} className="text-teal shrink-0 mt-0.5" />{x}</li>)}</ul></Card>
        <Card title="Components introduced and their triggers"><ul className="space-y-2 text-sm">{COMPONENTS.filter((c) => c.from === s).map((c) => <li key={c.id}><span className="text-white">{c.label}</span><div className="text-xs text-mist">{c.trigger}</div></li>)}</ul></Card>
      </div>
    </div>
  );
}
