// Builds metadata records. Operational records contain categories and timings only: never message text,
// never extracted health facts.
import type { Confidence, Intent, ResponseType, SafetyLevel, SlotKey, Timings, Turn } from "./types";

export const METADATA_VERSION = 1;
export interface OperationalEvent {
  schema: typeof METADATA_VERSION; kind: "turn"; sessionId: string; conversationId: string; messageId: string; at: number;
  language: string; intent: Intent; topic?: string; responseType: ResponseType; followUpCategory?: SlotKey; followUpAnswered?: boolean;
  sources: string[]; safety: SafetyLevel; confidence: Confidence; latency: Timings; provider: string; error?: string; feature: "muse-chat";
}
export interface FeedbackEvent { schema: typeof METADATA_VERSION; kind: "feedback"; sessionId: string; conversationId: string; messageId: string; at: number; rating: "helpful" | "not-helpful" }

let SESSION = "";
/** Anonymous per-tab id. Not linked to the profile, not stored across visits. */
export function sessionId() {
  if (SESSION) return SESSION;
  try { SESSION = sessionStorage.getItem("femora:muse-session") ?? ""; } catch { /* ignore */ }
  if (!SESSION) { SESSION = Math.random().toString(36).slice(2, 12); try { sessionStorage.setItem("femora:muse-session", SESSION); } catch { /* ignore */ } }
  return SESSION;
}

export function turnEvent(t: Turn, ids: { conversationId: string; messageId: string }, extra: { followUpAnswered?: boolean; error?: string; language?: string } = {}): OperationalEvent {
  return { schema: METADATA_VERSION, kind: "turn", sessionId: sessionId(), conversationId: ids.conversationId, messageId: ids.messageId, at: Date.now(),
    language: extra.language ?? (typeof navigator !== "undefined" ? navigator.language : "en"), intent: t.intent, topic: t.topic, responseType: t.type,
    followUpCategory: t.followUp?.slot, followUpAnswered: extra.followUpAnswered, sources: t.sources, safety: t.safety.level, confidence: t.confidence,
    latency: t.timings, provider: t.provider, error: extra.error, feature: "muse-chat" };
}
export const feedbackEvent = (ids: { conversationId: string; messageId: string }, rating: FeedbackEvent["rating"]): FeedbackEvent =>
  ({ schema: METADATA_VERSION, kind: "feedback", sessionId: sessionId(), ...ids, at: Date.now(), rating });

/** Fields that must never appear in operational metadata. Checked by tests. */
export const FORBIDDEN_METADATA_FIELDS = ["text", "message", "content", "facts", "summary", "name", "email", "age", "symptoms"];
