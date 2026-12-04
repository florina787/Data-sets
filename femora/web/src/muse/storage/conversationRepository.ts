// Conversation persistence. With "keep history" off (the default), conversations live only in this browser tab
// (sessionStorage) and disappear when it closes. With it on, they're kept in this browser's local storage.
// Nothing is sent anywhere. Demo mode always uses its own synthetic namespace.
import { isDemo } from "../../lib/storage";
import type { ConversationState, Confidence, Intent, ResponseType, SafetyLevel, SlotKey, Timings } from "../engine/types";
import { newState, restoreState } from "../engine/contextManager";
import { readEnvelope, removeKey, writeEnvelope, type Area } from "./schema";

export interface MessageMeta {
  type: ResponseType; intent: Intent; topic?: string; sources: string[]; suggestions: string[];
  followUp?: { slot: SlotKey; question: string }; safety: SafetyLevel; confidence: Confidence; timings: Timings; provider: string;
  stopped?: boolean; feedback?: "helpful" | "not-helpful"; actions?: { kind: "open" | "log-symptom"; label: string; payload: string }[];
}
export interface StoredMessage { id: string; role: "user" | "assistant"; text: string; at: number; meta?: MessageMeta }
export interface StoredConversation { id: string; title: string; createdAt: number; updatedAt: number; archived: boolean; messages: StoredMessage[]; state: ConversationState; prevState?: ConversationState }

export const CONVERSATION_SCHEMA = 2;
export const LIMITS = { conversations: 50, messages: 400 };
const key = (profileId: string) => `muse:conversations:${profileId}`;
const legacyKey = (profileId: string) => `conversations:${profileId}`;

interface LegacyMessage { id: string; role: "user" | "assistant"; text: string; at: number; sources?: string[] }
interface LegacyConversation { id: string; title: string; messages: LegacyMessage[]; archived: boolean; updatedAt: number }

/** Schema 1 (the earlier copilot's array of conversations) → schema 2. */
export function migrateConversations(raw: unknown): StoredConversation[] | null {
  if (!Array.isArray(raw)) return null;
  try {
    return (raw as LegacyConversation[]).filter((c) => c && typeof c.id === "string" && Array.isArray(c.messages)).map((c) => ({
      id: c.id, title: String(c.title ?? "Conversation"), createdAt: c.messages[0]?.at ?? c.updatedAt ?? Date.now(), updatedAt: c.updatedAt ?? Date.now(), archived: !!c.archived,
      messages: c.messages.filter((m) => m && (m.role === "user" || m.role === "assistant")).map((m) => ({ id: String(m.id), role: m.role, text: String(m.text ?? ""), at: Number(m.at) || Date.now() })),
      state: newState(),
    }));
  } catch { return null; }
}

export interface LoadResult { conversations: StoredConversation[]; area: Area; notice?: "migrated" | "corrupt" }

export function areaFor(keepHistory: boolean): Area { return keepHistory || isDemo() ? "local" : "session"; }

export function loadConversations(profileId: string, keepHistory: boolean): LoadResult {
  const a = areaFor(keepHistory);
  let r = readEnvelope<StoredConversation[]>(a, key(profileId), CONVERSATION_SCHEMA, migrateConversations);
  let notice: LoadResult["notice"];
  if (!r.ok && r.reason === "missing" && a === "local") {
    // Earlier versions saved history locally by default; bring it across once, then remove the old key.
    const legacy = readEnvelope<StoredConversation[]>("local", legacyKey(profileId), CONVERSATION_SCHEMA, migrateConversations);
    if (legacy.ok) { writeEnvelope(a, key(profileId), CONVERSATION_SCHEMA, legacy.value); removeKey("local", legacyKey(profileId)); r = legacy; notice = "migrated"; }
  }
  if (r.ok) return { conversations: r.value.map((c) => ({ ...c, state: restoreState(c.state) })), area: a, notice: notice ?? (r.migrated ? "migrated" : undefined) };
  return { conversations: [], area: a, notice: r.reason === "corrupt" || r.reason === "unsupported-schema" ? "corrupt" : undefined };
}

export function saveConversations(profileId: string, keepHistory: boolean, list: StoredConversation[]) {
  const trimmed = list.slice(0, LIMITS.conversations).map((c) => ({ ...c, messages: c.messages.slice(-LIMITS.messages) }));
  writeEnvelope(areaFor(keepHistory), key(profileId), CONVERSATION_SCHEMA, trimmed);
}

/** Move history between tab-only and device storage when the setting changes. */
export function moveConversations(profileId: string, from: boolean, to: boolean) {
  if (from === to) return;
  const { conversations } = loadConversations(profileId, from);
  removeKey(areaFor(from), key(profileId));
  if (to || isDemo()) saveConversations(profileId, to, conversations);
  else saveConversations(profileId, false, conversations);
}

export function deleteAllConversations(profileId: string) {
  for (const a of ["local", "session"] as Area[]) { removeKey(a, key(profileId)); }
  removeKey("local", legacyKey(profileId));
}

export function exportConversations(list: StoredConversation[]) {
  return JSON.stringify({ exportedAt: new Date().toISOString(), schema: CONVERSATION_SCHEMA, note: "FEMORA Muse conversations exported from this browser.", conversations: list.map(({ state, ...c }) => ({ ...c, summary: state.summary })) }, null, 2);
}
