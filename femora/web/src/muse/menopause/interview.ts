// The symptom interview: a small, explicit state machine that listens, clarifies one question at a time,
// notices combinations, explores other explanations, explains the evidence and offers a clinician summary.
//
//   DISCOVERY → CLARIFICATION → PATTERN_ANALYSIS → ALTERNATIVE_CAUSES → EVIDENCE_REVIEW → SUMMARY → FOLLOW_UP
//
// It is interruptible (a change of subject pauses it; "continue the symptom check" resumes it), never asks
// the same question twice, lets her skip anything, never diagnoses, never concludes a deficiency from
// symptoms, and states what can't be determined.
import { SYMPTOMS, symptomById } from "./ontology";
import { QUESTIONS, questionById } from "./questions";
import { ALTERNATIVES } from "./alternatives";
import { PATTERNS } from "./patterns";
import { DOMAIN_LABEL, EVIDENCE_LABEL, ONTOLOGY_VERSION, type EscalationLevel, type Question, type QuestionContext } from "./types";
import { detectSymptoms } from "./detect";
import { hash, norm } from "../engine/text";

export type InterviewStage = "DISCOVERY" | "CLARIFICATION" | "PATTERN_ANALYSIS" | "ALTERNATIVE_CAUSES" | "EVIDENCE_REVIEW" | "SUMMARY" | "FOLLOW_UP";
export interface InterviewState {
  version: 1;
  ontology: string;
  stage: InterviewStage;
  present: string[];          // symptom ids she reported, in order
  absent: string[];           // symptoms she said she doesn't have
  answers: Record<string, string>;
  asked: string[];
  skipped: string[];
  pending?: string;
  paused?: boolean;
  patternsShown: string[];
  escalationsShown: string[];
  startedTurn: number;
}

export const newInterview = (turn: number): InterviewState => ({ version: 1, ontology: ONTOLOGY_VERSION, stage: "DISCOVERY", present: [], absent: [], answers: {}, asked: [], skipped: [], patternsShown: [], escalationsShown: [], startedTurn: turn });

