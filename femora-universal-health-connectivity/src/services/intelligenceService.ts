// Deterministic intelligence used by the demonstration. Personal baselines, not universal thresholds; associations,
// never causes; confidence words, never invented probabilities.
import { avg, CYCLES, sd, SYMPTOMS, WEARABLE } from "../data/syntheticPatient";
import type { DailyWearable } from "../types/wearable";

export type MetricKey = "rhr" | "hrv" | "sleepHours" | "steps" | "tempDev";
export const METRIC: Record<MetricKey, { label: string; unit: string; higherIsConcern?: boolean }> = {
  rhr: { label: "Resting heart rate", unit: "bpm", higherIsConcern: true }, hrv: { label: "HRV (SDNN)", unit: "ms" }, sleepHours: { label: "Sleep", unit: "h" },
  steps: { label: "Steps", unit: "steps" }, tempDev: { label: "Temperature deviation", unit: "°C" },
};

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

export interface Baseline { metric: MetricKey; days: number; median: number; low: number; high: number; ready: boolean; recent: number; deviation: "within" | "above" | "below"; z: number }

/** Baseline = median of the 30 days before the most recent 7, with a band of ±1 SD. Needs at least 14 days. */
export function baseline(metric: MetricKey, data: DailyWearable[] = WEARABLE, window = 30, recentDays = 7): Baseline {
  const vals = (d: DailyWearable[]) => d.map((x) => x[metric]).filter((v): v is number => typeof v === "number");
  const hist = vals(data.slice(-(window + recentDays), -recentDays)); const rec = vals(data.slice(-recentDays));
  const m = median(hist), s = sd(hist) || 1, r = avg(rec);
  const z = (r - m) / s;
  return { metric, days: hist.length, median: m, low: m - s, high: m + s, ready: hist.length >= 14, recent: r, z, deviation: Math.abs(z) < 1 ? "within" : z > 0 ? "above" : "below" };
}

export interface CycleStats { lengths: number[]; mean: number; sd: number; min: number; max: number; recentSd: number; variability: "low" | "moderate" | "high" }
export function cycleStats(): CycleStats {
  const lengths = CYCLES.map((c) => c.length).filter((l): l is number => l !== null);
  const recent = lengths.slice(-6);
  const rsd = sd(recent);
  return { lengths, mean: avg(lengths), sd: sd(lengths), min: Math.min(...lengths), max: Math.max(...lengths), recentSd: rsd, variability: rsd < 3 ? "low" : rsd < 6 ? "moderate" : "high" };
}

export interface Forecast { start: string; earliest: string; latest: string; confidence: "higher" | "moderate" | "low"; method: string; declined: boolean; reason?: string; backtestMae: number }
/** Exponentially weighted cycle length with an empirical interval; declines when cycles are too irregular. */
export function forecastNextPeriod(): Forecast {
  const lengths = cycleStats().lengths; const alpha = 0.4;
  let ew = lengths[0]; for (const l of lengths.slice(1)) ew = alpha * l + (1 - alpha) * ew;
  // rolling-origin backtest: predict each cycle from the ones before it
  const errs: number[] = []; let e2 = lengths[0];
  for (let i = 1; i < lengths.length; i++) { errs.push(Math.abs(lengths[i] - e2)); e2 = alpha * lengths[i] + (1 - alpha) * e2; }
  const mae = avg(errs.slice(-6)); const width = Math.max(2, Math.round(mae * 1.3));
  const lastStart = Date.parse(CYCLES[CYCLES.length - 1].start + "T00:00:00Z");
  const d = (days: number) => new Date(lastStart + days * 86400000).toISOString().slice(0, 10);
  const declined = cycleStats().recentSd > 7;
  return { start: d(Math.round(ew)), earliest: d(Math.round(ew) - width), latest: d(Math.round(ew) + width), confidence: mae < 2.5 ? "higher" : mae < 5 ? "moderate" : "low", method: "Exponentially weighted cycle length (α = 0.4), interval from rolling-origin backtest error", declined, reason: declined ? "Recent cycles vary too much for a useful window." : undefined, backtestMae: Math.round(mae * 10) / 10 };
}

/** Symptom counts by cycle phase (days 1–5, 6–14, 15–21, 22+) over all logged cycles. Association only. */
export function symptomsByPhase(symptom: string) {
  const phases = [{ name: "Days 1–5", n: 0, days: 0 }, { name: "Days 6–14", n: 0, days: 0 }, { name: "Days 15–21", n: 0, days: 0 }, { name: "Day 22+", n: 0, days: 0 }];
  const idx = (cd: number) => (cd <= 5 ? 0 : cd <= 14 ? 1 : cd <= 21 ? 2 : 3);
  const starts = CYCLES.map((c) => Date.parse(c.start + "T00:00:00Z"));
  for (const day of WEARABLE) {
    const t = Date.parse(day.date + "T00:00:00Z"); const s = [...starts].reverse().find((x) => x <= t); if (s === undefined) continue;
    phases[idx(Math.floor((t - s) / 86400000) + 1)].days++;
  }
  for (const e of SYMPTOMS.filter((x) => x.symptom === symptom)) {
    const t = Date.parse(e.date + "T00:00:00Z"); const s = [...starts].reverse().find((x) => x <= t); if (s === undefined) continue;
    phases[idx(Math.floor((t - s) / 86400000) + 1)].n++;
  }
  return phases.map((p) => ({ ...p, rate: p.days ? Math.round((p.n / p.days) * 100) : 0 }));
}

