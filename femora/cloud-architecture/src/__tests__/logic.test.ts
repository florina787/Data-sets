import { describe, expect, it } from "vitest";
import { profileInputs, storage, fmtBytes } from "../logic/storage";
import { estimate, FREE_ALERT, type CostInputs } from "../logic/cost";
import { classify, route, type Policy } from "../logic/routing";
import { syntheticSurvey, inspect, prepare, analyse } from "../logic/research";
import { inferenceMemoryGb, MODELS } from "../logic/models";
import { simulate } from "../logic/growth";
import { mockRaw, normalise } from "../logic/wearables";

const base: CostInputs = { users: 500, dauShare: 0.35, apiCallsPerDau: 40, payloadKb: 8, objectGb: 5, dbGb: 2, backupMultiplier: 2, modelRequestsPerDau: 3, tokensIn: 1500, tokensOut: 300, inference: "local", canadianRegion: true };
const pol: Policy = { localModel: "L", hostedModel: "H", allowHosted: true, userConsentHosted: true, confidenceThreshold: 0.95, costCeilingUsd: 10, spentUsd: 0, estCostPerHostedCall: 0.01, requestsToday: 0, dailyLimit: 100 };

describe("storage", () => {
  it("separates logical and billable storage, with a 10 GB minimum", () => {
    const r = storage(profileInputs("A", 10));
    expect(r.billableDbGb).toBe(10);
    expect(r.logicalGb).toBeGreaterThan(r.databaseGb);
  });
  it("scales linearly with users", () => {
    const a = storage(profileInputs("B", 1000)), b = storage(profileInputs("B", 2000));
    expect(b.databaseGb).toBeCloseTo(a.databaseGb * 2, 6);
  });
  it("profile C moves raw wearable events to object storage", () => {
    const c = storage(profileInputs("C", 1000));
    expect(c.objectGb).toBeGreaterThan(c.databaseGb);
  });
  it("formats units", () => { expect(fmtBytes(0.5)).toBe("500 MB"); expect(fmtBytes(2500)).toBe("2.50 TB"); });
});

describe("cost", () => {
  it("zero scenario is $0 and warns above 100 users", () => {
    const r = estimate("gcp", "zero", base); expect(r.total).toBe(0); expect(r.warnings.length).toBeGreaterThan(0);
  });
  it("never shows managed PostgreSQL as free", () => {
    for (const p of ["gcp", "aws"] as const) { const r = estimate(p, "budget", base); expect(r.lines.find((l) => l.key === "database")!.usd).toBeGreaterThan(0); expect(r.exceedsFree).toBe(true); }
  });
  it("warns that Canadian GCS buckets get no free tier", () => {
    expect(estimate("gcp", "budget", base).warnings.join(" ")).toMatch(/us-east1/);
  });
  it("production costs more than budget", () => { expect(estimate("aws", "production", base).total).toBeGreaterThan(estimate("aws", "budget", base).total); });
  it("alert text is exact", () => { expect(FREE_ALERT).toBe("Your projected workload exceeds the configured free allowance. Review the cost before deploying."); });
});

describe("routing", () => {
  it("urgent → E even when rate-limited", () => { expect(route(classify("I have chest pain"), { ...pol, requestsToday: 100 }).route).toBe("E"); });
  it("calculation → A", () => { expect(route(classify("How many days was my last cycle?"), pol).route).toBe("A"); });
  it("evidence → B", () => { expect(route(classify("What does research say about HRT?"), pol).route).toBe("B"); });
  it("no consent keeps personal data local", () => { const f = classify("Compare my sleep step by step in detail please"); expect(route(f, { ...pol, userConsentHosted: false }).route).toBe("C"); expect(route(f, pol).route).toBe("D"); });
  it("cost ceiling blocks hosted", () => { expect(route(classify("Compare my sleep step by step in detail"), { ...pol, costCeilingUsd: 0 }).route).toBe("C"); });
  it("rate limit blocks non-urgent", () => { expect(route(classify("hello"), { ...pol, requestsToday: 100 }).blocked).toBeTruthy(); });
});

describe("research pipeline", () => {
  const raw = syntheticSurvey(600, 42); const ins = inspect(raw);
  it("detects injected duplicates and outliers", () => { expect(ins.duplicates).toBeGreaterThanOrEqual(3); expect(JSON.stringify(ins)).toMatch(/150|outlier/i); });
  it("preparation dedupes and logs provenance", () => { const p = prepare(raw); expect(p.rows.length).toBeLessThan(raw.length); expect(p.log.length).toBeGreaterThan(0); });
  it("analysis runs", () => { expect(analyse(prepare(raw)).stageDist.length).toBe(3); });
});

describe("models, growth, wearables", () => {
  it("4B at Q4 with 8k context fits in < 6 GB", () => { const m = MODELS[0]; const gb = inferenceMemoryGb(m, "Q4_K_M", 8192)!.total; expect(gb).toBeGreaterThan(2); expect(gb).toBeLessThan(6); });
  it("growth adds components", () => { expect(simulate(100000, "gcp").nodes.length).toBeGreaterThan(simulate(1, "gcp").nodes.length); });
  it("all mock devices normalise", () => { for (const d of ["apple", "samsung", "fitbit", "garmin", "oura"] as const) for (const r of mockRaw(d)) expect(normalise(d, r)).toHaveProperty("metric"); });
});
