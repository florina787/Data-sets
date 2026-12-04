// Versioned, defensive storage helpers. Every stored object is wrapped in an envelope with a schema number;
// unreadable or unknown data is discarded safely instead of breaking the app.
import { prefix } from "../../lib/storage";

export type Area = "local" | "session";
const area = (a: Area): Storage | null => { try { return a === "local" ? localStorage : sessionStorage; } catch { return null; } };

export interface Envelope<T> { schema: number; savedAt: number; data: T }
export type ReadResult<T> = { ok: true; value: T; migrated: boolean } | { ok: false; reason: "missing" | "corrupt" | "unsupported-schema" };

export function readEnvelope<T>(a: Area, key: string, current: number, migrate?: (raw: unknown, schema: number | undefined) => T | null): ReadResult<T> {
  const st = area(a); if (!st) return { ok: false, reason: "missing" };
  const raw = st.getItem(prefix() + key);
  if (raw === null) return { ok: false, reason: "missing" };
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { st.removeItem(prefix() + key); return { ok: false, reason: "corrupt" }; }
  const env = parsed as Partial<Envelope<T>>;
  if (env && typeof env === "object" && !Array.isArray(env) && env.schema === current && "data" in env) return { ok: true, value: env.data as T, migrated: false };
  const m = migrate?.(Array.isArray(parsed) ? parsed : env?.data ?? parsed, Array.isArray(parsed) ? undefined : env?.schema);
  if (m) { writeEnvelope(a, key, current, m); return { ok: true, value: m, migrated: true }; }
  st.removeItem(prefix() + key);
  return { ok: false, reason: env?.schema && env.schema > current ? "unsupported-schema" : "corrupt" };
}

export function writeEnvelope<T>(a: Area, key: string, schema: number, data: T): boolean {
  const st = area(a); if (!st) return false;
  try { st.setItem(prefix() + key, JSON.stringify({ schema, savedAt: Date.now(), data } satisfies Envelope<T>)); return true; } catch { return false; }
}
export function removeKey(a: Area, key: string) { area(a)?.removeItem(prefix() + key); }
export function rawKey(a: Area, key: string) { return area(a)?.getItem(prefix() + key) ?? null; }
