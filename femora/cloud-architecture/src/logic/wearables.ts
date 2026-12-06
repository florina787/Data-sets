// Mock connectors: synthetic vendor-shaped records → one canonical observation shape. No network calls.
export type DeviceId = "apple" | "samsung" | "fitbit" | "garmin" | "oura";
export interface Canonical { user_id: string; source: DeviceId; metric: string; value: number; unit: string; recorded_at: string; measurement: "measured" | "device-estimate"; source_record_id: string }

export function mockRaw(device: DeviceId, seed = 1): Record<string, unknown>[] {
  const base = Date.UTC(2026, 11, 5, 6, 0, 0); let s = seed;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  return Array.from({ length: 4 }, (_, k) => {
    const t = new Date(base - k * 86400000).toISOString();
    switch (device) {
      case "apple": return { type: "HKQuantityTypeIdentifierRestingHeartRate", value: Math.round(60 + r() * 8), unit: "count/min", startDate: t, uuid: `hk-${k}` };
      case "samsung": return { recordType: "HeartRateVariabilityRmssdRecord", heartRateVariabilityMillis: Math.round(30 + r() * 15), time: t, metadata: { id: `hc-${k}`, dataOrigin: "com.sec.android.app.shealth" } };
      case "fitbit": return { dataType: "steps", value: Math.round(5000 + r() * 4000), date: t.slice(0, 10), id: `gh-${k}` };
      case "garmin": return { summaryId: `g-${k}`, calendarDate: t.slice(0, 10), sleepDurationInSeconds: Math.round(23000 + r() * 4000) };
      case "oura": return { id: `o-${k}`, day: t.slice(0, 10), temperature_deviation: Math.round((r() - 0.5) * 60) / 100 };
    }
  });
}

export function normalise(device: DeviceId, raw: Record<string, unknown>, userId = "demo-user-001"): Canonical | { quarantined: string } {
  const g = (k: string) => raw[k];
  switch (device) {
    case "apple": return typeof g("value") === "number" && g("unit") ? { user_id: userId, source: device, metric: "resting_heart_rate", value: g("value") as number, unit: "/min", recorded_at: g("startDate") as string, measurement: "measured", source_record_id: g("uuid") as string } : { quarantined: "missing value or unit" };
    case "samsung": return { user_id: userId, source: device, metric: "hrv_rmssd", value: g("heartRateVariabilityMillis") as number, unit: "ms", recorded_at: g("time") as string, measurement: "measured", source_record_id: (g("metadata") as { id: string }).id };
    case "fitbit": return { user_id: userId, source: device, metric: "steps_daily", value: g("value") as number, unit: "{steps}", recorded_at: `${g("date")}T00:00:00Z`, measurement: "measured", source_record_id: g("id") as string };
    case "garmin": return { user_id: userId, source: device, metric: "sleep_duration", value: Math.round(((g("sleepDurationInSeconds") as number) / 3600) * 100) / 100, unit: "h", recorded_at: `${g("calendarDate")}T00:00:00Z`, measurement: "device-estimate", source_record_id: g("summaryId") as string };
    case "oura": return { user_id: userId, source: device, metric: "temperature_deviation", value: g("temperature_deviation") as number, unit: "Cel", recorded_at: `${g("day")}T00:00:00Z`, measurement: "device-estimate", source_record_id: g("id") as string };
  }
}
