// Cost and revenue arithmetic. Every input is an editable ASSUMPTION unless marked verified; nothing here is a
// vendor quotation. Verified fees (checked 2026-12-06): Apple Developer Program USD 99/yr; Google Play USD 25 one-time.

export type Cur = "USD" | "CAD";
export interface LineItem { component: string; technology: string; basis: string; oneTime: number; monthly: number; scaling: string; mandatory: boolean; kind: "verified" | "assumption" | "contact" }
export interface Scenario { id: "prototype" | "mvp" | "production"; name: string; users: number; items: LineItem[] }

export const VERIFIED_FEES = [
  { item: "Apple Developer Program", fee: "USD 99 per year", source: "https://developer.apple.com/support/compare-memberships/" },
  { item: "Google Play developer registration", fee: "USD 25 one-time", source: "https://support.google.com/googleplay/android-developer/answer/6112435" },
  { item: "GitHub Pages (public repository)", fee: "No charge", source: "https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits" },
];

export const DEVICE_FEES = [
  { vendor: "Apple HealthKit", fee: "No HealthKit fee; requires Apple Developer Program (USD 99/yr)", status: "verified" },
  { vendor: "Android Health Connect", fee: "No Health Connect fee stated; Google Play registration USD 25 one-time", status: "verified" },
  { vendor: "Samsung Health Data SDK", fee: "Partnership approval required; fees not stated publicly", status: "contact" },
  { vendor: "Google Health API (Fitbit data)", fee: "Not stated; confirm terms with Google", status: "contact" },
  { vendor: "Garmin Connect Developer Program", fee: "Enterprise access on tailored commercial terms: contact vendor", status: "contact" },
  { vendor: "Oura API v2", fee: "Not stated; confirm terms with Oura", status: "contact" },
  { vendor: "WHOOP API", fee: "Not stated; confirm terms with WHOOP", status: "contact" },
  { vendor: "Epic on FHIR", fee: "Developer resources free; production terms set per organization: contact", status: "contact" },
  { vendor: "Guava Health", fee: "Included in Provider Dashboard contracts or contact Guava", status: "contact" },
] as const;

const A = (component: string, technology: string, basis: string, oneTime: number, monthly: number, scaling: string, mandatory = true, kind: LineItem["kind"] = "assumption"): LineItem => ({ component, technology, basis, oneTime, monthly, scaling, mandatory, kind });

/** Defaults are planning assumptions in USD to be replaced with quotes or provider calculators. */
export const SCENARIOS: Scenario[] = [
  { id: "prototype", name: "Prototype", users: 0, items: [
    A("Static demonstration", "GitHub Pages", "Free for public repos", 0, 0, "Fixed", true, "verified"),
    A("Source control & CI", "GitHub Actions (public repo)", "Free tier", 0, 0, "Fixed", true, "assumption"),
    A("AI-assisted development tools", "Founder's existing subscriptions", "Assumption", 0, 0, "Fixed", false),
  ] },
  { id: "mvp", name: "Commercial MVP", users: 1000, items: [
    A("Apple Developer Program", "App Store distribution, HealthKit", "USD 99/yr", 0, 99 / 12, "Fixed", true, "verified"),
    A("Google Play registration", "Play distribution, Health Connect", "USD 25 one-time", 25, 0, "Fixed", true, "verified"),
    A("API + worker", "Managed containers, Canadian region", "Assumption: small always-on service", 0, 60, "Steps up with load"),
    A("Database", "Managed PostgreSQL, encrypted, backups", "Assumption: small instance", 0, 50, "Steps up with data"),
    A("Logging & monitoring", "Cloud logging", "Assumption", 0, 20, "Per GB ingested"),
    A("Language-model usage", "Server-side model API", "Assumption: per active user", 0, 0, "Per user (see calculator)"),
    A("Privacy & regulatory review", "External counsel", "Contact provider", 0, 0, "One-off", true, "contact"),
    A("Security assessment", "Penetration test", "Contact provider", 0, 0, "One-off", true, "contact"),
  ] },
  { id: "production", name: "Production", users: 50000, items: [
    A("Apple Developer Program", "App Store distribution", "USD 99/yr", 0, 99 / 12, "Fixed", true, "verified"),
    A("Compute (HA, autoscaling)", "Managed containers, multi-zone", "Assumption", 0, 600, "Linear with active users"),
    A("Database (HA)", "Managed PostgreSQL, replicas", "Assumption", 0, 500, "Steps up with data"),
    A("Queue, storage, keys, logs", "Managed services", "Assumption", 0, 250, "Usage-based"),
    A("Clinical-record partner", "Aggregator / network", "Contact vendor", 0, 0, "Per contract", false, "contact"),
    A("Wearable partner programmes", "Garmin / Samsung", "Contact vendor", 0, 0, "Per contract", false, "contact"),
    A("Compliance programme", "Audits, DPIAs, counsel", "Contact provider", 0, 0, "Annual", true, "contact"),
  ] },
];

export const convert = (usd: number, cur: Cur, fx: number) => (cur === "USD" ? usd : usd * fx);

export function scenarioTotals(s: Scenario) {
  const oneTime = s.items.reduce((a, i) => a + i.oneTime, 0);
  const monthly = s.items.reduce((a, i) => a + i.monthly, 0);
  return { oneTime, monthly, annual: monthly * 12, firstYear: oneTime + monthly * 12, contactItems: s.items.filter((i) => i.kind === "contact").length };
}

export interface ScaleInputs { users: number; fixedMonthly: number; infraPerUser: number; aiPerActiveUser: number; activeShare: number }
export function scaleCost(i: ScaleInputs) {
  const active = i.users * i.activeShare;
  const infra = i.fixedMonthly + i.users * i.infraPerUser;
  const ai = active * i.aiPerActiveUser;
  const monthly = infra + ai;
  return { active, infra, ai, monthly, annual: monthly * 12, perUser: i.users ? monthly / i.users : 0 };
}

export interface RevenueInputs { users: number; premiumShare: number; premiumPrice: number; familyShare: number; familyPrice: number; reportShare: number; reportPrice: number; b2bContracts: number; b2bMonthly: number; storeFeeShare: number }
export function revenue(r: RevenueInputs, monthlyCost: number) {
  const consumer = r.users * (r.premiumShare * r.premiumPrice + r.familyShare * r.familyPrice + r.reportShare * r.reportPrice);
  const net = consumer * (1 - r.storeFeeShare) + r.b2bContracts * r.b2bMonthly;
  const mrr = net; const arr = mrr * 12;
  const grossMargin = mrr > 0 ? (mrr - monthlyCost) / mrr : 0;
  const perUserNet = r.users ? (consumer * (1 - r.storeFeeShare)) / r.users : 0;
  return { consumer, mrr, arr, grossMargin, perUserNet };
}

/** Smallest user count (in steps of 100) at which monthly net revenue covers monthly cost, or null if not reached by 1M. */
export function breakEven(r: Omit<RevenueInputs, "users">, cost: Omit<ScaleInputs, "users">): number | null {
  for (let u = 100; u <= 1_000_000; u += 100) {
    if (revenue({ ...r, users: u }, 0).mrr >= scaleCost({ ...cost, users: u }).monthly) return u;
  }
  return null;
}

export interface DevRole { role: string; months: number; monthlyRate: number }
export const devCost = (roles: DevRole[]) => roles.reduce((a, r) => a + r.months * r.monthlyRate, 0);
