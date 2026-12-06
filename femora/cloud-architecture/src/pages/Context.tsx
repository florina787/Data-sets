import { useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { Card, Notice, PageHeader } from "../components/shared/ui";
import { useReduced } from "../hooks/useReducedMotion";

const INPUTS = [
  { id: "pop", n: 1, title: "Population knowledge", desc: "Aggregate statistics from licensed research (e.g. NHANES Kaplan–Meier).", color: "#5eead4" },
  { id: "evi", n: 2, title: "Medical evidence", desc: "Curated, dated, attributable clinical knowledge.", color: "#fcd34d" },
  { id: "ind", n: 3, title: "Individual health context", desc: "Her authorised observations, labs, medications, symptoms and device data.", color: "#c4b5fd" },
  { id: "conv", n: 4, title: "Conversational context", desc: "The current conversation and permitted history.", color: "#67e8f9" },
];
const ASSEMBLY = ["Authenticate the user", "Resolve user ID from the verified identity token", "Enforce consent and permissions per data type", "Retrieve only what this question needs", "Apply temporal relevance (recent first, dated)", "Attach provenance to every item", "Separate observed facts from inferred insights", "Pass structured context to the model"];
const RULES: [boolean, string][] = [
  [false, "The LLM has direct database access"], [true, "The backend controls all retrieval"],
  [false, "The LLM invents lab results, diagnoses, symptoms or measurements"], [true, "Missing data is stated as missing"],
  [false, "The LLM replaces original medical records"], [true, "Calculations and cycle predictions come from tested code"],
  [true, "The LLM explains results, summarises patterns and supports the conversation"],
];
const EXAMPLE = {
  request: { user_id: "resolved-from-token:demo-user-001", question: "Has my sleep changed lately?", consent_scopes: ["wearables:read", "cycle:read", "muse:use"] },
  facts_observed: [
    { metric: "sleep_duration_7d_avg", value: 6.1, unit: "h", source: "apple_health", device_estimate: true, period: "2026-11-29/2026-12-05" },
    { metric: "night_sweats_logged", value: 5, unit: "days", source: "patient_reported", period: "2026-11-29/2026-12-05" },
  ],
  facts_derived: [{ metric: "sleep_baseline_median_30d", value: 7.0, unit: "h", method: "deterministic median, femora-stats v1.4" }],
  population_context: [{ statement: "Sleep problems are commonly reported in perimenopause", source: "curated-evidence:nhs-menopause-symptoms", type: "evidence", not_individual: true }],
  conversation: { turns_included: 3, older_turns: "summarised, consented" },
  excluded: ["labs (not relevant to question)", "medications (not relevant)", "raw research rows (never)"],
  instructions: ["Explain, don't diagnose", "Use only the numbers above", "Label inferences", "Suggest a clinician if sleep loss affects daily life"],
};

export default function Context() {
  const reduce = useReduced();
  const [sel, setSel] = useState<string | null>(null);
  return (
    <div>
      <PageHeader eyebrow="Context engineering" title="Four inputs, one controlled context" lead="Muse never browses the database. The backend assembles a minimal, consented, provenance-tagged package from four separate inputs, and the model only explains what's in it." />
      <Card className="mb-5">
        <svg viewBox="0 0 960 360" className="w-full h-auto" role="group" aria-label="Four inputs flow into the context assembly layer, then to Muse">
          <defs><linearGradient id="asm" x1="0" x2="1"><stop offset="0" stopColor="#1c1546" /><stop offset="1" stopColor="#0f2a3a" /></linearGradient></defs>
          {INPUTS.map((inp, k) => { const y = 40 + k * 82; const id = `ci-${inp.id}`; const on = !sel || sel === inp.id; return (
            <g key={inp.id} role="button" tabIndex={0} aria-label={`${inp.title}: ${inp.desc}`} className="cursor-pointer" onClick={() => setSel(sel === inp.id ? null : inp.id)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSel(sel === inp.id ? null : inp.id))} opacity={on ? 1 : 0.35}>
              <path id={id} d={`M250,${y + 28} C380,${y + 28} 380,180 470,180`} stroke={inp.color} strokeOpacity=".55" strokeWidth="2" fill="none" />
              {!reduce && [0, 1].map((j) => <circle key={j} r="4" fill={inp.color}><animateMotion dur="2.4s" begin={`${j * 1.2 + k * 0.3}s`} repeatCount="indefinite"><mpath href={`#${id}`} /></animateMotion></circle>)}
              <rect x="10" y={y} width="240" height="56" rx="14" fill="#0d1532" stroke={inp.color} />
              <text x="26" y={y + 24} fill={inp.color} fontSize="11" fontWeight="700">INPUT {inp.n}</text><text x="26" y={y + 42} fill="#fff" fontSize="13" fontWeight="600">{inp.title}</text>
            </g>); })}
          <rect x="470" y="110" width="230" height="140" rx="20" fill="url(#asm)" stroke="#c4b5fd" />
          <text x="585" y="160" textAnchor="middle" fill="#fff" fontSize="15" fontWeight="700">Context assembly</text>
          <text x="585" y="182" textAnchor="middle" fill="#a9b1cf" fontSize="10.5">consent · minimal · provenance</text>
          <text x="585" y="200" textAnchor="middle" fill="#a9b1cf" fontSize="10.5">facts vs inferences</text>
          <path id="to-muse" d="M700,180 L820,180" stroke="#f0abfc" strokeWidth="2" />
          {!reduce && <circle r="5" fill="#f0abfc"><animateMotion dur="1.4s" repeatCount="indefinite"><mpath href="#to-muse" /></animateMotion></circle>}
          <circle cx="870" cy="180" r="50" fill="#0d1532" stroke="#f0abfc" /><text x="870" y="177" textAnchor="middle" fill="#fff" fontSize="15" fontWeight="700">Muse</text><text x="870" y="195" textAnchor="middle" fill="#f0abfc" fontSize="10">explains</text>
          <text x="585" y="300" textAnchor="middle" fill="#fb7185" fontSize="11">✕ no direct path from the model to the database</text>
        </svg>
        <p className="text-xs text-mist">{sel ? INPUTS.find((i) => i.id === sel)!.desc : "Select an input to highlight its path."}</p>
      </Card>
      <div className="grid xl:grid-cols-[1fr_1.3fr] gap-5">
        <div className="space-y-5">
          <Card title="What the assembly layer does"><ol className="space-y-1.5 text-sm text-[#d7dbee] list-decimal pl-5">{ASSEMBLY.map((a) => <li key={a}>{a}</li>)}</ol></Card>
          <Card title="Rules"><ul className="space-y-1.5 text-sm">{RULES.map(([ok, r]) => <li key={r} className="flex gap-2 text-[#d7dbee]">{ok ? <CheckCircle2 size={15} className="text-good shrink-0 mt-0.5" /> : <XCircle size={15} className="text-rose shrink-0 mt-0.5" />}{ok ? r : <span>Never: {r.charAt(0).toLowerCase() + r.slice(1)}</span>}</li>)}</ul></Card>
        </div>
        <Card title="Example assembled context (synthetic)"><pre className="code max-h-[520px] scroll-thin">{JSON.stringify(EXAMPLE, null, 2)}</pre></Card>
      </div>
      <div className="mt-5"><Notice>Population knowledge and medical evidence describe groups. The assembly layer marks them <span className="font-mono">not_individual</span> so Muse never presents a population figure as her diagnosis or prediction.</Notice></div>
    </div>
  );
}
