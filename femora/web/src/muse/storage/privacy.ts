// Muse privacy settings: explicit, versioned, off by default. Stored locally because they are preferences, not health data.
import { readEnvelope, writeEnvelope } from "./schema";

export interface MusePrivacy {
  keepHistory: boolean;        // save conversations on this device between visits (otherwise: this tab only)
  localDiagnostics: boolean;   // keep anonymous quality metrics (no message text) on this device
  hostedModel: boolean;        // allow sending conversation context to a configured FEMORA backend (none exists yet)
}
export const DEFAULT_PRIVACY: MusePrivacy = { keepHistory: false, localDiagnostics: false, hostedModel: false };
const KEY = "muse:privacy";
export const PRIVACY_SCHEMA = 1;

export function loadPrivacy(): MusePrivacy {
  const r = readEnvelope<MusePrivacy>("local", KEY, PRIVACY_SCHEMA);
  return r.ok ? { ...DEFAULT_PRIVACY, ...r.value } : DEFAULT_PRIVACY;
}
export function savePrivacy(p: MusePrivacy) { writeEnvelope("local", KEY, PRIVACY_SCHEMA, p); }
