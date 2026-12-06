export interface DailyWearable { date: string; rhr: number; hrv: number; sleepHours: number; sleepEfficiency: number; steps: number; tempDev: number | null; source: "apple_health" | "oura" | "garmin" }
export interface CycleRecord { start: string; length: number | null; periodDays: number }
export interface SymptomEntry { date: string; symptom: string; severity: 1 | 2 | 3 }