export const START = /\b(help me understand (the |my )?symptoms?|symptoms? i'?ve been (having|experiencing)|(do a |start a |run a )?symptom check|go through my symptoms|check (my|these) symptoms|identify patterns in my (cycle and )?symptoms|work out what'?s going on)\b/;
export const RESUME = /\b(continue|resume|back to|carry on with) (the |my )?(symptom|interview|questions)/;
export const SKIP = /^(skip|pass|next( question)?|i'?d rather not( say)?|prefer not to say|rather not|not comfortable answering|skip this question)\b/;
export const ASK_ALTERNATIVES = /\b(what else could (explain|cause) (this|it|these)|other (possible )?(explanations|causes)|could it be something else|is it (definitely|just) (the )?menopause)\b/;
export const ASK_EVIDENCE = /\b(how strong is the evidence|what'?s the evidence|is (this|that) (proven|linked to menopause)|evidence for (this|these))\b/;
export const ASK_SUMMARY = /\b(summary for my (doctor|gp|clinician|appointment)|prepare (a )?summary|clinician (report|summary)|doctor-ready|take to my (doctor|gp))\b/;
export const DEFICIENCY = /\b(deficien\w*|lacking (in )?(iron|vitamins?|b12)|low (in )?(iron|b12|vitamin d|folate)|(need|take) (a )?supplements?|(iron|b12|vitamin \w+|folate|magnesium|zinc) (supplements?|tablets|pills|injections)|vitamin (shortage|lack))\b/;

const name = (id: string) => symptomById(id)?.name.toLowerCase() ?? id;
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** Record symptoms she mentions in the first person, even on turns the interview doesn't answer. */
export function trackSymptoms(s: { turn: number; interview?: InterviewState }, raw: string) {
  const t = norm(raw);
  if (!/\b(i|i'm|i've|my|me)\b/.test(t) || /^(what|how|why|is|are|does|do|can|could|should|tell me about|explain)\b/.test(t)) return;
  const det = detectSymptoms(raw);
  if (!det.present.length && !det.absent.length) return;
  const iv = (s.interview ??= newInterview(s.turn));
  addSymptoms(iv, det.present, det.absent);
}

export function addSymptoms(iv: InterviewState, present: string[], absent: string[]): string[] {
  const fresh = present.filter((p) => !iv.present.includes(p));
  iv.present.push(...fresh);
  iv.absent = [...new Set([...iv.absent.filter((a) => !present.includes(a)), ...absent.filter((a) => !iv.present.includes(a))])];
  return fresh;
}

function ctxOf(iv: InterviewState, age?: number): QuestionContext {
  return { present: new Set(iv.present), absent: new Set(iv.absent), answers: iv.answers, age };
}

/** The most useful unanswered question: relevance to her symptoms, information gain, safety value, minus burden. */
export function nextQuestion(iv: InterviewState, age?: number): Question | undefined {
  const ctx = ctxOf(iv, age);
  const rel = new Map<string, number>();
  iv.present.forEach((sid, si) => symptomById(sid)?.questions.forEach((q, qi) => rel.set(q, Math.max(rel.get(q) ?? 0, 1 - qi * 0.08 - si * 0.04))));
  let best: { q: Question; s: number } | undefined;
  for (const [qid, r] of rel) {
    const q = questionById(qid);
    if (!q || iv.asked.includes(qid) || iv.skipped.includes(qid) || iv.answers[qid] !== undefined || q.skipIf?.(ctx)) continue;
    const s = 0.35 * r + 0.3 * q.gain + 0.25 * q.safety - 0.2 * q.burden;
    if (s >= 0.3 && (!best || s > best.s)) best = { q, s };
  }
  return best?.q;
}

export interface Escalation { level: EscalationLevel; advice: string; source: string }
export function escalationsFor(iv: InterviewState, text: string): Escalation[] {
  const t = norm(text) + " " + Object.values(iv.answers).join(" ");
  const out: Escalation[] = [];
  for (const sid of iv.present) for (const r of symptomById(sid)?.escalation ?? []) {
    const key = `${sid}:${r.source}:${r.level}`;
    if (!iv.escalationsShown.includes(key) && r.when.test(t) && !out.some((o) => o.advice === r.advice)) { out.push({ level: r.level, advice: r.advice, source: r.source }); iv.escalationsShown.push(key); }
  }
  // Answers to safety questions.
  if (iv.answers["palp-red-flags"] === "yes" && !iv.escalationsShown.includes("palp-answer")) { iv.escalationsShown.push("palp-answer"); out.push({ level: "emergency", source: "nhs-palpitations", advice: "Palpitations with chest pain, shortness of breath or feeling faint need emergency help: if this is happening now, call your local emergency number." }); }
  if (iv.answers["joint-red-flags"] === "yes" && !iv.escalationsShown.includes("joint-answer")) { iv.escalationsShown.push("joint-answer"); out.push({ level: "urgent", source: "nhs-joint-pain", advice: "A hot, red or swollen joint, or joint pain with a temperature, needs an urgent same-day appointment." }); }
  if (iv.answers["heavy-check"] === "yes" && !iv.escalationsShown.includes("heavy-answer")) { iv.escalationsShown.push("heavy-answer"); out.push({ level: "see-gp", source: "nhs-heavy", advice: "Needing to change protection every one to two hours is a heavy period, which is worth seeing a GP about. If you're soaking through every hour or feel faint, seek advice today." }); }
  if (iv.answers["morning-stiffness"] === "yes" && !iv.escalationsShown.includes("stiff-answer")) { iv.escalationsShown.push("stiff-answer"); out.push({ level: "see-gp", source: "nhs-joint-pain", advice: "Joints that stay stiff for more than 30 minutes after waking are worth getting checked by a GP." }); }
  if (iv.answers["urinary-burning"] === "yes" && !iv.escalationsShown.includes("uti-answer")) { iv.escalationsShown.push("uti-answer"); out.push({ level: "see-gp", source: "nhs-uti", advice: "Burning when you pee can be a urine infection, which a pharmacist or GP can check. With a high temperature or back pain, get urgent advice." }); }
  const order: Record<EscalationLevel, number> = { emergency: 0, urgent: 1, "see-gp": 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

export function newPatterns(iv: InterviewState) {
  const hits = (p: (typeof PATTERNS)[number]) => p.symptoms.filter((s) => iv.present.includes(s)).length;
  // Best-matching combination first, so "dry skin, thinning hair and brittle nails" isn't shown as the thyroid-and-cold pattern.
  return PATTERNS.filter((p) => !iv.patternsShown.includes(p.id) && hits(p) >= p.min).sort((a, b) => hits(b) - hits(a));
}

export function patternText(iv: InterviewState, pid: string): { text: string; sources: string[] } {
  const p = PATTERNS.find((x) => x.id === pid)!;
  iv.patternsShown.push(p.id);
  const have = p.symptoms.filter((s) => iv.present.includes(s)).map(name);
  const missing = p.missing.filter((q) => iv.answers[q] === undefined && !iv.skipped.includes(q)).map((q) => questionById(q)!.text.replace(/\?$/, "").toLowerCase()).slice(0, 2);
  const text = [`**A pattern worth noticing: ${list(have)}.** ${p.relationship}`,
    `Link with menopause: ${EVIDENCE_LABEL[p.menopause.evidence].toLowerCase()}. ${p.menopause.note}`,
    missing.length ? `Still unknown: ${missing.join("; ")}.` : "",
    `What a conversation can't tell: ${p.cannotDetermine}`].filter(Boolean).join("\n");
  return { text, sources: p.sources };
}

export function alternativesText(iv: InterviewState): { text: string; sources: string[] } {
  const scored = ALTERNATIVES.map((a) => ({ a, n: a.overlaps.filter((o) => iv.present.includes(o)).length })).filter((x) => x.n > 0).sort((x, y) => y.n - x.n).slice(0, 4);
  if (!scored.length) return { text: "I don't have enough symptoms noted yet to compare explanations. Tell me a bit more about what you've noticed.", sources: [] };
  const lines = scored.map(({ a }) => `- **${a.name}.** ${a.note} Usually looked into by ${a.checkedBy.replace(/\.$/, "")}.`);
  return { text: [`Several things can cause ${list(iv.present.slice(0, 4).map(name))}, so it's worth not assuming it's all menopause. Possibilities a clinician may consider:`, ...lines,
    "These are possibilities to discuss, not diagnoses. Symptoms alone can't tell them apart, and please don't start supplements or change medicines on the strength of this list."].join("\n"),
    sources: [...new Set(scored.flatMap(({ a }) => a.sources))] };
}

export function evidenceText(iv: InterviewState): { text: string; sources: string[] } {
  const rows = iv.present.map((id) => symptomById(id)!).map((s) => `- **${s.name}** (${DOMAIN_LABEL[s.domain].toLowerCase()}): ${EVIDENCE_LABEL[s.evidence]}. ${s.evidenceNote}`);
  return { text: ["How strongly each symptom you've mentioned is linked with perimenopause or menopause, in the sources I use:", ...rows,
    "A link at the population level doesn't show that menopause is the cause for you; other explanations can apply at the same time."].join("\n"),
    sources: [...new Set(iv.present.flatMap((id) => symptomById(id)!.sources))] };
}

export function deficiencyText(iv: InterviewState): { text: string; sources: string[] } {
  const tired = iv.present.includes("fatigue") ? "Tiredness" : "Symptoms like tiredness";
  return { text: [`${tired} can come from low iron, low vitamin B12 or folate, or a thyroid problem, as well as from poor sleep, stress and perimenopause. But symptoms alone can't show a deficiency.`,
    "Only a blood test can. Depending on your other symptoms, a clinician may consider a full blood count and ferritin (iron), vitamin B12 and folate, or thyroid function (TSH).",
    "Please don't start supplements or high doses because of symptoms alone: some, such as iron, can be harmful if you don't need them. If you already have results, I can help you understand what was measured."].join("\n\n"),
    sources: ["nhs-tired", "nhs-ida", "nhs-b12", "nhs-hypothyroid"] };
}

const DESCRIBE: Record<string, string> = { onset: "Started", frequency: "How often", severity: "Severity", progression: "Course", "time-of-day": "Worst time", "sleep-change": "Sleep", "night-sweats": "Night sweats or flushes waking her",
  "cycle-change": "Periods", "heavy-check": "Changing protection every 1-2 hours", "other-physical": "Also noticed", "mood-concentration": "Mood and concentration", medicines: "Medicines or supplements", "recent-tests": "Recent blood tests",
  impact: "Most affected", triggers: "Possible triggers", "weight-change": "Weight", "morning-stiffness": "Morning stiffness over 30 minutes", "joint-red-flags": "Hot, red or swollen joint", snoring: "Snoring or pauses in breathing",
  "palp-red-flags": "Palpitations with chest pain, breathlessness or faintness", "urinary-burning": "Burning when peeing", "dizzy-when": "Dizziness happens", age: "Age" };

/** A structured summary to take to an appointment: only what she reported, clearly separated from possibilities. */
export function clinicianSummary(iv: InterviewState, facts: string[]): { text: string; sources: string[] } {
  const byDomain = new Map<string, string[]>();
  for (const id of iv.present) { const s = symptomById(id)!; const d = DOMAIN_LABEL[s.domain]; byDomain.set(d, [...(byDomain.get(d) ?? []), s.name]); }
  const answers = Object.entries(iv.answers).filter(([k]) => DESCRIBE[k]).map(([k, v]) => `- ${DESCRIBE[k]}: ${v}`);
  const patterns = PATTERNS.filter((p) => p.symptoms.filter((s) => iv.present.includes(s)).length >= p.min);
  const alts = ALTERNATIVES.map((a) => ({ a, n: a.overlaps.filter((o) => iv.present.includes(o)).length })).filter((x) => x.n > 0).sort((x, y) => y.n - x.n).slice(0, 4).map((x) => x.a.name);
  // Facts that only repeat a reported symptom ("also mentioned: tiredness") are left out.
  const other = facts.filter((f) => { const d = detectSymptoms(f).present; return !d.length || d.some((id) => !iv.present.includes(id)); });
  const text = [
    "**Symptom summary for my appointment**", "**What I've reported (my own words, not a diagnosis):**",
    ...[...byDomain].map(([d, ss]) => `- ${d}: ${ss.join(", ")}`),
    iv.absent.length ? `- I don't have: ${iv.absent.map(name).join(", ")}` : "",
    answers.length ? "\n**Details:**" : "", ...answers,
    other.length ? `\n**Other things I mentioned:** ${other.join("; ")}` : "",
    patterns.length ? `\n**Combinations Muse noticed (to discuss, not conclusions):** ${patterns.map((p) => p.name.toLowerCase()).join("; ")}` : "",
    alts.length ? `\n**Other explanations I'd like to rule out:** ${alts.join(", ")}` : "",
    "\n**Things to ask about:**", "- Whether these symptoms could be related to perimenopause or menopause, and what else should be ruled out",
    alts.some((a) => /iron|thyroid|B12/.test(a)) ? "- Whether any blood tests would be useful, such as a blood count, ferritin, B12 or thyroid function" : "",
    "- Which treatment or support options would suit me",
    iv.skipped.length ? `\n(I chose not to answer: ${iv.skipped.map((q) => questionById(q)?.text.replace(/\?$/, "").toLowerCase()).join("; ")}.)` : "",
    "\nThis summary only contains what I told Muse. It isn't a diagnosis.",
  ].filter(Boolean).join("\n");
  return { text, sources: ["nhs-meno-symptoms"] };
}

const ACK = ["Thanks, that helps.", "Got it, thank you.", "Thank you, that's useful to know.", "Okay, I've noted that."];
export const ack = (seed: string, turn: number) => ACK[(hash(seed) + turn) % ACK.length];
export const SUMMARY_CHIPS = ["Prepare a summary for my doctor", "What else could explain this?", "How strong is the evidence?"];

export { SYMPTOMS, QUESTIONS, detectSymptoms };
