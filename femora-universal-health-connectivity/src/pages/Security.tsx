import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, FileLock2, KeyRound, Lock, ShieldCheck, Trash2, X } from "lucide-react";
import { Bullets, Card, DemoBadge, KV, Notice, PageHeader, Sources } from "../components/shared/ui";
import { canRead, decide, initialConsent, SCOPES, type ConsentState, type Scope } from "../services/consentService";
import { useReduced } from "../hooks/useReducedMotion";

export const CONTROLS = [
  { t: "OAuth 2.0 / OpenID Connect with PKCE", d: "Vendor sign-in happens on the vendor's page; FEMORA never sees her vendor password." },
  { t: "Granular consent per data type", d: "Separate scopes for wearables, cycle, hospital records, labs, Muse and research." },
  { t: "Consent revocation", d: "Revoking stops future reads at once and starts deletion of data obtained under that scope." },
  { t: "Encryption in transit", d: "TLS 1.2+ for every connection, including app → API and API → vendor." },
  { t: "Encryption at rest", d: "Database, backups and object storage encrypted with keys in a managed key service." },
  { t: "Server-side token storage", d: "Vendor refresh tokens encrypted server-side, rotated, never stored in the browser or app logs." },
  { t: "Secrets management", d: "API keys and model keys live in a secrets manager; none in front-end code or Pages artifacts." },
  { t: "Role-based access, least privilege", d: "Staff access is role-scoped, time-bound and approved; production data access is logged." },
  { t: "Audit logging", d: "Every read, write, consent change and admin action recorded in an append-only log." },
  { t: "Data minimisation", d: "Only data types needed for a stated feature are requested; identity fields kept out of analytics." },
  { t: "Provenance on every record", d: "Source, retrieval time, transformation and consent scope travel with each value." },
  { t: "Retention and deletion", d: "Defined retention per data type; account deletion removes data within a documented period." },
  { t: "Canadian data residency option", d: "Hosting in a Canadian cloud region; sub-processors and cross-border transfers disclosed." },
  { t: "Incident and breach response", d: "Documented plan, including notification duties under PHIPA/PIPEDA and other applicable laws." },
];

const REGS = [
  { n: "PIPEDA (federal, Canada)", a: "Applies to private-sector organizations collecting personal information in commercial activity, subject to provincial laws deemed substantially similar.", s: { label: "Office of the Privacy Commissioner: PIPEDA", url: "https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/" } },
  { n: "PHIPA (Ontario)", a: "Governs personal health information held by health information custodians and their agents in Ontario. Whether it applies depends on FEMORA's role (e.g. agent or electronic service provider to a custodian).", s: { label: "Ontario e-Laws: Personal Health Information Protection Act, 2004", url: "https://www.ontario.ca/laws/statute/04p03" } },
  { n: "GDPR (EU/EEA)", a: "Applies if FEMORA offers services to people in the EU/EEA. Health data is a special category requiring explicit consent or another Article 9 condition.", s: { label: "EUR-Lex: GDPR", url: "https://eur-lex.europa.eu/eli/reg/2016/679/oj" } },
  { n: "HIPAA (United States)", a: "Applies to covered entities and their business associates. A direct-to-consumer app is often not covered unless it works on behalf of a covered entity; legal advice is needed to determine applicability.", s: { label: "eCFR: 45 CFR Parts 160–164 (HIPAA rules)", url: "https://www.ecfr.gov/current/title-45/subtitle-A/subchapter-C" } },
];

