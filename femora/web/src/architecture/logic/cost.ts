// Cost model for the platform options. It contains NO vendor prices: every amount is an input the team
// enters from its own quotes. "Example inputs" are round illustrative numbers for demonstrating the
// arithmetic, clearly labelled as such in the UI.

export type Component = "hosting" | "backend" | "database" | "monitoring" | "nativeApps" | "vendorApis" | "clinicalNetwork" | "compliance" | "model";
export const COMPONENTS: Record<Component, { label: string; help: string }> = {
  hosting: { label: "Public website hosting", help: "GitHub Pages is free for this public demo, but it is not intended for commercial SaaS." },
  backend: { label: "Secure API backend", help: "Servers for accounts, consent, tokens and webhooks." },
  database: { label: "Encrypted database & backups", help: "Managed PostgreSQL with encryption, backups and region choice." },
  monitoring: { label: "Monitoring & security tooling", help: "Logs, alerts, vulnerability scanning." },
  nativeApps: { label: "Native app programmes & releases", help: "Developer programme fees, device testing, store releases." },
  vendorApis: { label: "Wearable vendor agreements", help: "Any fees in vendor agreements. None were verified, so enter quotes." },
  clinicalNetwork: { label: "Clinical record network partner", help: "Fees for an Individual Access Services or network partner." },
  compliance: { label: "Compliance, legal & audits", help: "DPIAs, penetration tests, regulatory advice." },
  model: { label: "Hosted language model", help: "Zero with the local engine. Enter a per-conversation cost only if a server-side model is adopted." },
};

export type Strategy = "A" | "B" | "C" | "D";
export const STRATEGIES: Record<Strategy, { name: string; tier: "low-cost" | "balanced" | "enterprise" | "enterprise+"; summary: string; includes: Component[] }> = {
  A: { name: "Local-first web", tier: "low-cost", summary: "Today's app: everything on the device, no accounts, no real records leave the phone.", includes: ["hosting"] },
  B: { name: "Platforms + secure backend", tier: "balanced", summary: "Native apps read Apple Health / Health Connect with consent; a secure backend holds accounts and consent.", includes: ["hosting", "backend", "database", "monitoring", "nativeApps", "compliance"] },
  C: { name: "Plus vendor APIs & Clinical Lens", tier: "enterprise", summary: "Adds selected wearable vendor APIs and production lab-report processing.", includes: ["hosting", "backend", "database", "monitoring", "nativeApps", "vendorApis", "compliance", "model"] },
  D: { name: "Plus clinical record networks", tier: "enterprise+", summary: "Adds patient-authorised record access through an approved network partner.", includes: ["hosting", "backend", "database", "monitoring", "nativeApps", "vendorApis", "clinicalNetwork", "compliance", "model"] },
};

export interface CostInputs {
  users: number;                         // registered users
  activeShare: number;                   // 0–1, monthly active
  conversationsPerActive: number;        // per month
  fixed: Record<Component, number>;      // per month, currency units
  perActiveUser: { storage: number; vendorApis: number; support: number };   // per active user per month
  modelPerConversation: number;          // per conversation
  pricePerPayingUser: number;            // per month
  payingShare: number;                   // 0–1 of active users
}
export interface Scenario { cost: number; volume: number }
export const SCENARIOS: Record<"low" | "base" | "high", Scenario> = { low: { cost: 0.8, volume: 0.5 }, base: { cost: 1, volume: 1 }, high: { cost: 1.5, volume: 2 } };

export const zeroInputs = (): CostInputs => ({
  users: 1000, activeShare: 0.4, conversationsPerActive: 20,
  fixed: { hosting: 0, backend: 0, database: 0, monitoring: 0, nativeApps: 0, vendorApis: 0, clinicalNetwork: 0, compliance: 0, model: 0 },
  perActiveUser: { storage: 0, vendorApis: 0, support: 0 }, modelPerConversation: 0, pricePerPayingUser: 0, payingShare: 0.1,
});
/** Round illustrative numbers to demonstrate the arithmetic. Not quotes, not vendor prices. */
export const exampleInputs = (): CostInputs => ({
  users: 10000, activeShare: 0.4, conversationsPerActive: 20,
  fixed: { hosting: 0, backend: 1000, database: 500, monitoring: 300, nativeApps: 200, vendorApis: 1000, clinicalNetwork: 2000, compliance: 2000, model: 0 },
  perActiveUser: { storage: 0.05, vendorApis: 0.1, support: 0.2 }, modelPerConversation: 0.01, pricePerPayingUser: 10, payingShare: 0.1,
});

export interface CostResult { fixed: number; variable: number; total: number; perActiveUser: number; revenue: number; net: number; activeUsers: number; breakEvenUsers: number | null; lines: { label: string; amount: number }[] }

export function monthlyCost(i: CostInputs, strategy: Strategy, sc: Scenario = SCENARIOS.base): CostResult {
  const inc = new Set(STRATEGIES[strategy].includes);
  const active = Math.max(0, i.users * sc.volume * clamp01(i.activeShare));
  const lines: { label: string; amount: number }[] = [];
  let fixed = 0;
  for (const c of Object.keys(COMPONENTS) as Component[]) {
    if (!inc.has(c) || c === "model") continue;
    const a = Math.max(0, i.fixed[c]) * sc.cost; fixed += a; lines.push({ label: COMPONENTS[c].label, amount: a });
  }
  const perUser = (inc.has("backend") ? i.perActiveUser.storage + i.perActiveUser.support : 0) + (inc.has("vendorApis") ? i.perActiveUser.vendorApis : 0)
    + (inc.has("model") ? i.modelPerConversation * i.conversationsPerActive : 0);
  const variablePerUser = Math.max(0, perUser) * sc.cost;
  const variable = variablePerUser * active;
  if (variable) lines.push({ label: "Per-user costs", amount: variable });
  const revenuePerActive = Math.max(0, i.pricePerPayingUser) * clamp01(i.payingShare);
  const revenue = revenuePerActive * active;
  const total = fixed + variable;
  // Break-even in registered users: fixed / (margin per active user × active share).
  const margin = revenuePerActive - variablePerUser;
  const breakEvenUsers = margin > 0 && i.activeShare > 0 ? Math.ceil(fixed / (margin * clamp01(i.activeShare))) : fixed === 0 && margin >= 0 ? 0 : null;
  return { fixed, variable, total, perActiveUser: active ? total / active : 0, revenue, net: revenue - total, activeUsers: Math.round(active), breakEvenUsers, lines };
}
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
