// Measured, not guessed: every stage of a turn is timed with the browser's high-resolution clock.
import type { Timings } from "./types";

export const BUDGET_MS = { intent: 5, retrieval: 10, total: 60 };   // local engine targets; see docs/MUSE_ENGINE.md
const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

export function stopwatch() {
  const start = now(); let last = start;
  const t: Partial<Timings> = {};
  return {
    lap(stage: keyof Omit<Timings, "totalMs">) { const n = now(); t[stage] = (t[stage] ?? 0) + (n - last); last = n; },
    done(): Timings {
      const r = (x?: number) => Math.round((x ?? 0) * 100) / 100;
      return { safetyMs: r(t.safetyMs), intentMs: r(t.intentMs), contextMs: r(t.contextMs), retrievalMs: r(t.retrievalMs), planMs: r(t.planMs), providerMs: r(t.providerMs), qualityMs: r(t.qualityMs), totalMs: r(now() - start) };
    },
  };
}

export function percentile(values: number[], p: number) {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
}
