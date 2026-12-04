// Clinical Lens demonstration with a SYNTHETIC report. Extraction and validation run for real in the browser;
// upload, OCR and storage are simulated (they need the secure backend).
import { useEffect, useMemo, useState } from "react";
import { Check, FileText, Upload, X } from "lucide-react";
import { SYNTHETIC_FSH_TREND, SYNTHETIC_REPORT, collectedDate, extractResults, toDiagnosticReport, toObservation, type Extracted } from "../logic/labReport";
import { StatusBadge, Tech } from "./kit";
import { askMuse } from "./museBridge";

const STEPS = ["Upload (simulated)", "Read text (simulated OCR)", "Extract results", "Validate units and values", "She confirms each value", "Normalise to FHIR-shaped records"];

export function ClinicalLens() {
  const [step, setStep] = useState(0);
  const [hover, setHover] = useState<string | null>(null);
  const [decision, setDecision] = useState<Record<string, "confirmed" | "rejected">>({});
  const [muse, setMuse] = useState<string | null>(null);
  const rows = useMemo(() => extractResults(SYNTHETIC_REPORT), []);
  const collected = collectedDate(SYNTHETIC_REPORT);
  useEffect(() => { if (step > 0 && step < 4) { const t = setTimeout(() => setStep(step + 1), 700); return () => clearTimeout(t); } }, [step]);
  const confirmed = rows.filter((r) => decision[r.id] === "confirmed");
  const obs = confirmed.map((r) => toObservation(r, collected)).filter((o) => o !== null);
  const hl = rows.find((r) => r.id === hover);
  const before = hl ? SYNTHETIC_REPORT.slice(0, hl.span[0]) : SYNTHETIC_REPORT;
  const mid = hl ? SYNTHETIC_REPORT.slice(hl.span[0], hl.span[1]) : "";
  const after = hl ? SYNTHETIC_REPORT.slice(hl.span[1]) : "";
  const tone = (r: Extracted) => r.check === "ok" ? (r.flag === "within" ? "#9fd3b0" : "#e7cf9f") : "#e59a8f";

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center gap-3"><StatusBadge status="demonstration" /><span className="arch-mute text-sm">Synthetic report only. Never upload a real record to this public page.</span></div>
    <ol className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6" aria-label="Pipeline">
      {STEPS.map((s, i) => <li key={s} className={`arch-card p-3 text-sm ${i < step ? "" : i === step ? "ring-1 ring-[#e7cf9f]" : "opacity-50"}`}><span className="arch-gold text-xs">Step {i + 1}</span><p>{s}</p>{i < step && <Check size={14} className="text-[#9fd3b0]" aria-label="done" />}</li>)}
    </ol>
    {step === 0 && <button className="arch-chip inline-flex items-center gap-2 !px-5 !py-3 text-base" onClick={() => setStep(1)}><Upload size={18} /> Simulate uploading the synthetic report</button>}
    {step >= 4 && <div className="grid gap-6 lg:grid-cols-2">
      <figure className="arch-card overflow-x-auto p-4"><figcaption className="mb-2 flex items-center gap-2 text-sm"><FileText size={16} /> Source document (synthetic). Hover a result to see where it came from.</figcaption>
        <pre tabIndex={0} className="whitespace-pre text-[12px] leading-relaxed">{before}{hl && <mark className="rounded bg-[#e7cf9f] text-[#17140f]">{mid}</mark>}{after}</pre></figure>
      <div className="arch-card p-4">
        <h3 className="font-display text-2xl">Extracted results</h3>
        <ul className="mt-3 space-y-2">{rows.map((r) => <li key={r.id} onMouseEnter={() => setHover(r.id)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(r.id)} tabIndex={0}
          className="rounded-xl border border-[rgba(231,207,159,0.16)] p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2"><b>{r.name}</b><span>{r.value ?? "—"} {r.unit ?? <i className="text-[#e59a8f]">no unit</i>}</span>
            <span className="ml-auto flex gap-1">
              <button className="arch-chip inline-flex items-center gap-1 !py-1 disabled:cursor-not-allowed disabled:opacity-35" aria-pressed={decision[r.id] === "confirmed"} disabled={r.check !== "ok"} onClick={() => { setDecision({ ...decision, [r.id]: "confirmed" }); setStep(Math.max(step, 5)); }} aria-label={`Confirm ${r.name}`}><Check size={12} /> Confirm</button>
              <button className="arch-chip inline-flex items-center gap-1 !py-1" aria-pressed={decision[r.id] === "rejected"} onClick={() => setDecision({ ...decision, [r.id]: "rejected" })} aria-label={`Reject ${r.name}`}><X size={12} /> Reject</button></span></div>
          <p className="mt-1" style={{ color: tone(r) }}>{r.note}</p></li>)}</ul>
        <p className="arch-mute mt-3 text-xs">Results that can't be validated can't be confirmed: Muse never fills in a missing value or interprets a number without a unit.</p>
      </div>
    </div>}
    {step >= 5 && <div className="grid gap-6 lg:grid-cols-2">
      <div className="arch-card p-4">
        <h3 className="font-display text-2xl">FSH trend (synthetic)</h3>
        <Trend />
        <p className="mt-2 text-sm">FSH levels go up and down during perimenopause, so one result, or even several, can't confirm menopause on its own. Clinicians usually diagnose menopause from symptoms and age, after 12 months without a period.</p>
        <button className="arch-chip mt-3" onClick={async () => setMuse(await askMuse(["I'm 46 and my periods have become irregular", "My latest blood report has an FSH result. Does one FSH result mean I'm in menopause?"]))}>Ask Muse about this result</button>
        {muse && <blockquote className="mt-3 whitespace-pre-line rounded-xl bg-white/5 p-3 text-sm" aria-live="polite"><span className="arch-gold text-xs font-semibold">Muse (local engine, live)</span><br />{muse}</blockquote>}
      </div>
      <div className="arch-card p-4">
        <h3 className="font-display text-2xl">Normalised records</h3>
        <p className="arch-mute text-sm">{obs.length ? `${obs.length} confirmed Observation${obs.length > 1 ? "s" : ""} in a DiagnosticReport. Status stays "preliminary": she confirmed the transcription, not a clinician.` : "Confirm a result to see its normalised form."}</p>
        <Tech><pre tabIndex={0} className="mt-3 max-h-80 overflow-auto rounded-xl bg-black/40 p-3 text-[11px]">{JSON.stringify(obs.length ? { report: toDiagnosticReport(obs, collected), observations: obs } : {}, null, 2)}</pre></Tech>
        {obs.length > 0 && <ul className="mt-3 space-y-1 text-sm">{obs.map((o) => <li key={o.id}>✓ {o.code.text}: {o.valueQuantity.value} {o.valueQuantity.unit}{o.code.coding[0] ? <span className="arch-mute"> · LOINC {o.code.coding[0].code} (to verify)</span> : null}</li>)}</ul>}
      </div>
    </div>}
  </div>;
}