function ConsentSim() {
  const reduce = useReduced();
  const [s, setS] = useState<ConsentState>(initialConsent);
  const [flash, setFlash] = useState<Scope | null>(null);
  const set = (id: Scope, d: "granted" | "denied" | "revoked") => { setS((x) => decide(x, id, d)); if (d === "revoked") { setFlash(id); setTimeout(() => setFlash(null), reduce ? 50 : 1400); } };
  return (
    <div className="grid lg:grid-cols-[1.4fr_1fr] gap-5">
      <Card title="Consent screen (simulation)" icon={<FileLock2 size={16} className="text-lav" />}>
        <ul className="space-y-2">{SCOPES.map((sc) => { const d = s.decisions[sc.id]; return (
          <li key={sc.id} className="relative glass p-3 overflow-hidden">
            <AnimatePresence>{flash === sc.id && !reduce && <motion.div className="absolute inset-0 bg-rose/20" initial={{ x: "-100%" }} animate={{ x: "100%" }} exit={{ opacity: 0 }} transition={{ duration: 1.2 }} aria-hidden />}</AnimatePresence>
            <div className="relative flex flex-wrap items-center justify-between gap-2">
              <div><div className="text-sm text-white font-semibold">{sc.label}</div><div className="text-xs text-off">{sc.why} · <span className="font-mono">{sc.id}</span></div></div>
              <div className="flex gap-1.5 items-center">
                <span className={`chip ${d === "granted" ? "!text-good" : d === "revoked" ? "!text-rose" : d === "denied" ? "!text-off" : ""}`} aria-live="polite">{d}</span>
                {d === "granted" ? <button className="btn !py-1 !px-2.5 !text-xs" onClick={() => set(sc.id, "revoked")}><Trash2 size={12} />Revoke</button> : <>
                  <button className="btn !py-1 !px-2.5 !text-xs" onClick={() => set(sc.id, "granted")} aria-label={`Allow ${sc.label}`}><Check size={12} />Allow</button>
                  {d === "pending" && <button className="btn !py-1 !px-2.5 !text-xs" onClick={() => set(sc.id, "denied")} aria-label={`Don't allow ${sc.label}`}><X size={12} />Don't allow</button>}</>}
              </div>
            </div>
          </li>); })}</ul>
        <button className="btn mt-3" onClick={() => setS(initialConsent())}>Reset simulation</button>
      </Card>
      <div className="space-y-5">
        <Card title="Effect right now">
          <KV k="Muse may read wearables">{canRead(s, "wearables:read", true) ? "Yes" : "No"}</KV>
          <KV k="Muse may read labs">{canRead(s, "labs:read", true) ? "Yes" : "No"}</KV>
          <KV k="Deletion queued for">{s.purged.length ? s.purged.join(", ") : "Nothing"}</KV>
        </Card>
        <Card title="Consent audit log"><div className="code h-40 overflow-y-auto scroll-thin !whitespace-normal" role="log">{s.log.length ? s.log.map((e, k) => <div key={k}><span className="text-off">{e.at.slice(11, 19)}Z</span> <span className="text-lav">{e.scope}</span> {e.decision}</div>) : <span className="text-off">No decisions yet.</span>}</div></Card>
      </div>
    </div>
  );
}

export default function Security() {
  const reduce = useReduced();
  return (
    <div>
      <PageHeader eyebrow="Security & privacy" title="Consent first, at every layer" lead="Fourteen controls for the production design, an interactive consent simulation, the regulations that may apply, and where FEMORA sits between a wellness product and a medical device.">
        <DemoBadge text="Design and simulation, not a security certification" />
      </PageHeader>
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3 mb-8">
        {CONTROLS.map((c, k) => (
          <motion.div key={c.t} className="glass p-4" initial={reduce ? false : { opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: (k % 6) * 0.05 }}>
            <div className="flex items-center gap-2 text-white font-semibold text-sm">{k < 5 ? <KeyRound size={15} className="text-lav" /> : k < 10 ? <Lock size={15} className="text-champ" /> : <ShieldCheck size={15} className="text-good" />}<span className="text-off font-mono text-xs">{String(k + 1).padStart(2, "0")}</span>{c.t}</div>
            <p className="text-xs text-mist mt-2 leading-relaxed">{c.d}</p>
          </motion.div>))}
      </div>
      <h2 className="font-display text-2xl text-white mb-4">Consent and revocation</h2>
      <ConsentSim />

      <h2 className="font-display text-2xl text-white mt-10 mb-4">Regulations that may apply</h2>
      <div className="grid md:grid-cols-2 gap-5">{REGS.map((r) => <Card key={r.n} title={r.n}><p className="text-sm text-[#d7dbee]">{r.a}</p><div className="mt-3"><Sources items={[r.s]} /></div></Card>)}</div>

      <h2 className="font-display text-2xl text-white mt-10 mb-4">Wellness product or medical device?</h2>
      <div className="grid md:grid-cols-2 gap-5">
        <Card title="Stays on the wellness side if FEMORA…"><Bullets items={["Describes trends relative to her own baseline", "Explains data and suggests questions for a clinician", "Doesn't diagnose, screen for, or recommend treatment of a disease", "Doesn't present a forecast as contraception or fertility confirmation"]} /></Card>
        <Card title="May become regulated software if FEMORA…"><Bullets items={["Claims to detect or diagnose a condition (e.g. 'you have perimenopause')", "Recommends medication or dosing", "Is marketed for contraception", "Triages clinically on behalf of a clinician"]} /></Card>
      </div>
      <div className="mt-5"><Notice tone="warn">Classification depends on intended use and claims. Before launch, obtain regulatory advice on Health Canada's medical device rules (and FDA/EU MDR if selling there). This page isn't legal advice. <Sources items={[{ label: "Health Canada: Software as a Medical Device guidance", url: "https://www.canada.ca/en/health-canada/services/drugs-health-products/medical-devices/application-information/guidance-documents/software-medical-device-guidance-document.html" }]} /></Notice></div>
    </div>
  );
}
