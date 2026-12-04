// Follow-up decision engine: asks at most one question, only when the answer would materially improve the reply.
import type { ConversationState, Intent, SlotKey } from "./types";
import type { KnowledgeEntry } from "../knowledge";

interface Candidate { question: string; why: string; gain: number; safety: number; intrusive: number }
export const CANDIDATES: Partial<Record<SlotKey, Candidate>> = {
  duration: { question: "How long has this been going on?", why: "That helps tell a short-term blip from a pattern worth checking.", gain: 0.8, safety: 0.4, intrusive: 0.1 },
  age: { question: "Would you mind telling me your age?", why: "It changes which explanations are most likely.", gain: 0.8, safety: 0.3, intrusive: 0.35 },
  pregnancyPossible: { question: "Is there any chance you could be pregnant?", why: "It's the first thing to rule out when periods change.", gain: 0.6, safety: 0.7, intrusive: 0.55 },
  hormonalContraception: { question: "Are you using any hormonal contraception, like the pill, an implant or a hormonal coil?", why: "These often change bleeding patterns.", gain: 0.5, safety: 0.1, intrusive: 0.4 },
  bleedingAmount: { question: "On your heaviest days, roughly how often do you need to change a pad or tampon?", why: "That's the clearest way to judge how heavy it is.", gain: 0.8, safety: 0.8, intrusive: 0.3 },
  otherSymptoms: { question: "Have you noticed anything else alongside it, such as night sweats, dizziness or low mood?", why: "Other symptoms change what's most likely.", gain: 0.6, safety: 0.5, intrusive: 0.2 },
  severity: { question: "How much is it affecting you: mild, or bad enough to stop you doing things?", why: "That decides whether it's worth seeing someone soon.", gain: 0.7, safety: 0.6, intrusive: 0.1 },
  timing: { question: "Does it tend to happen at a particular point in your cycle, like the week before your period?", why: "Timing is the key to telling PMS apart from other causes.", gain: 0.7, safety: 0.1, intrusive: 0.1 },
  sleepHours: { question: "Roughly how many hours of sleep are you getting most nights?", why: "It helps separate short sleep from other causes of tiredness.", gain: 0.7, safety: 0.1, intrusive: 0.1 },
  frequency: { question: "How often is it happening?", why: "Frequency helps judge how much it's affecting you.", gain: 0.6, safety: 0.2, intrusive: 0.1 },
  cycleLength: { question: "Do you know roughly how many days there are between your periods?", why: "That shows whether your cycle is in the usual range.", gain: 0.6, safety: 0.1, intrusive: 0.1 },
  goal: { question: "What would you most like this to help with: energy, strength, sleep or something else?", why: "So the plan fits what matters to you.", gain: 0.6, safety: 0, intrusive: 0.05 },
};

const PERSONAL: Intent[] = ["personal-health", "symptom-explanation", "cycle", "menopause", "follow-up", "plan"];
export const THRESHOLD = 0.42;
export const MAX_PER_TOPIC = 2;

export interface FollowUpDecision { slot: SlotKey; question: string; why: string; score: number }

/** Score each candidate; return the single best one, or null when a direct answer is better. */
export function chooseFollowUp(e: KnowledgeEntry | undefined, intent: Intent, s: ConversationState, opts: { hypothetical: boolean; brief: boolean }): FollowUpDecision | null {
  if (!e?.slots || !PERSONAL.includes(intent) || opts.hypothetical) return null;
  const askedOnTopic = s.asked.filter((a) => a.topic === e.id).length;
  if (askedOnTopic >= MAX_PER_TOPIC) return null;                       // enough questions: answer with what we have
  if (opts.brief && askedOnTopic >= 1) return null;
  const known = (k: SlotKey) => !!s.facts[k];
  const alreadyAsked = (k: SlotKey) => s.asked.some((a) => a.slot === k);  // never ask the same thing twice
  let best: FollowUpDecision | null = null;
  // A plan only needs to know what it's for; diagnostic questions don't belong in a plan.
  const slots = (intent === "plan" ? Object.entries({ goal: 0.8 }) : Object.entries(e.slots)) as [SlotKey, number][];
  if (intent === "plan" && !["exercise", "nutrition", "bone-health"].includes(e.id)) return null;
  for (const [slot, relevance] of slots) {
    const c = CANDIDATES[slot];
    if (!c || known(slot) || alreadyAsked(slot)) continue;
    if (slot === "pregnancyPossible" && (Number(s.facts.age?.value) >= 55 || s.facts.periodsStopped)) continue;
    if (c.intrusive >= 0.5 && relevance < 0.6) continue;                // sensitive questions need a strong reason
    const score = 0.35 * relevance + 0.3 * c.gain + 0.25 * c.safety - 0.2 * c.intrusive;
    if (score >= THRESHOLD && (!best || score > best.score)) best = { slot, question: c.question, why: c.why, score };
  }
  return best;
}
