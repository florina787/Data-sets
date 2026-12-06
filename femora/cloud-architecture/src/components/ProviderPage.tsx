import { useState } from "react";
import { Card, KV, Notice, PageHeader, Sources, Tabs } from "./shared/ui";
import { ArchitectureDiagram } from "./diagram/ArchitectureDiagram";
import { ComponentPanel } from "./diagram/ComponentPanel";
import { FlowSteps } from "./diagram/FlowSteps";
import { activeAt, STAGES, type Component, type StageId } from "../data/components";
import { PRICING } from "../data/config";

interface Props { provider: "gcp" | "aws"; eyebrow: string; title: string; lead: string; path: string[]; billing: string[]; extra?: React.ReactNode }

export function ProviderPage({ provider, eyebrow, title, lead, path, billing, extra }: Props) {
  const [stage, setStage] = useState<StageId>("early");
  const [pick, setPick] = useState<Component | null>(null);
  const P = PRICING.providers[provider];
  const ids = activeAt(stage).map((c) => c.id);
  const cats = ["Compute", "Storage", "Database", "Networking / egress", "Monitoring & logs", "Secrets", "AI services", "Backups"];
  return (
    <div>
      <PageHeader eyebrow={eyebrow} title={title} lead={lead} />
      <div className="mb-4"><Tabs value={stage} onChange={setStage} items={STAGES.filter((s) => s.id !== "prototype").map((s) => ({ id: s.id, label: s.name }))} label="Stage" /></div>
      <div className="grid xl:grid-cols-[1.6fr_1fr] gap-5">
        <Card title={`${P.name} at the ${STAGES.find((s) => s.id === stage)!.name} stage`}><ArchitectureDiagram ids={ids} platform={provider} selected={pick?.id} onPick={setPick} label={`${P.name} reference architecture`} /><p className="text-[11px] text-off mt-2">Select a component for what it does, what it stores, whether it's free, its scaling limit and its alternatives.</p></Card>
        <Card title="Request path"><FlowSteps steps={path} label={`${P.name} request path`} /></Card>
      </div>
      <div className="grid lg:grid-cols-2 gap-5 mt-5">
        <Card title="Free allowances (checked, subject to change)">
          <div className="overflow-x-auto scroll-thin"><table className="table"><thead><tr><th>Service</th><th>Allowance</th><th>Status</th></tr></thead><tbody>
            {P.freeTier.map((f: { service: string; allowance: string; status: string; source: string; regionNote?: string }) => <tr key={f.service}><td className="text-white">{f.service}</td><td>{f.allowance}{f.regionNote && <div className="text-[11px] text-warn mt-1">{f.regionNote}</div>}</td><td><a className="link" href={f.source} target="_blank" rel="noreferrer">{f.status}</a></td></tr>)}</tbody></table></div>
          <p className="text-[11px] text-off mt-2">Free allowances are promotions, not guaranteed capacity, and can change. Checked {PRICING.checkedOn}.</p>
        </Card>
        <div className="space-y-5">
          <Card title="Billing requirements"><ul className="list-disc pl-5 text-sm text-[#d7dbee] space-y-1">{billing.map((b) => <li key={b}>{b}</li>)}</ul></Card>
          <Card title="Cost categories"><div className="flex flex-wrap gap-1.5">{cats.map((c) => <span key={c} className="chip">{c}</span>)}</div><p className="text-xs text-mist mt-2">Model these in the Cost Estimator; confirm with the <a className="link" href={PRICING.calculators[provider]} target="_blank" rel="noreferrer">official calculator</a>.</p></Card>
          <Card title="Canadian regions">{P.canadianRegions.map((r) => <KV key={r.id} k={r.city}>{r.id}</KV>)}<p className="text-[11px] text-off mt-2">New-customer credit: {P.newCustomerCredit.value} <a className="link" href={P.newCustomerCredit.source} target="_blank" rel="noreferrer">({P.newCustomerCredit.status})</a></p></Card>
        </div>
      </div>
      {extra}
      <div className="mt-5"><Notice tone="warn">Nothing on this page is deployed. FEMORA never creates paid cloud resources automatically; every paid service needs explicit owner approval and a budget alert.</Notice></div>
      <Sources items={[{ label: `${P.name} pricing calculator`, url: PRICING.calculators[provider] }]} checked={PRICING.checkedOn} />
      <ComponentPanel c={pick} platform={provider} onClose={() => setPick(null)} />
    </div>
  );
}
