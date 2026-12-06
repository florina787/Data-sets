// Simulated synchronization pipeline. Pure state machine: no network calls, synthetic records only.
import { LABS, WEARABLE, CYCLES, SYMPTOMS } from "../data/syntheticPatient";

export const STAGES = [
  "Source connected", "Authentication verified", "Patient consent verified", "Data retrieved", "Schema validation", "FHIR normalization",
  "Duplicate detection", "Data provenance", "Longitudinal timeline", "FEMORA intelligence", "Muse AI",
] as const;

export interface SimSource { id: string; name: string; kind: "wearable" | "clinical" | "lab" | "womens-health"; records: number; detail: string; duplicates: number; invalid: number }

const last = (n: number) => WEARABLE.slice(-n);
export const SIM_SOURCES: SimSource[] = [
  { id: "apple", name: "Apple Health", kind: "wearable", records: last(7).length * 4 - last(7).filter((d) => d.tempDev === null).length, detail: "resting HR, sleep, HRV, wrist temperature (7 days)", duplicates: 2, invalid: 0 },
  { id: "oura", name: "Oura", kind: "wearable", records: 14, detail: "sleep and readiness summaries (7 days)", duplicates: 3, invalid: 0 },
  { id: "garmin", name: "Garmin", kind: "wearable", records: 7, detail: "daily activity summaries", duplicates: 0, invalid: 1 },
  { id: "hospital", name: "Hospital FHIR", kind: "clinical", records: LABS.filter((l) => l.source.startsWith("Demo General")).length, detail: "TSH, free T4, free T3, CBC, ferritin, FSH, LH, estradiol, progesterone", duplicates: 0, invalid: 0 },
  { id: "lab", name: "Community lab", kind: "lab", records: LABS.filter((l) => l.source.startsWith("Demo Community")).length, detail: "vitamin D, HbA1c, glucose, lipid profile", duplicates: 0, invalid: 0 },
  { id: "cycle", name: "Cycle & symptom log", kind: "womens-health", records: CYCLES.length + SYMPTOMS.filter((s) => s.date >= "2026-11-01").length, detail: "cycle history and symptoms", duplicates: 1, invalid: 0 },
];

export interface LogEvent { at: string; source: string; text: string; level: "info" | "ok" | "warn" }
export interface SimState { queue: string[]; current: string | null; stage: number; done: Record<string, boolean>; progress: Record<string, number>; log: LogEvent[]; clock: number; running: boolean; timeline: number }

const START_CLOCK = Date.UTC(2026, 11, 5, 14, 41, 0); // 09:41:00 in Toronto
export const initialSim = (): SimState => ({ queue: [], current: null, stage: -1, done: {}, progress: {}, log: [], clock: START_CLOCK, running: false, timeline: 0 });
const hhmmss = (t: number) => new Date(t - 5 * 3600000).toISOString().slice(11, 19);

function message(s: SimSource, stage: number): { text: string; level: LogEvent["level"] } {
  const kept = s.records - s.duplicates - s.invalid;
  switch (stage) {
    case 0: return { text: `${s.name} connected (simulated adapter).`, level: "info" };
    case 1: return { text: s.kind === "wearable" && s.id === "apple" ? "Device authorization verified (HealthKit permissions present)." : "OAuth token verified (simulated, no real credentials).", level: "ok" };
    case 2: return { text: `Patient consent verified for ${s.kind === "clinical" || s.kind === "lab" ? "laboratory results" : s.kind === "womens-health" ? "cycle and symptom data" : "wearable measurements"}.`, level: "ok" };
    case 3: return { text: `${s.records} ${s.kind === "clinical" || s.kind === "lab" ? "laboratory resources" : "observations"} retrieved: ${s.detail}.`, level: "info" };
    case 4: return s.invalid ? { text: `${s.invalid} record failed validation (missing unit) and was quarantined.`, level: "warn" } : { text: "Schema validation passed.", level: "ok" };
    case 5: return { text: s.kind === "wearable" ? "Mapped to canonical records with UCUM units." : s.kind === "womens-health" ? "Mapped to canonical cycle and symptom records (patient-reported)." : "FHIR normalization completed; LOINC codes verified, unmapped codes flagged.", level: "ok" };
    case 6: return s.duplicates ? { text: `${s.duplicates} duplicate${s.duplicates > 1 ? "s" : ""} detected by source record ID and merged.`, level: "warn" } : { text: "No duplicates found.", level: "ok" };
    case 7: return { text: `Provenance records created for ${kept} records.`, level: "ok" };
    case 8: return { text: `Longitudinal timeline updated (+${kept}).`, level: "ok" };
    case 9: return { text: "Baselines and patterns recalculated.", level: "info" };
    default: return { text: "Muse context refreshed. Explanations now cite the new records.", level: "ok" };
  }
}

export function enqueue(state: SimState, ids: string[]): SimState {
  const fresh = ids.filter((id) => !state.queue.includes(id) && state.current !== id);
  return { ...state, queue: [...state.queue, ...fresh], running: true };
}

/** Advance one stage. Returns the same object when idle. */
export function step(state: SimState): SimState {
  if (!state.running) return state;
  let { current, stage, queue } = state;
  if (!current) { if (!queue.length) return { ...state, running: false }; current = queue[0]; queue = queue.slice(1); stage = -1; }
  const src = SIM_SOURCES.find((s) => s.id === current)!;
  stage += 1;
  const clock = state.clock + 1000;
  const m = message(src, stage);
  const log = [...state.log, { at: hhmmss(clock), source: src.name, text: m.text, level: m.level }];
  const progress = { ...state.progress, [src.id]: stage };
  if (stage >= STAGES.length - 1) {
    const kept = src.records - src.duplicates - src.invalid;
    return { ...state, queue, current: null, stage: -1, progress, done: { ...state.done, [src.id]: true }, log, clock, timeline: state.timeline + kept, running: queue.length > 0 };
  }
  return { ...state, queue, current, stage, progress, log, clock };
}
