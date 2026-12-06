import { ShieldCheck } from "lucide-react";
import { Card, Notice, PageHeader } from "../components/shared/ui";
const CONTROLS: [string, string][] = [
  ["Identity & authentication", "Managed OIDC provider; MFA for staff; the backend derives the user ID from the verified token, never from the request body."],
  ["Authorisation", "Per-user row-level access checks in the API; least-privilege service accounts."],
  ["Consent management", "Per data type and per purpose (care, research, hosted AI), versioned and revocable; checked on every read."],
  ["Encryption in transit", "TLS 1.2+ everywhere, including internal service calls."],
  ["Encryption at rest", "Provider-managed keys by default; customer-managed keys at enterprise stage."],
  ["Secrets management", "Secret Manager / Secrets Manager; nothing in code, frontend variables, browser storage or Pages artefacts."],
  ["Audit logging", "Append-only record of who accessed which record and why; no health text in application logs."],
  ["Data minimisation", "Context assembly sends only what a question needs; analytics use de-identified aggregates."],
  ["Data separation", "Population research, evidence, individual records, device data and AI outputs stay in separate stores."],
  ["Data residency", "Canadian regions for identifiable data; check every managed service's regional availability."],
  ["Retention & deletion", "Documented retention per data class; user-initiated export and deletion, including backups on rotation."],
  ["Backups & DR", "Automated encrypted backups, point-in-time recovery, restore tested on a schedule."],
  ["AI safety", "Deterministic safety rules before any model; outputs labelled AI-generated; no diagnosis; urgent symptoms escalate."],
  ["Vendor & model review", "Licence, data-processing terms and residency reviewed before any hosted model or dataset is used."],
  ["Incident response", "Breach runbook, notification duties, contact list and post-incident review."],
];
export default function Security() {
  return (
    <div>
      <PageHeader eyebrow="Security & governance" title="Fifteen controls, added as the platform grows" lead="The prototype uses synthetic data only. Every control below must be in place before real, identifiable health information is stored." />
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">{CONTROLS.map(([t, d], k) => <Card key={t} title={`${k + 1}. ${t}`} icon={<ShieldCheck size={16} className="text-teal" />}><p className="text-sm text-[#d7dbee]">{d}</p></Card>)}</div>
      <div className="mt-5 space-y-3"><Notice tone="warn">Whether PHIPA (Ontario), PIPEDA or other provincial health-privacy laws apply to FEMORA depends on how it operates and who it serves. That needs a legal assessment. This site does not claim that FEMORA is compliant with any law or standard, or clinically validated.</Notice>
        <Notice>Never upload identifiable FEMORA user data to public repositories or Hugging Face Spaces, and never train models on identifiable patient information.</Notice></div>
    </div>
  );
}