export interface Scenario { id: string; title: string; question: string; observation: string; evidence: string[]; association: string; notCausation: string; confidence: "low" | "moderate" | "higher"; limitations: string[]; next: string[]; metric?: MetricKey }

export function scenarios(): Scenario[] {
  const sl = baseline("sleepHours"), rhr = baseline("rhr"), hrv = baseline("hrv");
  const lowSleepRun = (() => { let run = 0, best = 0; for (const d of WEARABLE.slice(-14)) { run = d.sleepHours < sl.low ? run + 1 : 0; best = Math.max(best, run); } return best; })();
  const fatigueDays = SYMPTOMS.filter((s) => s.symptom === "Fatigue" && s.date >= "2026-11-14").length;
  const sweats = symptomsByPhase("Night sweats");
  const peak = sweats.reduce((a, b) => (b.rate > a.rate ? b : a));
  const f = (n: number, d = 1) => n.toFixed(d);
  return [
    { id: "sleep", metric: "sleepHours", title: "Sleep decreases for several days", question: "Has my sleep changed?", observation: `Sleep averaged ${f(sl.recent)} h over the last 7 days, below her usual ${f(sl.median)} h (personal band ${f(sl.low)}–${f(sl.high)} h). The longest run below her band in the last 2 weeks was ${lowSleepRun} nights.`,
      evidence: [`${sl.days} days of baseline data (Apple Watch and Oura, synthetic)`, "Night sweats logged more often in the same weeks"], association: "Shorter sleep coincides with more logged night sweats.", notCausation: "Co-occurrence doesn't show that night sweats cause the shorter sleep; stress, illness, schedule or device wear could also explain it.", confidence: sl.ready ? "moderate" : "low",
      limitations: ["Sleep duration is a device estimate", "Nights without the device are missing, not zero"], next: ["Keep logging night sweats", "Bring the sleep trend to a clinician if it continues or affects daily life"] },
    { id: "rhr", metric: "rhr", title: "Resting heart rate differs from her baseline", question: "Has my resting heart rate changed compared with my baseline?", observation: `Resting HR averaged ${f(rhr.recent)} bpm this week versus her baseline of ${f(rhr.median)} bpm (band ${f(rhr.low)}–${f(rhr.high)}).`,
      evidence: ["Daily resting HR from Apple Watch (synthetic)", `Deviation of ${f(rhr.z)} of her usual spread`], association: "The rise overlaps with shorter sleep and lower HRV.", notCausation: "A higher resting HR can follow poor sleep, illness, stress, alcohol, medication or training changes; the data can't say which.", confidence: rhr.ready ? "moderate" : "low",
      limitations: ["Wearable resting HR is device-derived", "One week is a short window"], next: ["Watch whether it returns to baseline", "Seek care promptly for palpitations, chest pain, fainting or breathlessness"] },
    { id: "hrv", metric: "hrv", title: "HRV changes", question: "What's happening with my HRV?", observation: `HRV (SDNN) averaged ${f(hrv.recent, 0)} ms this week versus her baseline of ${f(hrv.median, 0)} ms.`,
      evidence: ["Overnight HRV from Apple Watch (synthetic)"], association: "Lower HRV in the same weeks as shorter sleep and higher resting HR.", notCausation: "HRV is influenced by many things (sleep, stress, illness, alcohol, fitness, timing of measurement). It isn't a diagnostic test.", confidence: hrv.ready ? "moderate" : "low",
      limitations: ["Apple reports SDNN; other devices report RMSSD, which isn't directly comparable", "Day-to-day HRV is noisy"], next: ["Compare with her own trend, not other people's numbers"] },
    { id: "fatigue", title: "She reports recurring fatigue", question: "Why am I feeling tired?", observation: `Fatigue was logged on ${fatigueDays} of the last 21 days, together with shorter sleep. Recent synthetic labs show ferritin 22 µg/L (down from 38) and hemoglobin 121 g/L (down from 128), both within the printing lab's ranges.`,
      evidence: ["Symptom log (patient-reported)", "Sleep and resting HR trend (device)", "Ferritin and hemoglobin history (clinical, synthetic)"], association: "Fatigue reports cluster in the weeks of shorter sleep. The falling ferritin trend is worth discussing even though results are within range.", notCausation: "These observations can't identify the cause of fatigue. Possibilities a clinician may consider include sleep, iron, thyroid, mood, perimenopause and others.", confidence: "low",
      limitations: ["Fatigue is self-reported and subjective", "Lab results are interpreted only against the reporting lab's range, never a universal one"], next: ["Ask a clinician about the ferritin trend", "Track sleep and fatigue together for a few more weeks"] },
    { id: "cycle", title: "Cycle symptoms follow a recurring pattern", question: "What patterns do you see in my cycle?", observation: `Night sweats were logged most often in ${peak.name.toLowerCase()} of her cycles (${peak.rate} per 100 days in that phase). Cycle length ranged ${cycleStats().min}–${cycleStats().max} days, with ${cycleStats().variability} recent variability.`,
      evidence: [`${CYCLES.length - 1} complete cycles (patient-reported, synthetic)`, "Night-sweat log"], association: "Night sweats appear more often in one phase of her cycle.", notCausation: "A recurring timing pattern is an observation. Wearable signals can't confirm ovulation, pregnancy or a hormonal condition.", confidence: "low",
      limitations: ["Few cycles", "Logging may be inconsistent"], next: ["Keep logging to see whether the pattern holds", "Share the pattern with a clinician if symptoms are troublesome"] },
  ];
}
