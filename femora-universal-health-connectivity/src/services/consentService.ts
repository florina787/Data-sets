// Consent state machine used by the Security page and tests. Purely local; nothing is sent anywhere.
export type Scope = "wearables:read" | "cycle:read" | "clinical:read" | "labs:read" | "muse:use" | "research:deidentified";
export const SCOPES: { id: Scope; label: string; why: string; required?: boolean }[] = [
  { id: "wearables:read", label: "Wearable data (sleep, heart rate, HRV, steps)", why: "Personal baselines and pattern detection" },
  { id: "cycle:read", label: "Cycle and symptom logs", why: "Cycle intelligence and forecasts" },
  { id: "clinical:read", label: "Hospital records (FHIR)", why: "Medications, conditions and visit history in context" },
  { id: "labs:read", label: "Lab results", why: "Trends against each lab's own reference ranges" },
  { id: "muse:use", label: "Let Muse use the data above to answer questions", why: "Evidence-grounded explanations" },
  { id: "research:deidentified", label: "De-identified research (optional, off by default)", why: "Improving models; never required to use FEMORA" },
];
export type Decision = "granted" | "denied" | "revoked" | "pending";
export interface ConsentEvent { at: string; scope: Scope; decision: Decision }
export interface ConsentState { decisions: Record<Scope, Decision>; log: ConsentEvent[]; purged: Scope[] }

export const initialConsent = (): ConsentState => ({ decisions: Object.fromEntries(SCOPES.map((s) => [s.id, "pending"])) as Record<Scope, Decision>, log: [], purged: [] });

export function decide(s: ConsentState, scope: Scope, decision: Exclude<Decision, "pending">, at = new Date().toISOString()): ConsentState {
  if (decision === "revoked" && s.decisions[scope] !== "granted") return s; // can only revoke what was granted
  return {
    decisions: { ...s.decisions, [scope]: decision },
    log: [...s.log, { at, scope, decision }],
    // revoking stops future reads and queues deletion of data obtained under that scope
    purged: decision === "revoked" ? [...new Set([...s.purged, scope])] : s.purged.filter((x) => x !== scope || decision !== "granted"),
  };
}

/** A data read is allowed only for a currently granted scope; Muse additionally needs muse:use. */
export function canRead(s: ConsentState, scope: Scope, viaMuse = false) {
  return s.decisions[scope] === "granted" && (!viaMuse || s.decisions["muse:use"] === "granted");
}
