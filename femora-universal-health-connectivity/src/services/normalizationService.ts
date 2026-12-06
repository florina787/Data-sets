// Demonstration normalization: maps raw records to the canonical FEMORA record. Codes come ONLY from a verified table
// (checked against the NLM Clinical Tables LOINC service on 2026-12-06) or from the source itself; anything else is
// reported as unmapped rather than guessed.
import type { RawExample } from "../data/fhirExamples";
import type { CanonicalRecord, Provenance } from "../types/clinical";
import { isFiniteNumber, isIsoTimestamp, hasUnit } from "../utils/validators";

export const LOINC_VERIFIED: Record<string, string> = {
  "40443-4": "Heart rate --resting", "80404-7": "R-R interval.standard deviation (Heart rate variability)", "93832-4": "Sleep duration",
  "41950-7": "Number of steps in 24 hour Measured", "3016-3": "Thyrotropin [Units/volume] in Serum or Plasma",
  "14920-3": "Thyroxine (T4) free [Moles/volume] in Serum or Plasma", "68438-1": "25-Hydroxyvitamin D3+25-Hydroxyvitamin D2 [Moles/volume] in Serum or Plasma",
  "58410-2": "CBC panel - Blood by Automated count", "2276-4": "Ferritin [Mass/volume] in Serum or Plasma",
};

/** UCUM codes for the units used here. */
const UCUM: Record<string, string> = { "count/min": "/min", bpm: "/min", ms: "ms", "mIU/L": "m[IU]/L", "pmol/L": "pmol/L", "nmol/L": "nmol/L", s: "s", h: "h", degC: "Cel", steps: "{steps}" };

export type MapStatus = "verified" | "proposed" | "source-retained" | "unmapped";
export interface Check { check: string; ok: boolean; note: string }
export interface Normalized {
  canonical: CanonicalRecord | null;
  mapping: { status: MapStatus; system?: string; code?: string; display?: string; note: string };
  checks: Check[]; quality: "good" | "fair" | "poor"; mappingConfidence: "exact" | "needs review" | "none";
  transform: string[];
}

const get = (o: Record<string, unknown>, path: string): unknown => path.split(".").reduce<unknown>((a, k) => (a && typeof a === "object" ? (a as Record<string, unknown>)[k] : undefined), o);

function quality(checks: Check[]): Normalized["quality"] { const bad = checks.filter((c) => !c.ok).length; return bad === 0 ? "good" : bad === 1 ? "fair" : "poor"; }

