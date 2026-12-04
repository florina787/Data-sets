// Connects the symptom interview to a conversation turn. Two entry points:
//  - interviewStep: handles turns that belong to the interview (starting it, answering or skipping its
//    question, asking for a summary, other explanations, the evidence, or a deficiency). Returns null otherwise.
//  - appendInterviewQuestion: when Muse answers a first-person symptom report and has no question of its own,
//    adds the single most useful interview question.
import type { ConversationState, Intent } from "../engine/types";
import { norm } from "../engine/text";
import { detectSymptoms } from "./detect";
import { questionById } from "./questions";
import { symptomById } from "./ontology";
import {
  ack, addSymptoms, alternativesText, ASK_ALTERNATIVES, ASK_EVIDENCE, ASK_SUMMARY, clinicianSummary, DEFICIENCY, deficiencyText, escalationsFor, evidenceText,
  newInterview, newPatterns, nextQuestion, patternText, RESUME, SKIP, START, SUMMARY_CHIPS, type InterviewState,
} from "./interview";

export interface InterviewReply { text: string; sources: string[]; suggestions: string[]; type: "personal-concern" | "detailed" | "summary"; question?: { id: string; text: string; why: string } }
interface StepInput { text: string; state: ConversationState; intent: Intent; firstPerson: boolean; brief: boolean; hasReviewedTopic: boolean; facts: string[] }

const SKIP_CHIP = "Skip this question";
const EDUCATIONAL = /^(what|how|why|when|is|are|does|do|can|could|should|tell me about|explain)\b/;
const MAX_ANSWERS = 6;
const age = (s: ConversationState) => (s.facts.age ? Number(s.facts.age.value) : undefined);

function escalationLines(iv: InterviewState, text: string) {
  const es = escalationsFor(iv, text);
  return { lines: es.map((e) => `**${e.level === "emergency" ? "Please act now" : e.level === "urgent" ? "Please get advice today" : "Worth checking"}:** ${e.advice}`), sources: es.map((e) => e.source) };
}

/** Ask the next question, or offer the summary when there's enough to go on. */
function continueInterview(iv: InterviewState, s: ConversationState, brief: boolean, parts: string[], sources: string[]): InterviewReply {
  const pats = newPatterns(iv);
  if (pats.length) { const p = patternText(iv, pats[0].id); parts.push(p.text); sources.push(...p.sources); iv.stage = "PATTERN_ANALYSIS"; }
  const answered = Object.keys(iv.answers).length;
  const q = answered < MAX_ANSWERS ? nextQuestion(iv, age(s)) : undefined;
  if (!q) {
    iv.pending = undefined;
    if (!pats.length) iv.stage = "PATTERN_ANALYSIS";
    parts.push("I have a clearer picture now. When you're ready, I can put together a summary for your doctor, look at what else could explain this, or show how strong the evidence is.");
    return { text: parts.join("\n\n"), sources: [...new Set(sources)], suggestions: SUMMARY_CHIPS, type: "personal-concern" };
  }
  iv.pending = q.id; iv.asked.push(q.id);
  if (!pats.length) iv.stage = "CLARIFICATION";
  parts.push(`${q.text}${brief ? "" : ` ${q.why}`}`);
  return { text: parts.join("\n\n"), sources: [...new Set(sources)], suggestions: [...q.options.filter((o) => o !== "Skip"), SKIP_CHIP], type: "personal-concern", question: { id: q.id, text: q.text, why: q.why } };
}

/** A reviewed topic answers one subject well; several symptoms across areas, or a warning sign, need the interview instead. */
function needsInterview(present: string[], text: string) {
  if (present.length >= 3) return true;
  if (new Set(present.map((id) => symptomById(id)!.domain)).size > 1) return true;
  const probe = newInterview(0); addSymptoms(probe, present, []);
  return escalationsFor(probe, text).length > 0;
}

