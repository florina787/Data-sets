import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, CheckCircle2, CircleAlert, XCircle } from "lucide-react";
import { Card, DemoBadge, KV, Notice, PageHeader } from "../components/shared/ui";
import { EXAMPLES } from "../data/fhirExamples";
import { normalize } from "../services/normalizationService";
import { provenanceFor } from "../services/provenanceService";
import { PROVENANCE_LABEL } from "../types/clinical";
import { useReduced } from "../hooks/useReducedMotion";

const STATUS_STYLE = { verified: "!text-good !border-good/40", proposed: "!text-warn !border-warn/40", "source-retained": "!text-lav !border-lav/40", unmapped: "!text-off !border-off/40" } as const;

function SchemaFunnel() {
  const reduce = useReduced();
  const srcs = ["Apple format", "Samsung / Health Connect", "Google Health format", "Garmin format", "Oura format", "FHIR R4 (hospital, lab)"];
  return (
    <svg viewBox="0 0 760 300" className="w-full h-auto" role="img" aria-label="Six source formats converge into the FEMORA standard schema">
      {srcs.map((s, k) => { const y = 25 + k * 50; const id = `fn${k}`; return (<g key={s}>
        <rect x="8" y={y - 16} width="200" height="32" rx="16" fill="#0e1530" stroke="#c9b8f5" strokeOpacity=".5" />
        <text x="108" y={y + 4} textAnchor="middle" fill="#ece6ff" fontSize="12">{s}</text>
        <path id={id} d={`M208,${y} C370,${y} 380,150 520,150`} fill="none" stroke="#c9b8f5" strokeOpacity=".3" className={reduce ? "" : "anim-dash"} />
        {!reduce && <circle r="3.2" fill="#e8d5b0"><animateMotion dur={`${2 + k * 0.25}s`} repeatCount="indefinite"><mpath href={`#${id}`} /></animateMotion></circle>}
      </g>); })}
      <rect x="520" y="105" width="230" height="90" rx="18" fill="url(#fng)" stroke="#e8d5b0" />
      <defs><linearGradient id="fng" x1="0" x2="1"><stop offset="0" stopColor="#2a2550" /><stop offset="1" stopColor="#3b2740" /></linearGradient></defs>
      <text x="635" y="143" textAnchor="middle" fill="#fff" fontSize="15" fontWeight="700" letterSpacing="1">FEMORA STANDARD</text>
      <text x="635" y="165" textAnchor="middle" fill="#e8d5b0" fontSize="12">canonical record + provenance</text>
    </svg>
  );
}

