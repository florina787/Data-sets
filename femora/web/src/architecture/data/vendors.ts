// Vendor capability registry. Every statement here was read from the vendor's own developer documentation
// on VERIFIED_ON. Anything not found there is marked "not verified". No pricing is listed: none was verified.
import type { Access } from "./status";
import { VERIFIED_ON } from "./status";

export type Metric = "sleep" | "heartRate" | "skinTemp" | "bloodOxygen" | "activity" | "workouts" | "cycle" | "clinical";
export const METRICS: Record<Metric, string> = {
  sleep: "Sleep", heartRate: "Heart rate", skinTemp: "Skin temperature", bloodOxygen: "Blood oxygen",
  activity: "Activity / steps", workouts: "Workouts", cycle: "Cycle / women's health", clinical: "Clinical records (FHIR)",
};

export interface Vendor {
  id: string; name: string; group: "platform" | "wearable"; route: "on-device" | "cloud-api" | "none-found";
  access: Access[]; auth?: string; url: string; verified: string;
  /** Metrics the vendor's own documentation lists. Absent = not verified (not "unsupported"). */
  metrics: Partial<Record<Metric, string>>;
  restrictions: string[]; notes: string[];
}

export const VENDORS: Vendor[] = [
  { id: "apple", name: "Apple Health (HealthKit)", group: "platform", route: "on-device", access: ["platform", "native"], url: "https://developer.apple.com/documentation/healthkit", verified: VERIFIED_ON,
    metrics: { clinical: "Read-only FHIR records: allergies, clinical notes, conditions, immunizations, lab results, medications, procedures, vital signs, coverage" },
    restrictions: ["Data is stored on the user's device; apps read it only with the user's permission.", "Health data is encrypted while the device is locked, so background reads can fail.", "Clinical records need the Clinical Health Records capability, a usage string and a privacy policy; App Review may reject inappropriate use."],
    notes: ["Reached only from a native iOS app. A website cannot read HealthKit.", "Apple's HealthKit pages describe health and fitness data generally; FEMORA has not yet verified each individual data type."] },
  { id: "health-connect", name: "Android Health Connect", group: "platform", route: "on-device", access: ["platform", "native"], url: "https://developer.android.com/health-and-fitness/health-connect", verified: VERIFIED_ON,
    metrics: { heartRate: "Heart rate", sleep: "Sleep", skinTemp: "Skin temperature", activity: "Steps", workouts: "Exercise routes", clinical: "Medical records in FHIR format: experimental API, Play policy still being developed" },
    restrictions: ["Android SDK 28+.", "By default an app can read only 30 days of history before its first permission grant; older data needs PERMISSION_READ_HEALTH_DATA_HISTORY.", "Background reads need READ_HEALTH_DATA_IN_BACKGROUND, granted by the user."],
    notes: ["Medical records APIs are marked experimental and \"subject to change\"."] },
  { id: "samsung", name: "Samsung Health (Data SDK)", group: "platform", route: "on-device", access: ["native", "not-verified"], url: "https://developer.samsung.com/health/data/overview.html", verified: VERIFIED_ON,
    metrics: { sleep: "Sleep, sleep apnea", heartRate: "Heart rate", skinTemp: "Skin temperature", bloodOxygen: "Blood oxygen", activity: "Steps, activity summary", workouts: "Exercise" },
    restrictions: ["Samsung Health 6.30.2+ on Android 10+.", "Stated as for fitness and wellness purposes only."],
    notes: ["Also lists blood glucose, blood pressure, body composition, body temperature and water intake.", "Partner approval process: not verified."] },
  { id: "google-fitbit", name: "Google / Fitbit", group: "wearable", route: "cloud-api", access: ["designed", "not-verified"], url: "https://dev.fitbit.com/build/reference/web-api/", verified: VERIFIED_ON,
    metrics: {},
    restrictions: ["The Fitbit Web API's legacy support ends 30 Sep 2026 and it is turned off on 30 Oct 2026.", "Developers are directed to migrate to the Google Health API."],
    notes: ["Do not build on the Fitbit Web API. Google Health API terms and data types: not yet verified.", "On Android, Health Connect is the on-device route."] },
  { id: "garmin", name: "Garmin", group: "wearable", route: "cloud-api", access: ["vendor-approval", "paid", "backend"], url: "https://developer.garmin.com/gc-developer-program/overview/", verified: VERIFIED_ON,
    metrics: { activity: "Activity API", cycle: "Women's Health API" },
    restrictions: ["Personal tier: free, pull, own data only.", "Business Starter: application required, push only, no history, limited users.", "Business Enterprise: tailored commercial terms, push or pull, history, unlimited users."],
    notes: ["A Health API is also listed; its individual metrics were not verified."] },
  { id: "oura", name: "Oura", group: "wearable", route: "cloud-api", access: ["vendor-approval", "backend"], auth: "OAuth 2.0", url: "https://cloud.ouraring.com/docs/authentication", verified: VERIFIED_ON,
    metrics: { heartRate: "heartrate scope", bloodOxygen: "spo2 scope", workouts: "workout scope", activity: "daily scope (daily summaries)" },
    restrictions: ["New apps are limited to 10 users until Oura approves a wider release.", "API V1 was removed on 22 Jan 2024; personal access tokens are deprecated."],
    notes: ["Scopes: email, personal, daily, heartrate, workout, tag, session, spo2.", "Membership requirement, rate limits and webhooks: not verified."] },
  { id: "whoop", name: "WHOOP", group: "wearable", route: "cloud-api", access: ["vendor-approval", "backend"], auth: "OAuth 2.0", url: "https://developer.whoop.com/docs/developing/app-approval", verified: VERIFIED_ON,
    metrics: {},
    restrictions: ["Approval tiers: Sandbox (10 members) → Build (100) → Growth (1,000) → Scale (5,000) → Production.", "Default limits: 100 requests per minute and 10,000 per day.", "Developers must accept the API Terms."],
    notes: ["v2 webhooks are available.", "Individual data types were not verified on the pages read."] },
  { id: "withings", name: "Withings", group: "wearable", route: "cloud-api", access: ["backend", "paid"], auth: "OAuth 2.0 (user.metrics scope)", url: "https://developer.withings.com/", verified: VERIFIED_ON,
    metrics: {},
    restrictions: ["A public API is available without a formal contract; Partner Hub plans exist for larger use.", "The EU or US cloud is chosen at contract time and cannot be switched later."],
    notes: ["States 40+ biomarkers; individual ones were not verified.", "Data can be pulled by last-update time or delivered through notification subscriptions."] },
  { id: "polar", name: "Polar (AccessLink)", group: "wearable", route: "cloud-api", access: ["backend"], auth: "OAuth 2.0", url: "https://www.polar.com/accesslink-api/", verified: VERIFIED_ON,
    metrics: { workouts: "Exercises", activity: "Daily activity", heartRate: "Continuous heart rate", sleep: "Sleep, nightly recharge" },
    restrictions: ["Any Polar Flow user can create a client under the Limited License Agreement.", "Rate limits: 500 + users×20 requests per 15 minutes, 5,000 + users×100 per 24 hours."],
    notes: ["Webhooks are HMAC-signed; pull is also supported."] },
  { id: "ultrahuman", name: "Ultrahuman", group: "wearable", route: "none-found", access: ["not-verified"], url: "https://www.ultrahuman.com/", verified: VERIFIED_ON,
    metrics: {}, restrictions: [], notes: ["No public developer API was found; the partner portal is for staff only."] },
  { id: "amazfit", name: "Amazfit / Zepp · Xiaomi", group: "wearable", route: "none-found", access: ["not-verified"], url: "https://www.amazfit.com/", verified: VERIFIED_ON,
    metrics: {}, restrictions: [], notes: ["A cloud API was not verified. On Android these devices may sync into Health Connect; not verified."] },
];
