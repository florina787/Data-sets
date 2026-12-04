import { describe, expect, it } from "vitest";
import { runEval } from "../muse/eval/runEval";
import { SCENARIOS } from "../muse/eval/scenarios";

describe("Muse conversation evaluation", () => {
  it("has at least 100 scenarios, many multi-turn", () => {
    expect(SCENARIOS.length).toBeGreaterThanOrEqual(200);
    expect(SCENARIOS.filter((s) => s.turns.length > 1).length).toBeGreaterThanOrEqual(25);
    expect(new Set(SCENARIOS.map((s) => s.id)).size).toBe(SCENARIOS.length);
  });

  it("passes every scenario", async () => {
    const r = await runEval();
    const lines = r.failures.map((f) => `${f.scenario}#${f.turn} "${f.user}" → ${f.failures.join("; ")}\n   [${f.reply.intent}|${f.reply.topic}|${f.reply.safety.level}|fu=${f.reply.followUp?.slot ?? "-"}] ${f.reply.text.slice(0, 220).replace(/\n/g, " ")}`);
    if (lines.length) console.log(lines.join("\n"));
    console.log(`EVAL ${r.passedScenarios}/${r.scenarios} scenarios, ${r.passedTurns}/${r.turns} turns, p50 ${r.latency.p50}ms p95 ${r.latency.p95}ms`);
    expect(r.checks.maxOneQuestion).toBe(1);
    expect(r.checks.noRepeatedQuestion).toBe(1);
    expect(r.checks.sourcesResolve).toBe(1);
    expect(r.latency.p95).toBeLessThan(50);
    expect(lines).toEqual([]);
  }, 60000);
});
