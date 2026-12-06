// SYNTHETIC DEMONSTRATION DATA. "Sarah Thompson" is fictional. No value here belongs to a real person, and the
// reference ranges are those printed on a fictional lab report for that date and unit, not universal ranges.
import type { LabResult } from "../types/clinical";
import type { CycleRecord, DailyWearable, SymptomEntry } from "../types/wearable";
import { mulberry32 } from "../utils/formatters";

export const PATIENT = {
  id: "demo-user-001", name: "Sarah Thompson", age: 47, city: "Toronto, Canada", timezone: "America/Toronto",
  label: "Synthetic demonstration patient",
  devices: ["Apple Watch (via Apple Health)", "Oura Ring", "Garmin (activity)"],
  sources: ["Apple Health", "Oura", "Garmin", "Hospital FHIR record (synthetic)", "Community lab (synthetic)", "Cycle and symptom log"],
};

export const TODAY = "2026-12-05";
const DAY = 86400000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const end = Date.parse(TODAY + "T00:00:00Z");

/** 120 days of daily wearable summaries. In the last ~3 weeks sleep shortens, resting HR rises and HRV falls, so the
 *  baseline and pattern engines have something to find. */
export const WEARABLE: DailyWearable[] = (() => {
  const r = mulberry32(47);
  const n = 120;
  return Array.from({ length: n }, (_, i) => {
    const late = i >= n - 21 ? (i - (n - 21)) / 21 : 0;
    const weekend = new Date(end - (n - 1 - i) * DAY).getUTCDay() % 6 === 0;
    const sleep = 7.2 - late * 1.0 + (r() - 0.5) * 0.9 + (weekend ? 0.4 : 0);
    return {
      date: iso(end - (n - 1 - i) * DAY),
      rhr: Math.round((61 + late * 5 + (r() - 0.5) * 3.4) * 10) / 10,
      hrv: Math.round(44 - late * 9 + (r() - 0.5) * 8),
      sleepHours: Math.round(sleep * 10) / 10,
      sleepEfficiency: Math.round(88 - late * 6 + (r() - 0.5) * 6),
      steps: Math.round(7600 + (r() - 0.5) * 4200 - late * 1500 + (weekend ? 1800 : 0)),
      tempDev: i % 11 === 3 ? null : Math.round(((r() - 0.5) * 0.5 + late * 0.15) * 100) / 100,
      source: i % 4 === 0 ? "oura" : "apple_health",
    };
  });
})();

/** Cycle starts: lengths vary more over time, as can happen in perimenopause (synthetic). */
export const CYCLES: CycleRecord[] = (() => {
  const lengths = [28, 27, 29, 26, 31, 24, 34, 27, 38, 25, 33];
  const out: CycleRecord[] = []; let t = end - lengths.reduce((a, b) => a + b, 0) * DAY + 6 * DAY;
  for (const L of lengths) { out.push({ start: iso(t), length: L, periodDays: 4 + (L % 3) }); t += L * DAY; }
  out.push({ start: iso(t), length: null, periodDays: 5 });
  return out;
})();

export const SYMPTOMS: SymptomEntry[] = (() => {
  const r = mulberry32(7); const out: SymptomEntry[] = [];
  for (let i = 0; i < 120; i++) {
    const date = iso(end - (119 - i) * DAY); const late = i > 98;
    if (r() < (late ? 0.55 : 0.18)) out.push({ date, symptom: "Night sweats", severity: late ? 2 : 1 });
    if (r() < (late ? 0.45 : 0.2)) out.push({ date, symptom: "Hot flushes", severity: r() < 0.3 ? 3 : 2 });
    if (r() < (late ? 0.5 : 0.15)) out.push({ date, symptom: "Fatigue", severity: 2 });
    if (r() < 0.1) out.push({ date, symptom: "Headache", severity: 1 });
    if (r() < (late ? 0.25 : 0.08)) out.push({ date, symptom: "Low mood", severity: 1 });
  }
  return out;
})();

const LAB = "Demo Community Lab (synthetic)";
const HOSP = "Demo General Hospital FHIR (synthetic)";
const L = (id: string, analyte: string, value: number, unit: string, date: string, source: string, loinc: string | undefined, low?: number, high?: number): LabResult =>
  ({ id, analyte, value, unit, date, source, loinc, range: low !== undefined || high !== undefined ? { low, high, text: `${low ?? ""}${low !== undefined && high !== undefined ? "–" : high !== undefined ? "< " : "> "}${high ?? ""} ${unit}`.trim(), lab: source } : undefined });

