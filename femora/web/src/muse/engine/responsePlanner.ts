// Response planning: choose a response pattern and compose a grounded answer from the knowledge library.
// Patterns are not forced: simple questions get a direct answer; personal concerns get context and at most one
// question; emotional moments get warmth before information.
import type { ConversationState, Fact, Intent, ResponseType, SlotKey } from "./types";
import type { KnowledgeEntry, Term } from "../knowledge";
import { entry } from "../knowledge";
import type { Focus } from "./intentClassifier";
import type { FollowUpDecision } from "./followUpEngine";
import { describeFact } from "./contextManager";
import { hash } from "./text";

export interface Plan { type: ResponseType; text: string; sources: string[]; suggestions: string[]; confidence: "high" | "medium" | "low"; usedOpener?: string; disclaimer?: boolean }

const OPENERS: Record<string, string[]> = {
  menstrual: ["That's a really common thing to notice, and worth understanding.", "Changes like that can be unsettling, so it makes sense to look into it.", "Thanks for telling me. Let's look at what might be going on."],
  perimenopause: ["That's a very common experience in midlife, and you're not imagining it.", "Lots of women notice exactly this, so you're in good company.", "Lots of women deal with this, so you're far from alone."],
  sleep: ["That sounds exhausting.", "Poor sleep wears everything down, so it's worth tackling.", "I'm sorry, that's draining to live with."],
  emotional: ["That sounds really hard.", "I'm glad you told me.", "That's a lot to carry."],
  default: ["Thanks for telling me.", "That's worth looking into.", "Let's look at this together."],
};
const openerFor = (e: KnowledgeEntry, s: ConversationState, seed: number) => {
  const pool = OPENERS[e.category === "pms" || e.category === "cycle" ? "menstrual" : e.category === "menopause" ? "perimenopause" : e.category] ?? OPENERS.default;
  const fresh = pool.filter((o) => s.turn - (s.openerTurns[o] ?? -99) > 6);   // never reuse an opener within 6 turns
  return fresh.length ? fresh[seed % fresh.length] : undefined;
};

const CAUSE = /\b(cause|causes|because|linked|reason|due to|can come from|include|common reasons|often)\b/i;
const HELP = /\b(help|helps|treat|treatment|options|effective|try|can|recommended|advise|exist)\b/i;
const STOP = new Set(["about", "after", "before", "could", "would", "should", "there", "their", "these", "those", "which", "still", "really", "period", "periods"]);
const keyWords = (t: string) => new Set(t.toLowerCase().match(/[a-z]{5,}/g)?.filter((w) => !STOP.has(w)) ?? []);
function pickDetail(e: KnowledgeEntry, focus: Focus, n: number, userText = "") {
  const kw = keyWords(userText);
  const overlap = (d: string) => [...keyWords(d)].filter((w) => kw.has(w) || [...kw].some((k) => k.slice(0, 6) === w.slice(0, 6))).length;
  const ranked = e.detail.map((d, i) => ({ d, i, s: (focus === "causes" && CAUSE.test(d) ? 2 : 0) + (focus === "helps" && HELP.test(d) ? 2 : 0) + overlap(d) * 1.5 - i * 0.1 }));
  return ranked.sort((a, b) => b.s - a.s).slice(0, n).sort((a, b) => a.i - b.i).map((x) => x.d);
}
const lower1 = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const careLine = (e: KnowledgeEntry, n = 3) => (e.seeCare?.length ? `It's worth seeing a clinician if you notice ${e.seeCare.slice(0, n).join("; ")}.` : "");

export interface PlanInput {
  intent: Intent; focus: Focus; e?: KnowledgeEntry; second?: KnowledgeEntry; term?: Term; s: ConversationState;
  facts: Partial<Record<SlotKey, Fact>>; followUp: FollowUpDecision | null; brief: boolean; detailed: boolean;
  hypotheticalAge?: number; corrected: Fact[]; firstTurnOnTopic: boolean; name: string; userText: string; newFrequency?: string;
}

