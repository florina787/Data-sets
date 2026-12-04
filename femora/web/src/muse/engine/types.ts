import type { InterviewState } from "../menopause/interview";
// Core types for the Muse conversation engine. Health calculations, safety and metadata live in separate modules.

export type Intent =
  | "greeting" | "thanks" | "general-question" | "personal-health" | "education" | "symptom-explanation"
  | "cycle" | "menopause" | "emotional-support" | "research" | "terminology" | "follow-up" | "clarification"
  | "comparison" | "plan" | "summary" | "crisis" | "ambiguous" | "personal-data" | "companion" | "correction";

export type Category =
  | "menstrual" | "cycle" | "pms" | "perimenopause" | "menopause" | "sleep" | "nutrition" | "exercise"
  | "emotional" | "terminology" | "research" | "care";

/** Facts Muse may learn during a conversation. Only filled from what the user explicitly says. */
export type SlotKey =
  | "duration" | "frequency" | "age" | "severity" | "cycleLength" | "periodsStopped" | "pregnancyPossible"
  | "sleepHours" | "otherSymptoms" | "goal" | "hormonalContraception" | "bleedingAmount" | "country" | "timing";

export interface Fact { key: SlotKey; value: string; raw: string; messageId: string; at: number }

export interface AskedQuestion { slot: SlotKey; topic: string; turn: number; answered: boolean }

export interface ConversationState {
  version: 1;
  turn: number;
  topic?: string;             // knowledge-entry id currently under discussion
  previousTopic?: string;
  topicsDiscussed: string[];
  lastSymptom?: string;
  facts: Partial<Record<SlotKey, Fact>>;
  asked: AskedQuestion[];
  pending?: AskedQuestion;    // the single question Muse is waiting on
  summary: string;            // rolling summary of older turns (no raw quotes)
  preferences: { brief?: boolean };
  disclaimerTurn?: number;    // last turn a "not a diagnosis" note was shown
  openerTurns: Record<string, number>;
  safety?: { level: SafetyLevel; turn: number };
  lastIntent?: Intent;
  wearableNoted?: boolean;
  /** The general health topic (MedlinePlus id) Muse last answered about, for "tell me more". */
  libTopic?: string;
  /** The symptom interview, when one is under way (menopause/interview.ts). */
  interview?: InterviewState;
}

export type SafetyLevel = "none" | "distress" | "crisis" | "emergency" | "urgent" | "medication" | "eating" | "abuse" | "pregnancy";

export interface SafetyResult {
  level: SafetyLevel;
  override: boolean;          // true: replaces normal generation
  reason: string;             // rule id, for metadata and tests
  text?: string;
  sources?: string[];
}

export type ResponseType =
  | "safety" | "factual" | "detailed" | "personal-concern" | "comparison" | "plan" | "summary" | "emotional"
  | "uncertain" | "clarify" | "companion" | "personal-data" | "greeting";

export type Confidence = "high" | "medium" | "low";

export interface EngineMessage { id: string; role: "user" | "assistant"; text: string; at: number }

export interface Turn {
  text: string;
  type: ResponseType;
  intent: Intent;
  topic?: string;
  sources: string[];
  suggestions: string[];
  followUp?: { slot: SlotKey; question: string; why?: string };
  safety: SafetyResult;
  confidence: Confidence;
  actions?: { kind: "open" | "log-symptom"; label: string; payload: string }[];
  timings: Timings;
  provider: string;
  quality: string[];          // quality-check notes (fixed issues)
  /** Symptom interview stage and the question asked this turn, if any. */
  interview?: { stage: string; question?: string };
}

export interface Timings { safetyMs: number; intentMs: number; contextMs: number; retrievalMs: number; planMs: number; providerMs: number; qualityMs: number; totalMs: number }