// LOINC codes verified against the NLM Clinical Tables LOINC service on 2026-12-06 (SI-unit codes where the unit is molar).
export const LABS: LabResult[] = [
  L("tsh-1", "TSH", 2.1, "mIU/L", "2025-11-14", HOSP, "3016-3", 0.32, 4.0), L("tsh-2", "TSH", 2.6, "mIU/L", "2026-05-20", HOSP, "3016-3", 0.32, 4.0), L("tsh-3", "TSH", 3.2, "mIU/L", "2026-11-28", HOSP, "3016-3", 0.32, 4.0),
  L("ft4-1", "Free T4", 15.1, "pmol/L", "2025-11-14", HOSP, "14920-3", 9.0, 19.0), L("ft4-2", "Free T4", 14.2, "pmol/L", "2026-05-20", HOSP, "14920-3", 9.0, 19.0), L("ft4-3", "Free T4", 13.6, "pmol/L", "2026-11-28", HOSP, "14920-3", 9.0, 19.0),
  L("ft3-1", "Free T3", 4.6, "pmol/L", "2026-11-28", HOSP, "14928-6", 2.6, 5.7),
  L("hb-1", "Hemoglobin", 128, "g/L", "2026-05-20", HOSP, "718-7", 115, 155), L("hb-2", "Hemoglobin", 121, "g/L", "2026-11-28", HOSP, "718-7", 115, 155),
  L("fer-1", "Ferritin", 38, "µg/L", "2026-05-20", HOSP, "2276-4", 15, 247), L("fer-2", "Ferritin", 22, "µg/L", "2026-11-28", HOSP, "2276-4", 15, 247),
  L("vitd-1", "Vitamin D (25-OH, total)", 58, "nmol/L", "2026-11-30", LAB, "68438-1", 75, 250),
  L("a1c-1", "HbA1c", 5.4, "%", "2025-11-16", LAB, "4548-4", undefined, 6.0), L("a1c-2", "HbA1c", 5.6, "%", "2026-11-30", LAB, "4548-4", undefined, 6.0),
  L("glu-1", "Fasting glucose", 5.3, "mmol/L", "2026-11-30", LAB, "14771-0", 3.6, 6.0),
  L("chol-1", "Total cholesterol", 5.1, "mmol/L", "2025-11-16", LAB, "14647-2", undefined, 5.2), L("chol-2", "Total cholesterol", 5.6, "mmol/L", "2026-11-30", LAB, "14647-2", undefined, 5.2),
  L("ldl-1", "LDL cholesterol (calculated)", 3.3, "mmol/L", "2026-11-30", LAB, "39469-2", undefined, 3.5),
  L("hdl-1", "HDL cholesterol", 1.5, "mmol/L", "2026-11-30", LAB, "14646-4", 1.3, undefined),
  L("tg-1", "Triglycerides", 1.3, "mmol/L", "2026-11-30", LAB, "14927-8", undefined, 1.7),
  L("fsh-1", "FSH", 9.8, "IU/L", "2025-11-14", HOSP, "15067-2"), L("fsh-2", "FSH", 24.5, "IU/L", "2026-11-28", HOSP, "15067-2"),
  L("lh-1", "LH", 11.2, "IU/L", "2026-11-28", HOSP, "10501-5"),
  L("e2-1", "Estradiol", 410, "pmol/L", "2025-11-14", HOSP, "14715-7"), L("e2-2", "Estradiol", 190, "pmol/L", "2026-11-28", HOSP, "14715-7"),
  L("prog-1", "Progesterone", 2.1, "nmol/L", "2026-11-28", HOSP, "14890-8"),
];

export const MEDICATIONS = [
  { name: "Levonorgestrel IUD (synthetic record)", status: "active", since: "2022-03-01", source: HOSP },
  { name: "Ibuprofen as needed (patient-reported)", status: "active", since: "2026-08-10", source: "Patient-reported" },
];

/** Hormone results vary through the cycle, so they are shown with the cycle day they were drawn on, never "normal/abnormal". */
export const HORMONE_NOTE = "Reproductive hormone results depend on the day of the cycle they were drawn and fluctuate in perimenopause. A single value can't confirm or rule out a stage; interpretation needs a clinician.";

export const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
export const sd = (xs: number[]) => { const m = avg(xs); return Math.sqrt(avg(xs.map((x) => (x - m) ** 2))); };
