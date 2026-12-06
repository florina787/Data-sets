import { Check } from "lucide-react";
import { Card, Notice, PageHeader } from "../components/shared/ui";

export const POINTS = [
  "Women's health data already exists in phones, wearables, hospitals and labs; it's fragmented, not missing.",
  "FEMORA connects to it instead of building hardware.",
  "Apple Health and Android Health Connect give the widest wearable reach on day one, including data from many third-party devices.",
  "Oura, Google Health API (Fitbit data) and WHOOP offer OAuth APIs; Garmin and Samsung require partner approval.",
  "Canadian hospital records are the hardest part: start with patient-uploaded records and Apple Health Records, then partners.",
  "Every value is normalized to one schema with provenance; unverified codes are flagged, never guessed.",
  "Intelligence compares each woman with her own baseline and reports associations, not causes.",
  "Muse explains with visible evidence and suggests questions for a clinician; it doesn't diagnose.",
  "Privacy is designed for PIPEDA and PHIPA from the start, with granular, revocable consent.",
  "A lean MVP can start at near-zero cash cost; the main costs are people, cloud usage and quotes still to obtain.",
];

const OPTIONS = [
  { name: "Lean MVP", scope: "Apple Health + Health Connect, baselines, cycle forecast, Muse (server-side), closed beta in Canada", cost: "Low cash: verified store fees + small hosting; founder and AI-assisted build", time: "≈ 6 months (estimate)", fit: "Validate demand and trust before spending" },
  { name: "Commercial MVP", scope: "Lean MVP + Oura, Google Health API, lab uploads, monthly report, security assessment, public launch", cost: "Moderate: contract engineering, assessment and legal quotes required", time: "≈ 6–9 months (estimate)", fit: "Launch with paying users" },
  { name: "Enterprise Scale", scope: "Commercial MVP + clinical-record partners, Garmin/Samsung programmes, B2B reporting, HA cloud", cost: "High: partner contracts and compliance programme (quotes required)", time: "12+ months (estimate)", fit: "Clinics, employers and payers" },
];

const DECISIONS = ["Approve the Lean MVP scope and a Canadian hosting region", "Engage a privacy/regulatory advisor (PHIPA role, device classification)", "Apply to Garmin and Samsung developer programmes now, given approval lead times", "Choose a clinical advisor to review Muse wording", "Set the beta success criteria (retention, trust, safety findings)"];

export default function ExecutiveSummary() {
  return (
    <div>
      <PageHeader eyebrow="Executive summary" title="Connect, don't rebuild" lead="Ten points, three investment options, a recommendation and the decisions needed now." />
      <Card title="Ten points" className="mb-6"><ol className="grid md:grid-cols-2 gap-x-8 gap-y-2 text-sm text-[#d7dbee] list-decimal pl-5">{POINTS.map((p) => <li key={p}>{p}</li>)}</ol></Card>
      <div className="grid lg:grid-cols-3 gap-5 mb-6">{OPTIONS.map((o, k) => (
        <Card key={o.name} title={o.name} right={k === 0 ? <span className="chip !text-good !border-good/40">Recommended</span> : undefined} className={k === 0 ? "ring-1 ring-good/40" : ""}>
          <dl className="space-y-2 text-sm"><div><dt className="text-[11px] uppercase text-champ/80">Scope</dt><dd className="text-[#d7dbee]">{o.scope}</dd></div><div><dt className="text-[11px] uppercase text-champ/80">Cost</dt><dd className="text-[#d7dbee]">{o.cost}</dd></div><div><dt className="text-[11px] uppercase text-champ/80">Time</dt><dd className="text-[#d7dbee]">{o.time}</dd></div><div><dt className="text-[11px] uppercase text-champ/80">Best for</dt><dd className="text-[#d7dbee]">{o.fit}</dd></div></dl>
        </Card>))}</div>
      <div className="grid lg:grid-cols-2 gap-5">
        <Card title="Recommendation"><p className="text-sm text-[#d7dbee] leading-relaxed">Start with the <strong className="text-white">Lean MVP</strong>. It uses the two platforms with the broadest reach and no partner fees, keeps cash spend near zero, and produces the evidence (engagement, trust, safety) needed before committing to partner contracts. Design the backend so the Commercial MVP is an extension, not a rewrite.</p></Card>
        <Card title="Decisions needed"><ul className="space-y-2 text-sm">{DECISIONS.map((d) => <li key={d} className="flex gap-2 text-[#d7dbee]"><Check size={15} className="text-good shrink-0 mt-0.5" />{d}</li>)}</ul></Card>
      </div>
      <div className="mt-5"><Notice>Time and cost figures are estimates for planning. Partner, legal and assessment costs require quotes.</Notice></div>
    </div>
  );
}
