// Metadata storage. Three categories are kept apart:
//   A. operational metadata (latency, intent category, errors): this repository, opt-in, no message text.
//   B. conversation metadata (topic, summary, follow-up state): stored with the conversation itself.
//   C. personal health information (cycles, symptoms): the app's own records, never copied here.
import type { OperationalEvent, FeedbackEvent } from "../engine/metadataManager";
import { readEnvelope, removeKey, writeEnvelope } from "./schema";

export interface MetadataRepository {
  readonly kind: "local" | "remote";
  readonly available: boolean;
  record(e: OperationalEvent | FeedbackEvent): Promise<void>;
  list(): Promise<(OperationalEvent | FeedbackEvent)[]>;
  clear(): Promise<void>;
}

export const METADATA_SCHEMA = 1;
const KEY = "muse:metrics";
const CAP = 500;

/** Keeps operational metadata in this browser only, and only after the user turns on local diagnostics. */
export class LocalMetadataRepository implements MetadataRepository {
  readonly kind = "local" as const;
  constructor(private consented: () => boolean) {}
  get available() { return this.consented(); }
  async record(e: OperationalEvent | FeedbackEvent) {
    if (!this.consented()) return;
    const list = await this.list();
    writeEnvelope("local", KEY, METADATA_SCHEMA, [...list, e].slice(-CAP));
  }
  async list() { const r = readEnvelope<(OperationalEvent | FeedbackEvent)[]>("local", KEY, METADATA_SCHEMA); return r.ok ? r.value : []; }
  async clear() { removeKey("local", KEY); }
}

/** Interface for a future secure backend. It refuses to work until a real, authenticated endpoint exists. */
export class RemoteMetadataRepository implements MetadataRepository {
  readonly kind = "remote" as const;
  constructor(private endpoint?: string) {}
  get available() { return false; }   // no FEMORA backend is deployed; see docs/MUSE_ENGINE.md
  async record(): Promise<void> { throw new Error(`Remote metadata is not configured${this.endpoint ? "" : " (no endpoint)"}.`); }
  async list(): Promise<never[]> { return []; }
  async clear(): Promise<void> { /* nothing stored remotely */ }
}
