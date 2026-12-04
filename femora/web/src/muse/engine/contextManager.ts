// Structured conversation context. Facts come only from what the user explicitly said; hypotheticals
// ("what about at 45?") are applied to one answer and never stored. Older turns live in a rolling summary.
import type { ConversationState, EngineMessage, Fact, Intent, SlotKey } from "./types";
import type { Extraction } from "./entities";
import type { Hit } from "./retrieval";
import { entry } from "../knowledge";
import { humanDays } from "../knowledge/helpers";

export const newState = (): ConversationState => ({ version: 1, turn: 0, topicsDiscussed: [], facts: {}, asked: [], summary: "", preferences: {}, openerTurns: {} });

/** Validate a stored state; anything unexpected yields a fresh state instead of crashing. */
export function restoreState(raw: unknown): ConversationState {
  const s = raw as ConversationState | undefined;
  return s && s.version === 1 && typeof s.turn === "number" && s.facts && Array.isArray(s.asked) ? s : newState();
}

export interface TopicResolution { topic?: string; changed: boolean; inherited: boolean }

export function resolveTopic(intent: Intent, hits: Hit[], s: ConversationState, elliptical: boolean): TopicResolution {
  const top = hits[0];
  const current = hits.find((h) => h.entry.id === s.topic);
  if (top && top.score >= 1.5) {
    // Keep the current topic when it scores close to the best hit: a related word shouldn't derail the thread.
    if (current && current.score >= top.score * 0.8) return { topic: current.entry.id, changed: false, inherited: false };
    if (elliptical && s.topic && top.score < 3 && entry(s.topic)?.related.includes(top.entry.id)) return { topic: s.topic, changed: false, inherited: true };
    return { topic: top.entry.id, changed: top.entry.id !== s.topic, inherited: false };
  }
  if ((elliptical || intent === "follow-up" || intent === "clarification" || intent === "correction" || intent === "summary" || intent === "plan" || intent === "thanks") && s.topic)
    return { topic: s.topic, changed: false, inherited: true };
  return { topic: undefined, changed: false, inherited: false };
}

const LABEL: Record<SlotKey, string> = {
  duration: "for", frequency: "frequency", age: "age", severity: "severity", cycleLength: "cycle length", periodsStopped: "periods stopped",
  pregnancyPossible: "pregnancy possible", sleepHours: "sleep", otherSymptoms: "also mentioned", goal: "goal", hormonalContraception: "hormonal contraception",
  bleedingAmount: "bleeding", country: "location", timing: "timing",
};
export function describeFact(f: Fact): string {
  switch (f.key) {
    case "duration": return `going on for about ${humanDays(Number(f.value))}`;
    case "age": return `age ${f.value}`;
    case "sleepHours": return `sleeping about ${f.value} hours`;
    case "cycleLength": return `cycles of about ${f.value} days`;
    case "pregnancyPossible": return f.value === "yes" ? "pregnancy is possible" : "pregnancy isn't possible";
    case "hormonalContraception": return f.value === "yes" ? "using hormonal contraception" : "not using hormonal contraception";
    default: return `${LABEL[f.key]}: ${f.value}`;
  }
}

/** Apply one user turn. Returns the next state (the input is not mutated). */
export function applyUserTurn(prev: ConversationState, msg: EngineMessage, x: Extraction, intent: Intent, topic: TopicResolution): { state: ConversationState; learned: Fact[]; corrected: Fact[] } {
  const s: ConversationState = structuredClone(prev);
  s.turn += 1;
  s.lastIntent = intent;
  const learned: Fact[] = []; const corrected: Fact[] = [];
  for (const [k, v] of Object.entries(x.facts) as [SlotKey, { value: string; raw: string }][]) {
    if (k === "otherSymptoms" && s.facts.otherSymptoms) {   // symptoms accumulate rather than overwrite
      const merged = [...new Set([...s.facts.otherSymptoms.value.split(", "), ...v.value.split(", ")])].join(", ");
      s.facts.otherSymptoms = { ...s.facts.otherSymptoms, value: merged };
      continue;
    }
    const fact: Fact = { key: k, value: v.value, raw: v.raw, messageId: msg.id, at: msg.at };
    if (s.facts[k] && s.facts[k]!.value !== v.value) corrected.push(fact); else if (!s.facts[k]) learned.push(fact);
    s.facts[k] = fact;
  }
  // A yes/no reply fills the pending boolean question.
  if (s.pending && !x.facts[s.pending.slot] && (x.yes || x.no) && ["pregnancyPossible", "hormonalContraception", "periodsStopped"].includes(s.pending.slot)) {
    const f: Fact = { key: s.pending.slot, value: x.yes ? "yes" : "no", raw: x.yes ? "yes" : "no", messageId: msg.id, at: msg.at };
    s.facts[s.pending.slot] = f; learned.push(f);
  }
  if (s.pending) {
    const answered = !!s.facts[s.pending.slot] && s.facts[s.pending.slot]!.messageId === msg.id;
    s.asked = s.asked.map((a) => (a.slot === s.pending!.slot && a.turn === s.pending!.turn ? { ...a, answered } : a));
    s.pending = undefined;
  }
  if (x.brief) s.preferences.brief = true;
  if (/\b(more detail|longer answers|tell me more)\b/i.test(msg.text)) s.preferences.brief = false;
  if (x.symptoms.length) s.lastSymptom = x.symptoms[0];
  if (topic.topic && topic.topic !== s.topic) { s.previousTopic = s.topic; s.topic = topic.topic; }
  if (topic.topic && !s.topicsDiscussed.includes(topic.topic)) s.topicsDiscussed.push(topic.topic);
  s.summary = summarize(s);
  return { state: s, learned, corrected };
}

/** Rolling summary built from structured state, never from raw quotes, so it stays short and factual. */
export function summarize(s: ConversationState): string {
  const topics = s.topicsDiscussed.map((t) => entry(t)?.title.toLowerCase()).filter(Boolean);
  const facts = (Object.values(s.facts) as Fact[]).filter((f) => f.key !== "country").map(describeFact);
  const open = s.asked.filter((a) => !a.answered).map((a) => LABEL[a.slot]);
  return [topics.length ? `Topics: ${topics.join(", ")}.` : "", facts.length ? `She has told me: ${facts.join("; ")}.` : "", open.length ? `Not yet known: ${open.join(", ")}.` : ""].filter(Boolean).join(" ");
}

/** What a hosted model would receive: the rolling summary plus the last few messages, not the whole history. */
export function contextWindow(history: EngineMessage[], s: ConversationState, recent = 6) {
  return { summary: s.summary, recent: history.slice(-recent).map((m) => ({ role: m.role, text: m.text.slice(0, 1200) })) };
}
