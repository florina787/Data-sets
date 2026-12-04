import { describe, expect, it } from "vitest";
import { monthlyCost, exampleInputs, zeroInputs, SCENARIOS, STRATEGIES } from "../architecture/logic/cost";
import { extractResults, toObservation, toDiagnosticReport, SYNTHETIC_REPORT, collectedDate } from "../architecture/logic/labReport";
import { VENDORS } from "../architecture/data/vendors";
import { REGIONS } from "../architecture/data/regions";
import { DATASETS } from "../architecture/data/evidence";
import { LAYERS, FLOWS } from "../architecture/data/layers";
import { ROADMAP } from "../architecture/data/roadmap";
import { REFERENCES } from "../architecture/data/references";

describe("cost model", () => {
  it("has no built-in prices: default inputs cost nothing", () => {
    for (const s of Object.keys(STRATEGIES) as (keyof typeof STRATEGIES)[]) expect(monthlyCost(zeroInputs(), s).total).toBe(0);
  });
  it("only counts components a strategy includes", () => {
    const i = exampleInputs();
    expect(monthlyCost(i, "A").fixed).toBe(i.fixed.hosting);
    expect(monthlyCost(i, "D").fixed).toBeGreaterThan(monthlyCost(i, "C").fixed);
    expect(monthlyCost(i, "C").fixed).toBeGreaterThan(monthlyCost(i, "B").fixed);
  });
  it("computes totals, scenarios and break-even correctly", () => {
    const i = { ...zeroInputs(), users: 1000, activeShare: 0.5, fixed: { ...zeroInputs().fixed, backend: 1000 }, perActiveUser: { storage: 1, vendorApis: 0, support: 0 }, pricePerPayingUser: 10, payingShare: 0.5 };
    const r = monthlyCost(i, "B");
    expect(r.activeUsers).toBe(500);
    expect(r.variable).toBe(500);
    expect(r.total).toBe(1500);
    expect(r.revenue).toBe(2500);
    // margin per active user = 5 - 1 = 4; active share 0.5 → 2 per registered user → 1000 / 2 = 500
    expect(r.breakEvenUsers).toBe(500);
    expect(monthlyCost(i, "B", SCENARIOS.high).total).toBeGreaterThan(r.total);
    expect(monthlyCost(i, "B", SCENARIOS.low).total).toBeLessThan(r.total);
  });
  it("reports no break-even when each user loses money", () => {
    const i = { ...exampleInputs(), pricePerPayingUser: 0 };
    expect(monthlyCost(i, "C").breakEvenUsers).toBeNull();
  });
});

describe("Clinical Lens extraction", () => {
  const rows = extractResults(SYNTHETIC_REPORT);
  const by = (n: RegExp) => rows.find((r) => n.test(r.name))!;
  it("extracts every result row with its source span", () => {
    expect(rows).toHaveLength(6);
    for (const r of rows) expect(SYNTHETIC_REPORT.slice(r.span[0], r.span[1])).toBe(r.raw);
  });
  it("flags against the report's own range", () => {
    expect(by(/FSH/).flag).toBe("above");
    expect(by(/Ferritin/).flag).toBe("below");
    expect(by(/TSH/).flag).toBe("within");
  });
  it("never interprets a number without a unit and never fills a missing value", () => {
    expect(by(/Haemoglobin/).check).toBe("missing-unit");
    expect(by(/Haemoglobin/).flag).toBeNull();
    expect(by(/Vitamin D/).check).toBe("missing-value");
    expect(by(/Vitamin D/).value).toBeNull();
    expect(toObservation(by(/Haemoglobin/), "2026-11-18")).toBeNull();
    expect(toObservation(by(/Vitamin D/), "2026-11-18")).toBeNull();
  });
  it("normalises confirmed results to synthetic, preliminary FHIR-shaped resources", () => {
    const o = toObservation(by(/FSH/), collectedDate(SYNTHETIC_REPORT))!;
    expect(o.resourceType).toBe("Observation");
    expect(o.status).toBe("preliminary");
    expect(o.valueQuantity).toEqual({ value: 28.4, unit: "IU/L" });
    expect(o.meta.tag.map((t) => t.code)).toContain("synthetic");
    expect(toDiagnosticReport([o], "2026-11-18").result).toEqual([{ reference: `Observation/${o.id}` }]);
  });
  it("is clearly marked synthetic", () => expect(SYNTHETIC_REPORT).toMatch(/SYNTHETIC DEMONSTRATION REPORT - NOT A REAL PATIENT/));
});

describe("registries", () => {
  it("every vendor entry has a source URL, verification date and status", () => {
    expect(VENDORS.length).toBeGreaterThanOrEqual(10);
    for (const v of VENDORS) {
      expect(v.url).toMatch(/^https:\/\//);
      expect(v.verified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(v.access.length).toBeGreaterThan(0);
      expect(JSON.stringify(v)).not.toMatch(/\$\d|USD|€\d|£\d/);   // no invented prices
    }
  });
  it("no vendor claims diagnosis of pregnancy, PCOS, endometriosis or menopause", () => {
    expect(JSON.stringify(VENDORS)).not.toMatch(/diagnos/i);
  });
  it("every region fact and dataset cites an https source", () => {
    for (const r of REGIONS) for (const f of r.facts) expect(f.url).toMatch(/^https:\/\//);
    for (const d of DATASETS) expect(d.url).toMatch(/^https:\/\//);
    for (const g of REFERENCES) for (const [, u] of g.items) expect(u).toMatch(/^https:\/\//);
  });
  it("architecture has 13 layers and every flow uses known layers", () => {
    expect(LAYERS).toHaveLength(13);
    const ids = new Set(LAYERS.map((l) => l.id));
    for (const f of FLOWS) for (const p of f.path) expect(ids.has(p)).toBe(true);
    expect(ROADMAP.map((p) => p.n)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});