export function normalize(ex: RawExample, userId = "demo-user-001"): Normalized {
  const r = ex.raw; const transform: string[] = []; const checks: Check[] = [];
  let metric = "", value: number | string | undefined, unit: string | undefined, origUnit: string | undefined, at: string | undefined, tz = "UTC";
  let kind: Provenance = "measured"; let code: Normalized["mapping"] = { status: "unmapped", note: "No verified code for this concept in the demonstration terminology table." };
  const verified = (c: string, note = "Code verified against LOINC.") => ({ status: "verified" as const, system: "http://loinc.org", code: c, display: LOINC_VERIFIED[c], note });

  switch (ex.id) {
    case "apple-rhr": metric = "resting_heart_rate"; value = r.value as number; origUnit = r.unit as string; at = r.timestamp as string; code = verified("40443-4"); transform.push("HealthKit restingHeartRate → resting_heart_rate", "count/min → UCUM /min"); break;
    case "apple-hrv": metric = "hrv_sdnn"; value = r.value as number; origUnit = "ms"; at = r.timestamp as string; code = verified("80404-7", "Code verified; Apple reports SDNN, which matches this LOINC concept."); transform.push("heartRateVariabilitySDNN → hrv_sdnn (ms)"); break;
    case "hc-hrv": metric = "hrv_rmssd"; value = r.heartRateVariabilityMillis as number; origUnit = "ms"; at = r.time as string; tz = r.zoneOffset as string;
      code = { status: "unmapped", note: "RMSSD is a different HRV measure from SDNN (LOINC 80404-7). No verified RMSSD code in the demonstration table, so it stays unmapped and is never compared directly with Apple's SDNN." };
      transform.push("HeartRateVariabilityRmssdRecord → hrv_rmssd (ms)", `Data origin kept: ${(r.metadata as Record<string, string>).dataOrigin}`); break;
    case "apple-wrist-temp": metric = "sleeping_wrist_temperature"; value = r.value as number; origUnit = "degC"; at = r.timestamp as string; kind = "device-estimate";
      code = { status: "unmapped", note: "Wrist temperature during sleep is not core body temperature, so it is NOT mapped to Body temperature (8310-5)." }; transform.push("degC → UCUM Cel", "Marked as device-derived estimate"); break;
    case "oura-sleep": metric = "sleep_duration"; value = Math.round(((r.total_sleep_duration as number) / 3600) * 100) / 100; origUnit = "s"; unit = "h"; at = `${r.day}T00:00:00Z`; tz = "local day (from Oura 'day')";
      kind = "device-estimate"; code = verified("93832-4"); transform.push(`${r.total_sleep_duration} s → ${value} h`, "Sleep staging is a device estimate"); break;
    case "garmin-steps": metric = "steps"; value = r.steps as number; origUnit = "steps"; at = `${r.calendarDate}T00:00:00Z`; tz = "local day"; code = verified("41950-7"); transform.push("Daily summary steps → steps per 24 h"); break;
    case "fhir-tsh": metric = "tsh"; value = get(r, "valueQuantity.value") as number; origUnit = get(r, "valueQuantity.unit") as string; at = r.effectiveDateTime as string; kind = "clinical";
      code = { status: "proposed", system: "http://loinc.org", code: "3016-3", display: LOINC_VERIFIED["3016-3"], note: "The source sent text only (\"TSH\"). A code is proposed from the text and needs review before use." }; transform.push("code.text 'TSH' → proposed LOINC 3016-3 (review)", "mIU/L → UCUM m[IU]/L", "Reference range kept with the lab and date"); break;
    case "fhir-ft4": case "lab-vitd": { metric = ex.id === "fhir-ft4" ? "free_t4" : "vitamin_d_25oh"; value = get(r, "valueQuantity.value") as number; origUnit = get(r, "valueQuantity.unit") as string; at = r.effectiveDateTime as string; kind = "clinical";
      const c = (get(r, "code.coding") as { code: string }[])[0].code; code = LOINC_VERIFIED[c] ? verified(c, "Source LOINC code matches the verified table.") : { status: "source-retained", system: "http://loinc.org", code: c, note: "Source code kept as received; not re-validated." };
      transform.push("Source LOINC coding preserved", `${origUnit} → UCUM ${UCUM[origUnit!] ?? origUnit}`); break; }
    case "lab-missing-unit": metric = "ferritin"; value = get(r, "valueQuantity.value") as number; origUnit = undefined; at = r.effectiveDateTime as string; kind = "clinical";
      code = { status: "proposed", system: "http://loinc.org", code: "2276-4", display: LOINC_VERIFIED["2276-4"], note: "Proposed from text; cannot be used because the value has no unit." }; transform.push("Quarantined: a numeric result is never interpreted without a unit"); break;
    case "fhir-cbc": metric = "report:cbc"; value = "1 result reference"; origUnit = "n/a"; unit = "n/a"; at = r.effectiveDateTime as string; kind = "clinical"; code = verified("58410-2"); transform.push("DiagnosticReport kept as a container; each result normalized separately"); break;
    case "fhir-patient": metric = "patient"; value = "demographics (minimised)"; origUnit = "n/a"; unit = "n/a"; at = "2026-11-28T13:05:00-05:00"; kind = "clinical";
      code = { status: "source-retained", note: "Identity data minimised: name and address are not copied into analytics; birth year only." }; transform.push("Patient matched to FEMORA user by her consented connection, not by name matching"); break;
    default: { metric = ex.resourceType.toLowerCase(); value = String(get(r, "code.text") ?? get(r, "medicationCodeableConcept.text") ?? get(r, "class.display") ?? ex.label); origUnit = "n/a"; unit = "n/a";
      at = (r.recordedDate ?? r.authoredOn ?? r.performedDateTime ?? get(r, "period.start") ?? get(r, "effectivePeriod.start")) as string; kind = "clinical";
      code = ex.resourceType === "Encounter" ? { status: "source-retained", system: "http://terminology.hl7.org/CodeSystem/v3-ActCode", code: "AMB", display: "ambulatory", note: "HL7 ActCode kept as received." }
        : { status: "unmapped", note: `${ex.resourceType === "Condition" ? "SNOMED CT" : ex.resourceType.startsWith("Medication") ? "RxNorm or a Canadian drug terminology" : ex.resourceType === "AllergyIntolerance" ? "SNOMED CT or RxNorm" : "SNOMED CT"} mapping needs a licensed terminology service. The source text is kept and the record is marked unmapped, not guessed.` };
      transform.push(`${ex.resourceType} text preserved`, "Status and dates mapped"); }
  }
  unit = unit ?? (origUnit ? UCUM[origUnit] ?? origUnit : undefined);
  const dateOnly = typeof at === "string" && /^\d{4}-\d{2}-\d{2}$/.test(at);
  checks.push({ check: "Timestamp", ok: isIsoTimestamp(at) || dateOnly, note: isIsoTimestamp(at) ? "ISO 8601 with offset" : dateOnly ? "Date only (day-level record)" : "Missing or invalid" });
  if (typeof value === "number") checks.push({ check: "Value", ok: isFiniteNumber(value), note: "Finite number" });
  checks.push({ check: "Unit", ok: hasUnit(unit), note: hasUnit(unit) ? (unit === "n/a" ? "Not applicable (non-numeric resource)" : `UCUM ${unit}`) : "Missing: record quarantined" });
  checks.push({ check: "Terminology", ok: code.status !== "unmapped", note: code.status === "verified" ? "Verified code" : code.status === "proposed" ? "Proposed, needs review" : code.status === "source-retained" ? "Source code kept" : "Unmapped (flagged)" });
  checks.push({ check: "Source identifier", ok: true, note: "Retained for de-duplication and provenance" });

  const usable = hasUnit(unit);
  const canonical: CanonicalRecord | null = usable ? {
    user_id: userId, source: ex.source, metric, value: value ?? "", unit: unit!, recorded_at: at ?? "", timezone: tz, measurement_type: kind,
    device: (r.device as string) ?? undefined, quality: quality(checks), code: code.code ? { system: code.system!, code: code.code, display: code.display ?? "" } : null,
    original_unit: origUnit, source_record_id: String(r.uuid ?? r.id ?? get(r, "metadata.id") ?? r.summaryId ?? "unknown"),
  } : null;
  return { canonical, mapping: code, checks, quality: quality(checks), mappingConfidence: code.status === "verified" || code.status === "source-retained" ? "exact" : code.status === "proposed" ? "needs review" : "none", transform };
}
