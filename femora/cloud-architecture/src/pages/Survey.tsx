import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CheckCircle2, CircleAlert, FileSpreadsheet, Upload, XCircle } from "lucide-react";
import { Card, KV, Notice, PageHeader, Tabs } from "../components/shared/ui";
import { analyse, COLUMNS, fromCsv, inspect, prepare, syntheticSurvey, toCsv, type Row } from "../logic/research";
import { SCALING } from "../data/config";

type Fmt = "CSV" | "XLSX" | "JSON" | "Parquet";
type Step = "upload" | "inspect" | "govern" | "prepare" | "analyse" | "knowledge";
const STEPS: { id: Step; label: string }[] = [{ id: "upload", label: "1 · Upload" }, { id: "inspect", label: "2 · Inspect" }, { id: "govern", label: "3 · Governance" }, { id: "prepare", label: "4 · Prepare" }, { id: "analyse", label: "5 · Analyse" }, { id: "knowledge", label: "6 · Knowledge" }];
const TT = { contentStyle: { background: "#0d1532", border: "1px solid rgba(196,181,253,.3)", borderRadius: 12, fontSize: 12 } };
const AX = { stroke: "#8b93b0", fontSize: 11 };

const GOVERNANCE = [
  { source: "Synthetic sample (this page)", licence: "Generated for this demo", consent: "Not applicable: no real people", use: "Demonstration only", commercial: "Yes", deid: "No real identities", ethics: "None needed", ok: "ok" },
  { source: "CDC NHANES 2013–2018", licence: "Public domain (U.S. government work)", consent: "Collected by CDC under its own consent process", use: "Population statistics; FEMORA's current models", commercial: "Generally permitted; follow NCHS data-use restrictions (no re-identification)", deid: "Public-use files are de-identified by NCHS", ethics: "Review whether institutional ethics review is needed for the intended use", ok: "ok" },
  { source: "SWAN", licence: "Data-use terms (public-use and restricted files)", consent: "Original study consent", use: "Research under the agreement", commercial: "Not assumed: confirm in the agreement", deid: "Per release", ethics: "Likely required", ok: "review" },
  { source: "WHI (via BioLINCC)", licence: "Data-use agreement", consent: "Original study consent", use: "Approved research only", commercial: "Not assumed: restricted", deid: "Per release", ethics: "Required", ok: "review" },
  { source: "Any 'free download' dataset", licence: "Check the licence file", consent: "Unknown until checked", use: "Unknown", commercial: "A public download is NOT automatically licensed for commercial AI training", deid: "Check", ethics: "Check", ok: "block" },
];