export default function Normalization() {
  const reduce = useReduced();
  const [id, setId] = useState(EXAMPLES[0].id);
  const ex = EXAMPLES.find((e) => e.id === id)!;
  const n = useMemo(() => normalize(ex), [ex]);
  const prov = n.canonical ? provenanceFor(`fem-${ex.id}`, ex.sourceSystem, n.canonical.source_record_id, n.canonical.measurement_type, ex.resourceType.startsWith("HK") || ex.source !== "hospital_fhir" ? "wearables:read" : "clinical:read") : null;
  const clinical = (e: (typeof EXAMPLES)[number]) => e.source === "hospital_fhir" || e.source === "lab_upload";
  const groups = [["Wearables & devices", EXAMPLES.filter((e) => !clinical(e))], ["FHIR resources & labs", EXAMPLES.filter(clinical)]] as const;

  return (
    <div>
      <PageHeader eyebrow="Clinical data normalization" title="Every source, one canonical record"
        lead="Select a record to see how it's validated, coded and transformed. Codes are used only when verified; otherwise the record is flagged as unmapped instead of guessed. Original units, timestamps, reference ranges and source identifiers are kept.">
        <DemoBadge /><span className="chip">FHIR R4</span><span className="chip">LOINC</span><span className="chip">SNOMED CT (via terminology service)</span><span className="chip">UCUM</span><span className="chip">ISO 8601</span>
      </PageHeader>

      <Card className="mb-5" title="Why one schema"><SchemaFunnel /><p className="text-sm text-mist mt-2">Each manufacturer names, units and timestamps data differently (Apple reports HRV as SDNN, Health Connect as RMSSD). A shared schema lets baselines, cycle intelligence and Muse work on any source, while provenance keeps track of where each value came from.</p></Card>

      <div className="grid xl:grid-cols-[260px_1fr] gap-5">
        <Card title="Records">
          {groups.map(([g, list]) => (
            <div key={g} className="mb-4">
              <div className="text-[10px] uppercase tracking-[0.18em] text-off mb-2">{g}</div>
              <div className="flex flex-col gap-1" role="listbox" aria-label={g}>
                {list.map((e) => <button key={e.id} role="option" aria-selected={e.id === id} onClick={() => setId(e.id)} className={`text-left rounded-lg px-3 py-2 text-sm ${e.id === id ? "bg-lav/15 text-white border border-lav/30" : "text-mist hover:bg-white/5 border border-transparent"}`}>{e.label}<div className="text-[10px] text-off">{e.resourceType}</div></button>)}
              </div>
            </div>
          ))}
        </Card>

        <div className="space-y-5">
          <div className="grid lg:grid-cols-[1fr_auto_1fr] gap-3 items-stretch">
            <Card title="Original resource" right={<span className="chip">{ex.sourceSystem}</span>}><pre className="code max-h-[340px] scroll-thin">{JSON.stringify(ex.raw, null, 2)}</pre></Card>
            <div className="grid place-items-center py-2" aria-hidden>
              <AnimatePresence mode="wait"><motion.div key={id} initial={reduce ? false : { x: -20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.4 }} className="rounded-full p-3 bg-gradient-to-r from-lav to-rose text-[#191230] rotate-90 lg:rotate-0"><ArrowRight size={22} /></motion.div></AnimatePresence>
            </div>
            <Card title="Normalized resource" right={<span className={`chip ${n.canonical ? "!text-good" : "!text-warn"}`}>{n.canonical ? "Accepted" : "Quarantined"}</span>}>
              <AnimatePresence mode="wait"><motion.pre key={id} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="code max-h-[340px] scroll-thin">{n.canonical ? JSON.stringify(n.canonical, null, 2) : "// Not accepted into the timeline.\n// Reason: a numeric result can't be used without its unit.\n// The original is held in quarantine for review."}</motion.pre></AnimatePresence>
            </Card>
          </div>
          <div className="grid lg:grid-cols-3 gap-5">
            <Card title="Terminology mapping">
              <span className={`chip ${STATUS_STYLE[n.mapping.status]}`}>{n.mapping.status === "source-retained" ? "Source code retained" : n.mapping.status[0].toUpperCase() + n.mapping.status.slice(1)}</span>
              {n.mapping.code && <div className="mt-3 font-mono text-xs text-white">{n.mapping.system?.replace("http://", "")} | {n.mapping.code}</div>}
              {n.mapping.display && <div className="text-xs text-mist mt-1">{n.mapping.display}</div>}
              <p className="text-xs text-mist mt-3 leading-relaxed">{n.mapping.note}</p>
              <div className="mt-3 text-[11px] text-off">Mapping confidence: <span className="text-white">{n.mappingConfidence}</span></div>
            </Card>
            <Card title="Validation">
              <ul className="space-y-2">{n.checks.map((c) => <li key={c.check} className="flex gap-2 text-sm">{c.ok ? <CheckCircle2 size={16} className="text-good shrink-0 mt-0.5" /> : c.check === "Terminology" ? <CircleAlert size={16} className="text-warn shrink-0 mt-0.5" /> : <XCircle size={16} className="text-rose shrink-0 mt-0.5" />}<div><div className="text-white">{c.check}</div><div className="text-xs text-mist">{c.note}</div></div></li>)}</ul>
              <div className="mt-3 text-xs text-mist">Data quality: <span className="text-white font-semibold">{n.quality}</span></div>
            </Card>
            <Card title="Provenance">
              {prov ? (<div className="text-xs">
                <KV k="Source system">{prov.source}</KV><KV k="Source record ID"><span className="font-mono">{prov.sourceRecordId}</span></KV>
                <KV k="Kind of data">{PROVENANCE_LABEL[prov.kind]}</KV><KV k="Consent scope"><span className="font-mono">{prov.consentScope}</span></KV>
                <KV k="Retrieved">{prov.retrievedAt}</KV><KV k="Transformed by">{prov.transformedBy}</KV>
              </div>) : <p className="text-sm text-mist">No provenance record: the record was quarantined before entering the timeline.</p>}
            </Card>
          </div>
          <Card title="Transformation steps"><ol className="space-y-1.5 text-sm text-[#d7dbee] list-decimal pl-5">{n.transform.map((t) => <li key={t}>{t}</li>)}</ol></Card>
          <Notice>LOINC codes shown as verified were checked against the U.S. National Library of Medicine's LOINC lookup on 6 December 2026. SNOMED CT and drug terminologies require a licensed terminology service in production; this demonstration doesn't invent those codes.</Notice>
        </div>
      </div>
    </div>
  );
}
