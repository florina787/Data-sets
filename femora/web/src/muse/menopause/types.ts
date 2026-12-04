// Types for the menopause symptom ontology, question library, alternative-cause catalogue and pattern catalogue.
// Content lives in data files (ontology.ts, questions.ts, alternatives.ts, patterns.ts) and is checked by
// validate.ts, so knowledge is never hidden inside a prompt.

export const ONTOLOGY_VERSION = "1.0.0";
export const ONTOLOGY_REVIEWED = "2026-12-04";

export type Domain =
  | "vasomotor" | "emotional" | "cognitive" | "sleep" | "musculoskeletal" | "energy"
  | "skin-hair-nails" | "genitourinary" | "metabolic" | "menstrual";

export const DOMAIN_LABEL: Record<Domain, string> = {
  vasomotor: "Hot flushes and sweats", emotional: "Emotional wellbeing", cognitive: "Thinking and memory", sleep: "Sleep",
  musculoskeletal: "Joints and muscles", energy: "Energy and whole-body", "skin-hair-nails": "Skin, hair and nails",
  genitourinary: "Vaginal, bladder and sexual health", metabolic: "Weight and metabolism", menstrual: "Periods and reproductive health",
};

/**
 * How strongly Muse's reviewed sources link a symptom to perimenopause or menopause.
 * - guideline: listed as a perimenopause/menopause symptom in national guidance (NHS, NICE).
 * - observational: linked in observational research, but not listed in guidance.
 * - preliminary: early or inconsistent evidence.
 * - insufficient: Muse's reviewed sources don't establish a specific link. The symptom is still real and worth discussing.
 * - not-applicable: the item is not a symptom (for example a lab finding).
 */
export type EvidenceLevel = "guideline" | "observational" | "preliminary" | "insufficient" | "not-applicable";
export const EVIDENCE_LABEL: Record<EvidenceLevel, string> = {
  guideline: "Listed in national guidance", observational: "Observational research association", preliminary: "Preliminary evidence",
  insufficient: "Insufficient evidence of a specific link", "not-applicable": "Not applicable",
};

export type Stage = "any" | "perimenopause" | "menopause" | "postmenopause" | "early-or-induced";
export type ImpactArea = "sleep" | "work" | "relationships" | "daily-life" | "exercise" | "mood";

/** Shared scales for every symptom (the user can always skip). */
export const SEVERITY_SCALE = ["mild", "moderate", "severe"] as const;
export const FREQUENCY_SCALE = ["occasionally", "weekly", "most days", "daily", "several times a day"] as const;
export const ONSET_OPTIONS = ["in the last few weeks", "1 to 3 months ago", "3 to 12 months ago", "over a year ago"] as const;
export const PROGRESSION_OPTIONS = ["getting worse", "about the same", "getting better", "comes and goes"] as const;

export type EscalationLevel = "emergency" | "urgent" | "see-gp";
export interface EscalationRule {
  /** Words in the conversation that, together with this symptom, need the advice below. */
  when: RegExp;
  level: EscalationLevel;
  advice: string;
  source: string;
}

export interface Symptom {
  id: string;
  name: string;                         // preferred plain-language clinical name
  domain: Domain;
  synonyms: string[];                   // everyday phrases (lower case), used for detection
  multilingual: { es: string[]; fr: string[] };
  explanation: string;                  // patient-friendly, one or two sentences
  stage: Stage[];
  stageContext: string;
  /** Other symptoms (ids) often reported with it. */
  associated: string[];
  /** Alternative-cause ids (alternatives.ts) that can produce it. */
  alternatives: string[];
  /** Question ids (questions.ts), in rough order of usefulness. */
  questions: string[];
  impacts: ImpactArea[];
  evidence: EvidenceLevel;
  evidenceNote: string;
  sources: string[];                    // sourceRegistry ids
  escalation: EscalationRule[];
  /** True for emotional symptoms: a description of how she feels, never a mental-health diagnosis. */
  notADiagnosis?: boolean;
  reviewed: string;
}

export interface AlternativeCause {
  id: string;
  name: string;
  overlaps: string[];                   // symptom ids
  note: string;                         // how it can look similar; never a diagnosis
  checkedBy: string;                    // how a clinician usually looks into it
  sources: string[];
}

export type AnswerValue = string;
export interface Question {
  id: string;
  text: string;
  why: string;
  options: string[];                    // shown as selectable chips; free text always allowed
  /** Parses a free-text or chip answer. Returns undefined when the message doesn't answer it. */
  parse: (t: string) => AnswerValue | undefined;
  gain: number;                         // 0-1: how much the answer changes what's useful to say
  safety: number;                       // 0-1: how much it helps spot something that needs care
  burden: number;                       // 0-1: effort or intrusiveness
  sensitive?: boolean;                  // always offer "skip"
  /** Skip the question when this condition holds (e.g. already known). */
  skipIf?: (ctx: QuestionContext) => boolean;
}
export interface QuestionContext { present: Set<string>; absent: Set<string>; answers: Record<string, AnswerValue>; age?: number }

export interface Pattern {
  id: string;
  name: string;
  symptoms: string[];                   // symptom ids; matched when at least `min` are present
  min: number;
  relationship: string;                 // how they can relate, stated with uncertainty
  missing: string[];                    // question ids that would help most
  alternatives: string[];               // alternative-cause ids
  menopause: { evidence: EvidenceLevel; note: string };
  discuss: string;                      // the clinical conversation it may be worth having
  cannotDetermine: string;
  sources: string[];
}
