// Clinical Lens demonstration: extract results from a SYNTHETIC lab report, validate them, let the user
// confirm or reject each one, and normalise confirmed values into FHIR-shaped resources.
// Rules: a missing value is never filled in; a number without a unit is never interpreted.

export const SYNTHETIC_REPORT = `SYNTHETIC DEMONSTRATION REPORT - NOT A REAL PATIENT
Example Laboratory (fictional)            Collected: 2026-11-18
Patient: Sample Person (synthetic)        DOB: 1980-01-01

TEST                         RESULT   UNITS     REFERENCE RANGE
Follicle stimulating hormone  28.4    IU/L      3.5 - 12.5
Estradiol                     96      pmol/L    45 - 854
Thyroid stimulating hormone   2.1     mIU/L     0.4 - 4.0
Ferritin                      14      ug/L      15 - 150
Haemoglobin                   121               115 - 155
Vitamin D (25-OH)             --      nmol/L    50 - 125

Reference ranges are those printed on this synthetic report. Ranges differ between laboratories.`;

/** Codes are shown to illustrate the normalised shape; they must be verified against loinc.org before production. */
export const ANALYTES: { match: RegExp; name: string; loinc: string; units: string[] }[] = [
  { match: /follicle stimulating hormone|\bfsh\b/i, name: "Follicle stimulating hormone (FSH)", loinc: "15067-2", units: ["IU/L", "mIU/mL"] },
  { match: /estradiol|oestradiol/i, name: "Estradiol", loinc: "2243-4", units: ["pmol/L", "pg/mL"] },
  { match: /thyroid stimulating hormone|\btsh\b/i, name: "Thyroid stimulating hormone (TSH)", loinc: "3016-3", units: ["mIU/L", "uIU/mL"] },
  { match: /ferritin/i, name: "Ferritin", loinc: "2276-4", units: ["ug/L", "ng/mL"] },
  { match: /ha?emoglobin/i, name: "Haemoglobin", loinc: "718-7", units: ["g/L", "g/dL"] },
  { match: /vitamin d/i, name: "Vitamin D (25-OH)", loinc: "", units: ["nmol/L", "ng/mL"] },
];

export type Check = "ok" | "missing-unit" | "missing-value" | "unexpected-unit" | "unrecognised";
export interface Extracted {
  id: string; label: string; name: string; loinc: string; raw: string; span: [number, number];
  value: number | null; unit: string | null; low: number | null; high: number | null;
  check: Check; flag: "below" | "within" | "above" | null; note: string;
}

const ROW = /^(?<label>[A-Za-z][A-Za-z ()\-0-9]*?)\s{2,}(?<value>-?\d+(?:\.\d+)?|--|)\s+(?<unit>[A-Za-z/%µ]+)?\s+(?<low>\d+(?:\.\d+)?)\s*-\s*(?<high>\d+(?:\.\d+)?)\s*$/;

export function extractResults(text: string): Extracted[] {
  const out: Extracted[] = [];
  let offset = 0;
  for (const line of text.split("\n")) {
    const m = ROW.exec(line);
    if (m?.groups) {
      const g = m.groups; const label = g.label.trim();
      const a = ANALYTES.find((x) => x.match.test(label));
      const value = g.value && g.value !== "--" ? Number(g.value) : null;
      const unit = g.unit ?? null;
      const low = Number(g.low), high = Number(g.high);
      let check: Check = "ok"; let note = "";
      if (!a) { check = "unrecognised"; note = "Not a recognised test. Shown for her to review; not interpreted."; }
      else if (value === null) { check = "missing-value"; note = "No value on the report. Left empty; never estimated."; }
      else if (!unit) { check = "missing-unit"; note = "No unit on the report, so this number is not interpreted. Ask the lab or clinician."; }
      else if (!a.units.includes(unit)) { check = "unexpected-unit"; note = `Unit ${unit} isn't one expected for this test; check before use.`; }
      const flag = check === "ok" && value !== null ? (value < low ? "below" : value > high ? "above" : "within") : null;
      if (flag) note = `${flag === "within" ? "Within" : flag === "above" ? "Above" : "Below"} the range printed on this report (${low}–${high} ${unit}).`;
      out.push({ id: `r${out.length + 1}`, label, name: a?.name ?? label, loinc: a?.loinc ?? "", raw: line, span: [offset, offset + line.length], value, unit, low, high, check, flag, note });
    }
    offset += line.length + 1;
  }
  return out;
}

export interface Observation {
  resourceType: "Observation"; id: string; status: "preliminary"; meta: { tag: { system: string; code: string }[] };
  code: { coding: { system: string; code: string; display: string }[]; text: string };
  subject: { display: string }; effectiveDateTime: string;
  valueQuantity: { value: number; unit: string };
  referenceRange: { low: { value: number; unit: string }; high: { value: number; unit: string }; text: string }[];
  interpretation?: { text: string }[];
}

/** Only confirmed, valid results become Observations. Status stays "preliminary": she confirmed the transcription, not a clinician. */
export function toObservation(r: Extracted, collected: string): Observation | null {
  if (r.check !== "ok" || r.value === null || !r.unit) return null;
  return {
    resourceType: "Observation", id: `synthetic-${r.id}`, status: "preliminary",
    meta: { tag: [{ system: "https://femora.example/tags", code: "synthetic" }, { system: "https://femora.example/tags", code: "patient-confirmed-transcription" }] },
    code: { coding: r.loinc ? [{ system: "http://loinc.org", code: r.loinc, display: r.name }] : [], text: r.name },
    subject: { display: "Sample Person (synthetic)" }, effectiveDateTime: collected,
    valueQuantity: { value: r.value, unit: r.unit },
    referenceRange: [{ low: { value: r.low!, unit: r.unit }, high: { value: r.high!, unit: r.unit }, text: "As printed on the report" }],
    interpretation: r.flag ? [{ text: `${r.flag} printed range` }] : undefined,
  };
}

export function toDiagnosticReport(obs: Observation[], collected: string) {
  return { resourceType: "DiagnosticReport", id: "synthetic-report-1", status: "preliminary", code: { text: "Laboratory report (synthetic)" },
    subject: { display: "Sample Person (synthetic)" }, effectiveDateTime: collected, result: obs.map((o) => ({ reference: `Observation/${o.id}` })) };
}

export const collectedDate = (text: string) => text.match(/Collected:\s*(\d{4}-\d{2}-\d{2})/)?.[1] ?? "";

/** Synthetic earlier FSH values for the trend demo. FSH fluctuates in perimenopause; a single value can't confirm menopause. */
export const SYNTHETIC_FSH_TREND = [
  { date: "2025-11-04", value: 9.8 }, { date: "2026-03-12", value: 31.2 }, { date: "2026-07-20", value: 14.6 }, { date: "2026-11-18", value: 28.4 },
];
