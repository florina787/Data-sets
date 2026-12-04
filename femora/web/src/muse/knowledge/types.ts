import type { Category, Fact, SlotKey } from "../engine/types";

export type Evidence = "established" | "emerging" | "mixed";
export type SafetyClass = "general" | "see-clinician-if" | "sensitive";
type Facts = Partial<Record<SlotKey, Fact>>;

/** One reviewed piece of knowledge. Content is plain, sourced and conservative; facets add context the user gave. */
export interface KnowledgeEntry {
  id: string;
  title: string;
  category: Category;
  /** Words and phrases that identify the topic. Weighted 2 if multi-word, 1 if single word. */
  patterns: string[];
  /** Short, direct answer: the first thing Muse says. */
  short: string;
  /** Explanation, one point per item. Shown in full for detailed questions, trimmed for simple ones. */
  detail: string[];
  caveats?: string[];
  /** Signs that mean "see a clinician". Phrased as observations, never diagnoses. */
  seeCare?: string[];
  sources: string[];
  evidence: Evidence;
  /** Notes on where evidence is still emerging, shown when the user asks about research. */
  emerging?: string;
  reviewed: string;
  safety: SafetyClass;
  related: string[];
  /** Follow-up slots that would improve a personal answer, with relevance 0-1. */
  slots?: Partial<Record<SlotKey, number>>;
  /** Questions the user may want to ask next. */
  suggestions: string[];
  /** Personalisation using facts the user supplied. Returns null when it has nothing to add. */
  personalize?: (f: Facts) => string | null;
}

export const REVIEWED = "2026-12-04";