export function interviewStep(si: StepInput): InterviewReply | null {
  const t = norm(si.text);
  const det = detectSymptoms(si.text);
  const s = si.state;
  let iv = s.interview;
  const active = !!iv && iv.present.length > 0;

  // Requests that move the interview to a later stage.
  if (active && (ASK_SUMMARY.test(t) || si.intent === "summary")) {
    addSymptoms(iv!, det.present, det.absent);
    iv!.stage = "SUMMARY"; iv!.pending = undefined;
    const r = clinicianSummary(iv!, si.facts);
    iv!.stage = "FOLLOW_UP";
    return { ...r, suggestions: ["What else could explain this?", "How strong is the evidence?", "Help me prepare for an appointment"], type: "summary" };
  }
  if (active && ASK_ALTERNATIVES.test(t)) { addSymptoms(iv!, det.present, det.absent); iv!.stage = "ALTERNATIVE_CAUSES"; iv!.pending = undefined; return { ...alternativesText(iv!), suggestions: ["How strong is the evidence?", "Prepare a summary for my doctor"], type: "detailed" }; }
  if (active && ASK_EVIDENCE.test(t)) { addSymptoms(iv!, det.present, det.absent); iv!.stage = "EVIDENCE_REVIEW"; iv!.pending = undefined; return { ...evidenceText(iv!), suggestions: ["What else could explain this?", "Prepare a summary for my doctor"], type: "detailed" }; }

  // "Could this be a deficiency?": never concluded from symptoms.
  if (DEFICIENCY.test(t)) {
    iv = s.interview ??= newInterview(s.turn);
    addSymptoms(iv, det.present, det.absent); iv.paused = false;
    const d = deficiencyText(iv);
    const parts = [d.text];
    if (iv.answers["recent-tests"] === undefined && !iv.asked.includes("recent-tests")) {
      const q = questionById("recent-tests")!; iv.pending = q.id; iv.asked.push(q.id); iv.stage = "CLARIFICATION";
      parts.push(`${q.text}`);
      return { text: parts.join("\n\n"), sources: d.sources, suggestions: [...q.options, SKIP_CHIP], type: "personal-concern", question: { id: q.id, text: q.text, why: q.why } };
    }
    return { text: parts.join("\n\n"), sources: d.sources, suggestions: SUMMARY_CHIPS, type: "personal-concern" };
  }

  const parts: string[] = []; const sources: string[] = [];
  if (START.test(t) || (iv?.paused && RESUME.test(t))) {
    iv = s.interview ??= newInterview(s.turn);
    iv.paused = false;
    const fresh = addSymptoms(iv, det.present, det.absent);
    if (!iv.present.length) {
      iv.stage = "DISCOVERY";
      return { text: "Of course. Let's go through it together, one step at a time, and you can skip anything you'd rather not answer. I won't jump to conclusions or assume it's menopause.\n\nIn your own words, what have you been noticing?",
        sources: [], suggestions: ["I'm exhausted all the time", "I'm anxious and waking at night", "My joints ache and I have brain fog", "My periods have changed"], type: "personal-concern" };
    }
    parts.push(fresh.length ? `Thank you. I've noted ${fresh.map((f) => symptomById(f)!.name.toLowerCase()).join(", ")}. We'll go one step at a time, and you can skip any question.` : "Let's carry on where we left off.");
  } else if (iv?.pending && !iv.paused) {
    const q = questionById(iv.pending)!;
    if (SKIP.test(t)) { iv.skipped.push(q.id); parts.push("That's fine, we'll skip that one."); }
    else {
      const a = q.parse(t);
      if (a === undefined && !det.present.length && !det.absent.length) { iv.paused = true; iv.pending = undefined; return null; }   // she changed the subject
      if (a !== undefined) iv.answers[q.id] = a;
      parts.push(ack(si.text, s.turn));
    }
    iv.pending = undefined;
    const fresh = addSymptoms(iv, det.present, det.absent);
    if (fresh.length) parts.push(`I've also noted ${fresh.map((f) => symptomById(f)!.name.toLowerCase()).join(" and ")}.`);
  } else if (iv && !iv.paused && iv.stage === "DISCOVERY" && !iv.present.length && det.present.length) {
    // She's answering "what have you been noticing?"
    const fresh = addSymptoms(iv, det.present, det.absent);
    parts.push(`Thank you for telling me. I've noted ${fresh.map((f) => symptomById(f)!.name.toLowerCase()).join(", ")}.`);
  } else if (det.present.length >= 2 && si.firstPerson && !EDUCATIONAL.test(t) && (!si.hasReviewedTopic || needsInterview(det.present, si.text))) {
    iv = s.interview ??= newInterview(s.turn);
    const fresh = addSymptoms(iv, det.present, det.absent);
    parts.push(`I'm sorry you're dealing with ${fresh.length > 1 ? "all of that" : "that"}. I've noted ${fresh.map((f) => symptomById(f)!.name.toLowerCase()).join(", ")}. Let's look at it together, one step at a time. You can skip any question.`);
  } else return null;

  const esc = escalationLines(iv, si.text);
  return continueInterview(iv, s, si.brief, [...esc.lines, ...parts], [...esc.sources, ...sources]);
}

/** After a normal answer to a first-person symptom report with no follow-up of its own, add one interview question. */
export function appendInterviewQuestion(s: ConversationState, text: string, brief: boolean): { add: string; suggestions: string[]; sources: string[]; question?: { id: string; text: string; why: string } } | null {
  const t = norm(text);
  const det = detectSymptoms(text);
  if (!det.present.length || EDUCATIONAL.test(t) || brief) return null;
  const iv = s.interview ??= newInterview(s.turn);
  iv.paused = false;
  addSymptoms(iv, det.present, det.absent);
  const esc = escalationLines(iv, text);
  const q = nextQuestion(iv, age(s));
  if (!q) return esc.lines.length ? { add: esc.lines.join("\n\n"), suggestions: SUMMARY_CHIPS, sources: esc.sources, } : null;
  iv.pending = q.id; iv.asked.push(q.id); iv.stage = "CLARIFICATION";
  return { add: [...esc.lines, `${q.text} ${q.why}`].join("\n\n"), suggestions: [...q.options.filter((o) => o !== "Skip"), SKIP_CHIP], sources: esc.sources, question: { id: q.id, text: q.text, why: q.why } };
}