const FREQ: Record<string, string> = {
  monthly: "If it happens every month, that's a pattern rather than a one-off. Patterns are worth tracking for a couple of months and raising with a clinician, especially if they affect daily life.",
  weekly: "Happening every week makes it a regular pattern, so it's worth keeping a short record and mentioning it to a clinician.",
  daily: "If it's happening every day, it's affecting you a lot, and that's a good reason to talk to a clinician rather than wait.",
  "several-daily": "Several times a day is a lot to live with, and a good reason to talk to a clinician. Effective help usually exists.",
  nightly: "Every night is a lot to live with, especially when it breaks your sleep. That's a good reason to talk to a clinician.",
};

export function plan(p: PlanInput): Plan {
  const { e, s, focus } = p;
  const seed = hash(p.userText) + s.turn;
  const q = p.followUp ? `\n${p.followUp.question}${p.brief ? "" : ` ${p.followUp.why}`}` : "";

  if (p.intent === "greeting") return { type: "greeting", text: `Hi ${p.name}. What's on your mind today?`, sources: [], suggestions: ["My periods have become irregular", "I feel tired all the time", "What is perimenopause?"], confidence: "high" };
  if (p.intent === "thanks") {
    const next = e?.suggestions[0];
    return { type: "factual", text: `You're welcome.${next ? ` If it's useful, we could look at "${next.replace(/\?$/, "")}" next.` : ""}`, sources: [], suggestions: e?.suggestions.slice(0, 2) ?? [], confidence: "high" };
  }

  if (p.intent === "summary") {
    const facts = (Object.values(s.facts) as Fact[]).filter((f) => f.key !== "country").map(describeFact);
    const topics = s.topicsDiscussed.map((t) => entry(t)?.title).filter(Boolean) as string[];
    if (!facts.length && !topics.length) return { type: "summary", text: "We haven't covered much yet, so there's nothing to summarise. What would you like to talk about?", sources: [], suggestions: [], confidence: "high" };
    const care = topics.map((t) => entry(s.topicsDiscussed[topics.indexOf(t)])).filter((x) => x?.seeCare?.length).map((x) => `- ${x!.title}: see someone if ${x!.seeCare![0]}.`);
    const text = [`Here's what we've covered in this conversation:`, topics.length ? `- **Topics:** ${topics.join(", ")}` : "", facts.length ? `- **What you've told me:** ${facts.join("; ")}` : "",
      s.asked.some((a) => !a.answered) ? `- **Still open:** ${s.asked.filter((a) => !a.answered).map((a) => a.slot === "duration" ? "how long it's been happening" : a.slot).join(", ")}` : "",
      care.length ? `\n**Worth raising with a clinician**\n${care.join("\n")}` : "", "\nThis only includes what you've said here, so you can copy it into your notes for an appointment."].filter(Boolean).join("\n");
    return { type: "summary", text, sources: [], suggestions: ["Help me prepare for an appointment"], confidence: "high" };
  }

  if (p.intent === "terminology" && p.term) {
    return { type: "factual", text: `**${p.term.term}**: ${p.term.meaning}`, sources: p.term.sources, suggestions: e?.suggestions.slice(0, 2) ?? [], confidence: "high" };
  }

  if (!e) {
    return { type: "clarify", text: "I want to make sure I answer the right question. Could you tell me a little more about what you mean, for example which symptom or situation you're thinking of?",
      sources: [], suggestions: ["My periods have changed", "I'm not sleeping well", "What is perimenopause?", "I just need to talk"], confidence: "low" };
  }

  // Facts for this answer: stored facts, plus a hypothetical age that applies to this answer only.
  const facts = p.hypotheticalAge !== undefined ? { ...p.facts, age: { key: "age" as const, value: String(p.hypotheticalAge), raw: "", messageId: "", at: 0 } } : p.facts;
  const personal = e.personalize?.(facts) ?? null;

  if (p.intent === "comparison" && p.second) {
    const a = e, b = p.second;
    const text = [`**${a.title}:** ${a.short}`, `**${b.title}:** ${b.short}`,
      a.id === "perimenopause" && b.id === "menopause" || a.id === "menopause" && b.id === "perimenopause" ? "In short: perimenopause is the transition, when periods are changing; menopause is the point 12 months after your final period." : ""].filter(Boolean).join("\n\n");
    return { type: "comparison", text, sources: [...new Set([...a.sources, ...b.sources])], suggestions: [...a.suggestions, ...b.suggestions].slice(0, 3), confidence: "high" };
  }

  if (p.intent === "clarification") {
    return { type: "factual", text: `Put more simply: ${lower1(e.short)}${e.detail[0] ? `\n\n${e.detail[0]}` : ""}`, sources: e.sources, suggestions: e.suggestions.slice(0, 2), confidence: "high" };
  }

  if (p.intent === "plan") return planFor(e, p, q);

  if (p.intent === "research") {
    const text = [e.category === "research" ? e.short : `${e.short}`, ...(e.category === "research" ? e.detail.slice(0, p.brief ? 1 : 4) : []),
      personal ?? "", e.evidence === "established" ? `The evidence here is well established, from ${sourceNames(e)}.` : `The evidence here is ${e.evidence}.`, e.emerging ? `Still being researched: ${lower1(e.emerging)}` : "", ...(e.caveats ?? [])].filter(Boolean).join("\n\n");
    return { type: "detailed", text, sources: e.sources, suggestions: e.suggestions.slice(0, 3), confidence: "high" };
  }

  const isPersonal = ["personal-health", "symptom-explanation", "cycle", "menopause", "follow-up", "correction"].includes(p.intent) && !p.hypotheticalAge;
  const parts: string[] = [];
  let usedOpener: string | undefined;
  if (p.corrected.length) parts.push(`Thanks for correcting me. I've updated that to ${p.corrected.map(describeFact).join(" and ")}.`);
  if (isPersonal && p.firstTurnOnTopic && !p.corrected.length && !p.brief) { usedOpener = openerFor(e, s, seed); if (usedOpener) parts.push(usedOpener); }

  if (p.hypotheticalAge !== undefined && personal) {
    parts.push(personal);
  } else if (p.newFrequency && p.intent === "follow-up" && !p.firstTurnOnTopic) {
    parts.push(FREQ[p.newFrequency] ?? FREQ.monthly);
    if (e.seeCare?.length && !p.brief) parts.push(`Also see someone if you notice ${e.seeCare.slice(0, 2).join("; ")}.`);
  } else if (focus === "normal" && (p.intent === "follow-up" || p.intent === "correction")) {
    parts.push(e.safety === "general" ? `Usually, yes. ${e.short}` : `It can be, and there's often a harmless explanation, but a few signs mean it should be checked. ${e.short}`);
    if (personal) parts.push(personal);
    if (e.seeCare?.length) parts.push(`It's worth getting it checked if you notice ${e.seeCare.slice(0, 3).join("; ")}.`);
  } else if (p.intent === "follow-up" && !p.firstTurnOnTopic && personal) {
    parts.push(personal);                                     // answer moves the thread on, not a repeat
    if (!p.brief && focus !== "general") parts.push(...pickDetail(e, focus, 1, p.userText));
  } else {
    parts.push(e.short);
    if (personal) parts.push(personal);
    const n = p.brief ? 0 : p.detailed ? e.detail.length : isPersonal ? 2 : 2;
    const det = pickDetail(e, focus, n, p.userText);
    if (det.length) parts.push(p.detailed || det.length > 1 ? det.map((d) => `- ${d}`).join("\n") : det[0]);
    if (!p.brief && (p.detailed || isPersonal || focus === "see-care")) { const c = careLine(e, p.detailed ? 5 : 3); if (c) parts.push(c); }
    if (p.detailed && e.caveats?.length) parts.push(...e.caveats);
  }

  // A light "not a diagnosis" note for personal concerns, at most once every 8 turns.
  let disclaimer = false;
  if (isPersonal && e.safety !== "general" && (s.disclaimerTurn === undefined || s.turn - s.disclaimerTurn >= 8) && !p.brief) {
    parts.push("I can't tell the cause from a conversation, but this can help you decide what to do next."); disclaimer = true;
  }

  const type: ResponseType = isPersonal ? (personal || p.followUp ? "personal-concern" : "uncertain") : p.detailed ? "detailed" : "factual";
  return { type, text: parts.filter(Boolean).join("\n\n") + q, sources: e.sources, suggestions: e.suggestions.filter((x) => x.toLowerCase() !== p.userText.toLowerCase()).slice(0, 3), confidence: personal || !isPersonal ? "high" : "medium", usedOpener, disclaimer };
}

function sourceNames(e: KnowledgeEntry) { return e.sources.length > 1 ? "public-health guidance and clinical guidelines (see sources)" : "the source listed below"; }

function planFor(e: KnowledgeEntry, p: PlanInput, q: string): Plan {
  const goal = p.facts.goal?.value;
  const plans: Record<string, string[]> = {
    sleep: ["**A two-week sleep reset**", "- Same wake-up time every day, including weekends.", "- Caffeine only before midday; alcohol kept for occasional evenings.", "- Bedroom cool and dark; a light layer you can throw off if night sweats wake you.", "- If you're awake for about 20 minutes, get up and do something calm in dim light, then go back to bed when sleepy.", "- Note sleep and night sweats each morning, so you can see what helps.", "If things aren't better after a few weeks, ask a clinician about CBT for insomnia."],
    fatigue: ["**A plan for working out the tiredness**", "- For two weeks, note your sleep hours, energy (1-5) and, if relevant, your period days.", "- Protect a regular sleep window and one short daily walk in daylight.", "- If you're still drained after two weeks, book an appointment and ask about a blood count, iron and thyroid tests.", "- Bring your notes. They make the conversation much quicker."],
    exercise: ["**A simple weekly activity plan**", "- 3 days: 30-50 minutes of brisk walking, cycling or swimming (that's 150 minutes a week, the WHO minimum).", "- 2 days: 20-30 minutes of strength work: squats, step-ups, wall press-ups, resistance bands.", "- Daily: a few minutes of balance practice, like standing on one leg while the kettle boils.", "- Build up gradually and rest when you need to."],
    "bone-health": ["**A week for stronger bones**", "- 2-3 days of strength exercise and most days of weight-bearing movement, such as walking or stairs.", "- A calcium-rich food at each meal (dairy or fortified alternatives, calcium-set tofu, tinned fish with bones, leafy greens).", "- Check vitamin D, especially in winter, with a pharmacist or clinician."],
    pms: ["**A three-cycle symptom tracker**", "- Each day, note your mood, energy, sleep and physical symptoms (0-3).", "- Mark the first day of each period.", "- After three cycles, look for symptoms that cluster in the week or two before bleeding and ease once it starts.", "- Take the record to an appointment if symptoms affect your daily life."],
    "appointment-prep": ["**Before your appointment**", ...e.detail.map((d) => `- ${d}`)],
  };
  const body = plans[e.id] ?? plans[e.category === "sleep" ? "sleep" : e.category === "exercise" ? "exercise" : e.category === "pms" ? "pms" : "appointment-prep"];
  const intro = goal ? `Here's a starting point, built around wanting to ${goal}.` : "Here's a simple, realistic starting point. Adjust anything that doesn't fit your life.";
  return { type: "plan", text: [intro, body.join("\n")].join("\n\n") + q, sources: e.sources, suggestions: ["Make it simpler", "Summarise what I've told you so far"], confidence: "high" };
}
