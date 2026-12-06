import type { Integration } from "../../types/integrations";
import { CATEGORY_LABEL, METHOD_LABEL } from "../../data/integrations";
import { AvailabilityPill, Bullets, KV, Sources } from "../shared/ui";

export function IntegrationDetail({ i }: { i: Integration }) {
  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4"><AvailabilityPill a={i.availability} /><span className="chip">{CATEGORY_LABEL[i.category]}</span>{i.methods.map((m) => <span key={m} className="chip">{METHOD_LABEL[m]}</span>)}</div>
      <p className="text-sm text-[#dfe3f3] leading-relaxed mb-3">{i.summary}</p>
      <KV k="Integration method">{i.integration}</KV>
      <KV k="Data categories"><Bullets items={i.data} /></KV>
      <KV k="Authentication">{i.auth}</KV>
      <KV k="API availability">{i.apiAvailability}</KV>
      <KV k="Canadian availability">{i.canada}</KV>
      <KV k="Commercial access">{i.commercial}</KV>
      <KV k="Implementation status">{i.status}</KV>
      <KV k="Dependencies"><Bullets items={i.dependencies} /></KV>
      <KV k="Known limitations"><Bullets items={i.limitations} /></KV>
      <KV k="Sources"><Sources items={i.sources} checked={i.checked} /></KV>
    </div>
  );
}