export default function Survey() {
  const [step, setStep] = useState<Step>("upload");
  const [fmt, setFmt] = useState<Fmt>("CSV");
  const [loaded, setLoaded] = useState(false);
  const raw = useMemo<Row[]>(() => fromCsv(toCsv(syntheticSurvey())), []);
  const ins = useMemo(() => inspect(raw), [raw]);
  const prep = useMemo(() => prepare(raw), [raw]);
  const res = useMemo(() => analyse(prep), [prep]);
  const preview = fmt === "JSON" ? JSON.stringify(raw.slice(0, 2), null, 2) : toCsv(raw.slice(0, 5));
  const metrics = SCALING.research;

  return (
    <div>
      <PageHeader eyebrow="Survey intelligence" title="From a research file to population knowledge" lead="A six-step pipeline on a synthetic survey file: inspection, governance, preparation, deterministic analysis, and knowledge outputs. Associations are reported as associations, never as causes.">
        <span className="chip !text-good">Synthetic sample: {raw.length} rows</span>
      </PageHeader>
      <Card className="mb-5" title="FEMORA's real research dataset">
        <p className="text-sm text-[#d7dbee]">The "≈10,375 women" figure is the number of women in the CDC <strong className="text-white">NHANES</strong> 2013–2018 reproductive-health files that FEMORA's model scripts download ({metrics.womenInSourceFiles.toLocaleString("en-CA")} women; analysis cohort {metrics.analysisCohort.toLocaleString("en-CA")} aged 20–64 with known natural-menopause status). Licence: {metrics.licence}. Raw files are downloaded by script and never committed or published; this page uses a synthetic stand-in.</p>
      </Card>
      <div className="mb-5"><Tabs value={step} onChange={setStep} items={STEPS} label="Pipeline step" /></div>

      {step === "upload" && <div className="grid lg:grid-cols-2 gap-5">
        <Card title="Simulated upload" icon={<Upload size={16} className="text-cyan" />}>
          <p className="text-sm text-mist mb-3">The public site accepts synthetic sample files only. Choose a format to simulate:</p>
          <div className="flex gap-2 flex-wrap mb-4" role="radiogroup" aria-label="File format">{(["CSV", "XLSX", "JSON", "Parquet"] as Fmt[]).map((f) => <button key={f} role="radio" aria-checked={fmt === f} className={`chip cursor-pointer ${fmt === f ? "!bg-cyan/20 !text-white !border-cyan/50" : ""}`} onClick={() => { setFmt(f); setLoaded(false); }}>{f}</button>)}</div>
          <button className="btn btn-primary" onClick={() => setLoaded(true)}><FileSpreadsheet size={15} />Load synthetic_menopause_survey.{fmt.toLowerCase()}</button>
          {loaded && <div className="mt-4 text-sm"><KV k="File">synthetic_menopause_survey.{fmt.toLowerCase()} · {raw.length} rows · {COLUMNS.length} columns</KV>
            <KV k="Parser">{fmt === "CSV" || fmt === "JSON" ? "Parsed in your browser" : `In production: ${fmt === "XLSX" ? "openpyxl via pandas" : "pyarrow"} on the backend. Simulated here from the same synthetic rows.`}</KV>
            <button className="btn mt-3" onClick={() => setStep("inspect")}>Inspect the dataset →</button></div>}
        </Card>
        <Card title="Preview">{loaded ? <pre className="code max-h-72 scroll-thin">{fmt === "XLSX" || fmt === "Parquet" ? `// ${fmt} is binary; showing the parsed table\n${preview}` : preview}</pre> : <p className="text-sm text-mist">Load a file to preview it.</p>}</Card>
      </div>}

      {step === "inspect" && <div className="space-y-5">
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">{[["Rows", ins.rows], ["Columns", ins.columns], ["Duplicate rows", ins.duplicates], ["Outliers flagged", ins.outliers.length], ["Data quality score", `${ins.quality}/100`]].map(([k, v]) => <Card key={k}><div className="text-[11px] uppercase text-cyan/80">{k}</div><div className="font-display text-3xl text-white">{v}</div></Card>)}</div>
        <div className="grid lg:grid-cols-2 gap-5">
          <Card title="Variable dictionary, types and missing values"><div className="overflow-x-auto scroll-thin"><table className="table"><thead><tr><th>Variable</th><th>Type</th><th>Missing</th><th>Meaning</th></tr></thead><tbody>
            {COLUMNS.map((c) => <tr key={c}><td className="font-mono text-xs text-white">{c}</td><td>{ins.types[c]}</td><td className={ins.missing[c] ? "text-warn" : ""}>{ins.missing[c]} ({((ins.missing[c] / ins.rows) * 100).toFixed(1)}%)</td><td className="text-xs">{({ participant_id: "Pseudonymous row ID", age: "Age in years", menopause_stage: "Self-reported stage", hot_flushes: "Severity 0–3", night_sweats: "Severity 0–3", sleep_hours: "Usual sleep per night", low_mood: "Severity 0–3", bmi: "Body-mass index", smoker: "Current smoker", survey_date: "Date of response" } as Record<string, string>)[c]}</td></tr>)}</tbody></table></div></Card>
          <Card title="Outliers"><ul className="space-y-1.5 text-sm">{ins.outliers.map((o) => <li key={o.id + o.column} className="flex gap-2"><CircleAlert size={15} className="text-warn shrink-0 mt-0.5" /><span><span className="font-mono text-white">{o.id}</span> {o.column} = {o.value}: {o.reason}</span></li>)}</ul>
            <div className="mt-4 text-sm text-white font-semibold">Inconsistent category labels</div><div className="flex flex-wrap gap-1.5 mt-2">{Object.entries(ins.categories.menopause_stage).map(([k, n]) => <span key={k} className="chip">{k}: {n}</span>)}</div></Card>
        </div>
        <Card title="Distribution: age">
          <div className="h-48" role="img" aria-label="Age distribution histogram"><ResponsiveContainer width="100%" height="100%"><BarChart data={[38, 42, 46, 50, 54, 58].map((a) => ({ band: `${a}–${a + 3}`, n: raw.filter((r) => r.age !== null && r.age >= a && r.age < a + 4).length }))}>
            <CartesianGrid stroke="rgba(255,255,255,.05)" /><XAxis dataKey="band" {...AX} /><YAxis {...AX} /><Tooltip {...TT} /><Bar dataKey="n" fill="#c4b5fd" isAnimationActive={false} radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
        </Card>
      </div>}

      {step === "govern" && <Card title="Governance checks before any use">
        <div className="overflow-x-auto scroll-thin"><table className="table"><thead><tr><th>Source</th><th>Licence</th><th>Consent</th><th>Permitted use</th><th>Commercial use</th><th>De-identification</th><th>Ethics</th><th>Status</th></tr></thead><tbody>
          {GOVERNANCE.map((g) => <tr key={g.source}><td className="text-white">{g.source}</td><td>{g.licence}</td><td>{g.consent}</td><td>{g.use}</td><td>{g.commercial}</td><td>{g.deid}</td><td>{g.ethics}</td><td>{g.ok === "ok" ? <CheckCircle2 size={16} className="text-good" aria-label="Cleared" /> : g.ok === "review" ? <CircleAlert size={16} className="text-warn" aria-label="Review needed" /> : <XCircle size={16} className="text-rose" aria-label="Blocked until checked" />}</td></tr>)}</tbody></table></div>
        <p className="text-xs text-off mt-3">Sensitive-information scan: the synthetic file has no names, addresses or exact birth dates. Real files are scanned for direct identifiers before loading.</p>
      </Card>}

      {step === "prepare" && <Card title="Preparation log (reproducible, versioned)">
        <ol className="space-y-2">{prep.log.map((l, k) => <li key={l.step} className="glass p-3 flex flex-wrap justify-between gap-2"><div><div className="text-white font-semibold text-sm">{k + 1}. {l.step}</div><div className="text-xs text-mist">{l.detail}</div></div><span className="chip">{l.affected} rows</span></li>)}</ol>
        <p className="text-xs text-off mt-3">{prep.rows.length} rows after preparation. Flags travel with each row so every change can be audited.</p>
      </Card>}

      {step === "analyse" && <div className="space-y-5">
        <div className="grid lg:grid-cols-2 gap-5">
          <Card title="Moderate-to-severe symptoms by stage (%)">
            <div className="h-60" role="img" aria-label="Share of women with moderate or severe symptoms by menopause stage"><ResponsiveContainer width="100%" height="100%"><BarChart data={["pre", "peri", "post"].map((s, i) => ({ stage: s, ...Object.fromEntries(res.prevalence.map((p) => [p.symptom.replace("_", " "), p.byStage[i].pct])) }))}>
              <CartesianGrid stroke="rgba(255,255,255,.05)" /><XAxis dataKey="stage" {...AX} /><YAxis {...AX} unit="%" /><Tooltip {...TT} /><Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="hot flushes" fill="#f0abfc" isAnimationActive={false} /><Bar dataKey="night sweats" fill="#c4b5fd" isAnimationActive={false} /><Bar dataKey="low mood" fill="#2dd4bf" isAnimationActive={false} /></BarChart></ResponsiveContainer></div>
          </Card>
          <Card title="Mean sleep by night-sweat severity">
            <div className="h-60" role="img" aria-label="Mean sleep hours by night sweat severity"><ResponsiveContainer width="100%" height="100%"><BarChart data={res.sleepBySweats.map((s) => ({ level: `Severity ${s.level} (n=${s.n})`, mean: s.mean }))}>
              <CartesianGrid stroke="rgba(255,255,255,.05)" /><XAxis dataKey="level" {...AX} /><YAxis {...AX} domain={[5, 8]} /><Tooltip {...TT} /><Bar dataKey="mean" fill="#22d3ee" isAnimationActive={false} radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
            <p className="text-xs text-mist">Spearman correlation (night sweats vs sleep): <strong className="text-white">{res.sleepCorrelation}</strong>. An association in synthetic data; it doesn't show that night sweats cause shorter sleep.</p>
          </Card>
        </div>
        <div className="grid lg:grid-cols-2 gap-5">
          <Card title="Symptom co-occurrence">
            <p className="text-xs text-mist mb-2">Of women with moderate/severe <em>row</em> symptom, % who also report moderate/severe <em>column</em> symptom.</p>
            <table className="table"><thead><tr><th />{res.symptoms.map((s) => <th key={s}>{s.replace("_", " ")}</th>)}</tr></thead><tbody>{res.symptoms.map((a, i) => <tr key={a}><td className="text-white">{a.replace("_", " ")}</td>{res.cooc[i].map((v, j) => <td key={j} style={{ background: `rgba(34,211,238,${v / 160})` }} className="text-white">{v}%</td>)}</tr>)}</tbody></table>
          </Card>
          <Card title="Stage by age group">
            <table className="table"><thead><tr><th>Age</th><th>n</th><th>Perimenopause</th><th>Postmenopause</th></tr></thead><tbody>{res.ageGroups.map((g) => <tr key={g.group}><td className="text-white">{g.group}</td><td>{g.n}</td><td>{g.n ? Math.round((g.peri / g.n) * 100) : 0}%</td><td>{g.n ? Math.round((g.post / g.n) * 100) : 0}%</td></tr>)}</tbody></table>
            <p className="text-xs text-off mt-2">Cross-sectional synthetic data: no longitudinal pattern can be inferred.</p>
          </Card>
        </div>
      </div>}

      {step === "knowledge" && <div className="space-y-5">
        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-5">
          {[["A. Structured analytical data", "Versioned aggregate tables (prevalence by stage, age-group distributions) in the research store / BigQuery dataset.", "#5eead4"], ["B. Research summaries", "Human-reviewed summaries with method, n, confidence interval and limitations.", "#c4b5fd"], ["C. Searchable knowledge documents", "Summaries chunked into the RAG knowledge base with source and date, so Muse can cite them.", "#fcd34d"], ["D. Potential fine-tuning examples", "Only reviewed explanation examples, never raw rows. Created only if evaluation shows fine-tuning helps.", "#f0abfc"]].map(([t, d, c]) => <Card key={t} title={t}><div className="h-1 rounded-full mb-3" style={{ background: c }} /><p className="text-sm text-[#d7dbee]">{d}</p></Card>)}
        </div>
        <Card title="How the survey informs FEMORA without exposing anyone">
          <svg viewBox="0 0 900 170" className="w-full h-auto" role="img" aria-label="Individual survey rows are aggregated into statistics; only statistics reach Muse">
            {Array.from({ length: 40 }, (_, k) => <circle key={k} cx={30 + (k % 8) * 18} cy={30 + Math.floor(k / 8) * 26} r="6" fill="#5eead4" fillOpacity=".7" />)}
            <text x={95} y={165} textAnchor="middle" fill="#8b93b0" fontSize="11">Participant rows (stay in the research store)</text>
            <path d="M190,85 L330,85" stroke="#5eead4" strokeWidth="2" markerEnd="url(#ar)" /><defs><marker id="ar" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#5eead4" /></marker></defs>
            <rect x="340" y="45" width="210" height="80" rx="14" fill="#0d1532" stroke="#5eead4" /><text x="445" y="80" textAnchor="middle" fill="#fff" fontSize="13" fontWeight="700">Aggregation</text><text x="445" y="99" textAnchor="middle" fill="#5eead4" fontSize="10">cells with n &lt; 10 suppressed</text>
            <path d="M560,85 L690,85" stroke="#fcd34d" strokeWidth="2" markerEnd="url(#ar)" />
            <rect x="700" y="45" width="180" height="80" rx="14" fill="#0d1532" stroke="#fcd34d" /><text x="790" y="78" textAnchor="middle" fill="#fff" fontSize="12">"Among women aged 48,</text><text x="790" y="96" textAnchor="middle" fill="#fff" fontSize="12">about 24% …" + source</text>
          </svg>
          <p className="text-xs text-mist mt-2">The example figure is FEMORA's real NHANES result (survey-weighted Kaplan–Meier). It is a population figure, not a prediction for any individual. The LLM is never trained directly on raw survey rows.</p>
        </Card>
        <Notice>Small-cell suppression (n &lt; 10) is the demonstration rule; the production threshold should be set with privacy advice.</Notice>
      </div>}
    </div>
  );
}
