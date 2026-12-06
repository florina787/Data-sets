/** How a value came to exist. FEMORA never blurs these. */
export type Provenance = "measured" | "clinical" | "patient-reported" | "device-estimate" | "ai-inference";
export const PROVENANCE_LABEL: Record<Provenance, string> = {
  measured: "Directly measured", clinical: "Clinically recorded", "patient-reported": "Patient-reported", "device-estimate": "Device-derived estimate", "ai-inference": "AI-generated inference",
};

export interface LabResult {
  id: string; analyte: string; value: number; unit: string; date: string;
  /** Reference range as printed by the reporting lab, on that date, in that unit. Never a universal range. */
  range?: { low?: number; high?: number; text: string; lab: string };
  source: string; loinc?: string;
}

export interface CanonicalRecord {
  user_id: string; source: string; metric: string; value: number | string; unit: string;
  recorded_at: string; timezone: string; measurement_type: Provenance; device?: string; method?: string;
  quality: "good" | "fair" | "poor"; code?: { system: string; code: string; display: string } | null;
  original_unit?: string; source_record_id: string;
}
