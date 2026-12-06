export const fmtMoney = (n: number, cur: "USD" | "CAD" = "USD", digits = 0) =>
  new Intl.NumberFormat("en-CA", { style: "currency", currency: cur, currencyDisplay: "code", maximumFractionDigits: digits, minimumFractionDigits: digits }).format(Number.isFinite(n) ? n : 0);
export const fmtNum = (n: number, digits = 0) => new Intl.NumberFormat("en-CA", { maximumFractionDigits: digits }).format(Number.isFinite(n) ? n : 0);
export const fmtCompact = (n: number) => new Intl.NumberFormat("en-CA", { notation: "compact", maximumFractionDigits: 1 }).format(n);
export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
export const fmtTime = (d: Date) => d.toTimeString().slice(0, 8);
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Deterministic PRNG so the synthetic dataset is identical on every visit and in tests. */
export function mulberry32(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
