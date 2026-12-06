import { describe, expect, it } from "vitest";
import { enqueue, initialSim, SIM_SOURCES, STAGES, step } from "../services/mockIntegrationService";
import { normalize } from "../services/normalizationService";
import { EXAMPLES } from "../data/fhirExamples";
import { breakEven, convert, devCost, revenue, scaleCost, SCENARIOS, scenarioTotals } from "../services/costService";
import { canRead, decide, initialConsent } from "../services/consentService";
import { baseline, forecastNextPeriod, scenarios } from "../services/intelligenceService";
import { INTEGRATIONS } from "../data/integrations";

const ex = (id: string) => EXAMPLES.find((e) => e.id === id)!;

describe("simulator", () => {
  it("runs one source through all stages and adds its kept records", () => {
    let s = enqueue(initialSim(), ["oura"]);
    for (let i = 0; i < 40 && s.running; i++) s = step(s);
    const src = SIM_SOURCES.find((x) => x.id === "oura")!;
    expect(s.done.oura).toBe(true);
    expect(s.timeline).toBe(src.records - src.duplicates - src.invalid);
    expect(s.log.length).toBeGreaterThanOrEqual(STAGES.length);
  });
  it("processes every source when all are queued", () => {
    let s = enqueue(initialSim(), SIM_SOURCES.map((x) => x.id));
    for (let i = 0; i < 500 && s.running; i++) s = step(s);
    expect(SIM_SOURCES.every((x) => s.done[x.id])).toBe(true);
  });
});

describe("normalization", () => {
  it("quarantines a numeric result with no unit", () => {
    const n = normalize(ex("lab-missing-unit"));
    expect(n.canonical).toBeNull();
    expect(n.checks.find((c) => c.check === "Unit")?.ok).toBe(false);
  });
  it("leaves RMSSD unmapped instead of reusing the SDNN code", () => {
    const n = normalize(ex("hc-hrv"));
    expect(n.mapping.status).toBe("unmapped");
    expect(n.canonical?.code).toBeNull();
  });
  it("does not map wrist temperature to body temperature", () => {
    expect(normalize(ex("apple-wrist-temp")).mapping.code).toBeUndefined();
  });
  it("marks a text-only lab as proposed, not verified", () => {
    expect(normalize(ex("fhir-tsh")).mapping.status).toBe("proposed");
  });
  it("converts Oura seconds to hours and keeps the original unit", () => {
    const c = normalize(ex("oura-sleep")).canonical!;
    expect(c.value).toBeCloseTo(6.3, 1); expect(c.unit).toBe("h"); expect(c.original_unit).toBe("s");
  });
  it("never invents SNOMED codes for conditions", () => {
    expect(normalize(ex("fhir-condition")).mapping.status).toBe("unmapped");
  });
});

describe("cost model", () => {
  it("converts currency with the given rate", () => { expect(convert(100, "CAD", 1.4)).toBeCloseTo(140); expect(convert(100, "USD", 1.4)).toBe(100); });
  it("sums scenario line items", () => {
    const t = scenarioTotals(SCENARIOS.find((s) => s.id === "mvp")!);
    expect(t.oneTime).toBe(25);
    expect(t.annual).toBeCloseTo(t.monthly * 12);
    expect(t.contactItems).toBeGreaterThan(0);
  });
  it("prototype costs nothing", () => { expect(scenarioTotals(SCENARIOS[0]).firstYear).toBe(0); });
  it("computes scale cost", () => {
    const r = scaleCost({ users: 1000, fixedMonthly: 100, infraPerUser: 0.1, aiPerActiveUser: 1, activeShare: 0.5 });
    expect(r.infra).toBeCloseTo(200); expect(r.ai).toBeCloseTo(500); expect(r.monthly).toBeCloseTo(700); expect(r.perUser).toBeCloseTo(0.7);
  });
  it("computes revenue net of store fees", () => {
    const r = revenue({ users: 1000, premiumShare: 0.1, premiumPrice: 10, familyShare: 0, familyPrice: 0, reportShare: 0, reportPrice: 0, b2bContracts: 1, b2bMonthly: 500, storeFeeShare: 0.15 }, 650);
    expect(r.mrr).toBeCloseTo(1000 * 0.85 + 500); expect(r.arr).toBeCloseTo(r.mrr * 12); expect(r.grossMargin).toBeCloseTo((1350 - 650) / 1350);
  });
  it("finds break-even or reports none", () => {
    const rv = { premiumShare: 0.1, premiumPrice: 10, familyShare: 0, familyPrice: 0, reportShare: 0, reportPrice: 0, b2bContracts: 0, b2bMonthly: 0, storeFeeShare: 0 };
    expect(breakEven(rv, { fixedMonthly: 1000, infraPerUser: 0, aiPerActiveUser: 0, activeShare: 0 })).toBe(1000);
    expect(breakEven({ ...rv, premiumShare: 0 }, { fixedMonthly: 1, infraPerUser: 0, aiPerActiveUser: 0, activeShare: 0 })).toBeNull();
  });
  it("sums development roles", () => { expect(devCost([{ role: "a", months: 2, monthlyRate: 10 }, { role: "b", months: 1, monthlyRate: 5 }])).toBe(25); });
});

describe("consent", () => {
  it("revoking stops reads and queues deletion", () => {
    let s = decide(initialConsent(), "wearables:read", "granted");
    s = decide(s, "muse:use", "granted");
    expect(canRead(s, "wearables:read", true)).toBe(true);
    s = decide(s, "wearables:read", "revoked");
    expect(canRead(s, "wearables:read", true)).toBe(false);
    expect(s.purged).toContain("wearables:read");
    expect(s.log.map((e) => e.decision)).toEqual(["granted", "granted", "revoked"]);
  });
  it("can't revoke what was never granted", () => {
    const s = decide(initialConsent(), "labs:read", "revoked");
    expect(s.decisions["labs:read"]).toBe("pending"); expect(s.log).toHaveLength(0);
  });
  it("Muse needs its own scope", () => {
    const s = decide(initialConsent(), "labs:read", "granted");
    expect(canRead(s, "labs:read")).toBe(true); expect(canRead(s, "labs:read", true)).toBe(false);
  });
});

describe("intelligence", () => {
  it("baseline needs at least 14 days", () => { expect(baseline("rhr").ready).toBe(true); });
  it("forecast window contains its centre", () => { const f = forecastNextPeriod(); expect(f.earliest <= f.start && f.start <= f.latest).toBe(true); });
  it("every scenario states it is not causation", () => { for (const s of scenarios()) expect(s.notCausation.length).toBeGreaterThan(20); });
});

describe("integration catalogue", () => {
  it("every green or amber integration cites a source", () => {
    for (const i of INTEGRATIONS.filter((x) => x.availability !== "grey")) expect(i.sources.length, i.id).toBeGreaterThan(0);
  });
});