function Trend() {
  const w = 420, h = 150, p = 28, max = 40;
  const x = (i: number) => p + (i * (w - 2 * p)) / (SYNTHETIC_FSH_TREND.length - 1);
  const y = (v: number) => h - p - (v / max) * (h - 2 * p);
  return <svg viewBox={`0 0 ${w} ${h}`} className="mt-2 w-full" role="img" aria-label={`Synthetic FSH values: ${SYNTHETIC_FSH_TREND.map((d) => `${d.date} ${d.value} IU/L`).join(", ")}`}>
    <rect x={p} y={y(12.5)} width={w - 2 * p} height={y(3.5) - y(12.5)} fill="#9fd3b0" opacity={0.12} /><text x={p + 4} y={y(3.5) - 4} fontSize={10} fill="#b9ae9c">printed range 3.5–12.5</text>
    <polyline fill="none" stroke="#e7cf9f" strokeWidth={2} points={SYNTHETIC_FSH_TREND.map((d, i) => `${x(i)},${y(d.value)}`).join(" ")} />
    {SYNTHETIC_FSH_TREND.map((d, i) => <g key={d.date}><circle cx={x(i)} cy={y(d.value)} r={4} fill="#e7cf9f" /><text x={x(i)} y={y(d.value) - 8} fontSize={10} textAnchor="middle" fill="#f4efe6">{d.value}</text><text x={x(i)} y={h - 8} fontSize={9} textAnchor="middle" fill="#b9ae9c">{d.date.slice(0, 7)}</text></g>)}
  </svg>;
}
