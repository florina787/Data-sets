// Validation used by the normalization workbench and the ingestion simulator.
export const isIsoTimestamp = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(s) && !Number.isNaN(Date.parse(s));
export const isFiniteNumber = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
/** A numeric result is never interpreted without a unit. */
export const hasUnit = (u: unknown): u is string => typeof u === "string" && u.trim().length > 0;
