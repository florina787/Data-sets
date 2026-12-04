import type { Fact } from "../engine/types";
export const ageOf = (f?: Fact) => (f ? Number(f.value) : undefined);
/** Duration facts are stored in days. */
export const daysOf = (f?: Fact) => (f ? Number(f.value) : undefined);
export const humanDays = (d: number) => d >= 365 ? `${Math.round(d / 365 * 10) / 10} years`.replace(".0 ", " ") : d >= 60 ? `${Math.round(d / 30)} months` : d >= 14 ? `${Math.round(d / 7)} weeks` : `${d} days`;
