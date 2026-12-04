// Answers for messages the reviewed women's-health library doesn't cover:
//  - "I just need to talk": a listening reply, never a dead end.
//  - Anything health-related: the closest of 1,000+ MedlinePlus topics (public-domain summaries), found by the
//    trained classifier in library/healthLibrary.ts and presented as general information, never a diagnosis.
//  - Otherwise: a helpful clarification that offers the nearest topics.
import type { ConversationState, Fact, SlotKey } from "./types";
import { hash, norm } from "./text";
import { loadHealthLibrary, MEDLINEPLUS_PREFIX, type HealthTopic, type TopicMatch } from "../library/healthLibrary";

export const LISTEN = /\b((just )?(need|want|would like) (to|someone to) (talk|vent|chat|offload|let it out)|need (a|someone to) (chat|talk|listen)|can (i|we) (just )?(talk|vent|chat)|(just )?listen to me|someone to talk to|need to get (this|something|it) off my chest|need a friend)\b/;
const MORE = /^(tell me more|more|go on|more please|and\??|what else|explain more|more detail|what (helps|can i do|causes (it|that|this))|how is (it|that|this) treated|is (it|that|this) (serious|normal|bad|common|dangerous)|what should i do)\b/;

const LISTENING = [
  "I'm here, and I'm listening. There's no right or wrong way to start, so share as much or as little as you like. I won't jump in with advice unless you ask for it.\nWhat's been on your mind?",
  "Of course. This is your space, and I'm not going anywhere. You can tell me what's happening in your own words, at your own pace.\nWhere would you like to start?",
  "I'm glad you reached out. Sometimes it helps just to say things out loud. I'm listening, without judgement.\nWhat's weighing on you today?",
];
const FEELINGS = [
  "That sounds really hard, and I'm glad you told me. You don't have to have it all worked out to talk about it.\nWould you like to tell me a bit more about what's been happening?",
  "Thank you for sharing that with me. What you're feeling matters, and you don't have to carry it on your own.\nWhat's been the hardest part lately?",
  "I'm sorry you're going through this. I'm here to listen for as long as you need.\nWhat would help most right now: talking it through, or a few small ideas for today?",
];

// Midlife context, from the NHS list of menopause symptoms (source "nhs-menopause"). Said only when she has
// told Muse she's 40 or over, or when menopause is already part of the conversation.
const MIDLIFE: Record<string, string> = {
  "Memory": "problems with memory or concentration (often called brain fog)", "Joint Disorders": "joint aches and muscle pains", "Muscle Disorders": "muscle aches",
  "Sweat": "night sweats", "Insomnia": "difficulty sleeping", "Hair Loss": "thinning hair", "Weight Control": "changes in body shape and weight gain",
  "Sexual Problems in Women": "a lower sex drive", "Vaginal Diseases": "vaginal dryness", "Arrhythmia": "heart palpitations", "Anxiety": "anxiety",
  "Depression": "low mood", "Headache": "headaches", "Migraine": "worse migraines", "Urinary Tract Infections": "repeated urinary tract infections",
  "Skin Aging": "dry or itchy skin", "Itching": "dry or itchy skin", "Fatigue": "tiredness",
};

export interface GeneralReply { kind: "listen" | "feelings" | "topic" | "more" | "clarify"; text: string; sources: string[]; suggestions: string[]; topic?: HealthTopic; confidence: "high" | "medium" | "low" }

export const listenReply = (text: string, s: ConversationState, feelings = false): GeneralReply => {
  const pool = feelings ? FEELINGS : LISTENING;
  return { kind: feelings ? "feelings" : "listen", text: pool[(hash(text) + s.turn) % pool.length], sources: [], confidence: "high",
    suggestions: feelings ? ["I just need to talk", "Give me a few small ideas", "Help me feel calmer"] : ["I've had a hard week", "I'm worried about my health", "I feel overwhelmed"] };
};

// "I saw blood stains" doesn't say where the blood was, and the right advice depends entirely on that. Ask, with
// the emergency signs up front, instead of guessing from a single word (it once matched "port-wine stains").
const BLOOD_SEEN = /\b(blood|bleeding|bled|bloodstains?|bloody)\b/;
const BLOOD_WHERE = /\b(periods?|menstrua\w*|vagina\w*|underwear|pants|knickers|panties|pads?|tampons?|liners?|sheets|sex|menopaus\w*|spotting|urine|pee\w*|wee|urinat\w*|stools?|poo\w*|bowel\w*|toilet|wip(e|ing)|bottom|rect\w*|cough\w*|sputum|phlegm|nose\w*|gums?|teeth|tooth|brush\w*|vomit\w*|throw\w*|sick|cuts?|wound|pressure|sugar|glucose|tests?|type|donat\w*|clots?|heavy|heavily|eyes?|nipples?|breasts?|bruis\w*|count|cells?|transfusion|thinners?|vessels?|circulation|lose|losing|loss)\b/;
export const bloodUnclear = (raw: string) => { const t = norm(raw); return BLOOD_SEEN.test(t) && !BLOOD_WHERE.test(t) && t.split(/\s+/).length <= 14; };
export const bloodClarify = (): GeneralReply => ({ kind: "clarify", confidence: "high", sources: [],
  text: "Thank you for telling me. Noticing blood can be worrying, and what it means depends on where it came from.\n\nIf you're bleeding heavily, feel faint or dizzy, or are coughing or vomiting up blood, please call your local emergency number now.\n\nSo I can give you the right information, where did you notice it?",
  suggestions: ["On my underwear, between periods", "I saw blood in my pee", "In my poo or on toilet paper", "I coughed up blood", "I've had bleeding after menopause"] });

const FIRST_PERSON_SYMPTOM = /\b(i|i'm|i've|my|me)\b/;
const relatedTitles = (t: HealthTopic, byId: Map<string, HealthTopic>) => t.r.map((id) => byId.get(id)?.t).filter(Boolean) as string[];

function midlifeLine(t: HealthTopic, facts: Partial<Record<SlotKey, Fact>>, s: ConversationState, text: string) {
  const symptom = MIDLIFE[t.t];
  if (!symptom) return "";
  const age = Number(facts.age?.value ?? 0);
  const menoContext = age >= 40 || s.topicsDiscussed.some((x) => /menopause|hot-flushes/.test(x)) || /\b(menopaus\w*|perimenopaus\w*|the change)\b/.test(text);
  return menoContext ? `In midlife, ${symptom} can also be one of the symptoms of perimenopause and menopause, so it's worth mentioning any changes to your periods when you talk to a clinician.` : "";
}

/** Answer from the general health library. Returns null if nothing health-related matched. */
export async function generalHealthReply(text: string, s: ConversationState, facts: Partial<Record<SlotKey, Fact>>, detailed: boolean, brief: boolean): Promise<GeneralReply | null> {
  const lib = await loadHealthLibrary();
  const t = norm(text);

  // "Tell me more" about the general topic we just discussed.
  const prev = s.libTopic ? lib.byId.get(s.libTopic) : undefined;
  if (prev && MORE.test(t)) {
    const body = prev.m || prev.s;
    return { kind: "more", topic: prev, confidence: "high", sources: [MEDLINEPLUS_PREFIX + prev.id],
      text: `${body}\n\nYou can read the full page on MedlinePlus for treatment options and questions to ask. If this is affecting you, a clinician can look at your situation properly.`,
      suggestions: relatedTitles(prev, lib.byId).slice(0, 3).map((r) => `Tell me about ${r.toLowerCase()}`) };
  }

  // A short question about "it" or "that" with nothing to refer to needs clarifying, not a guess.
  if (t.split(" ").length <= 6 && /\b(it|that|this|those|them)\b/.test(t) && !/\b(it|that|this) (is|was) (a|an|my)\b/.test(t)) return null;
  const m: TopicMatch[] = lib.classify(text, 3);
  if (!m.length || m[0].score < 4) return null;
  const [best] = m;
  if (best.p < 0.45) {
    return { kind: "clarify", confidence: "low", sources: [], suggestions: m.map((x) => `Tell me about ${x.topic.t.toLowerCase()}`),
      text: `I want to be sure I give you the right information. It might be about ${m.map((x) => x.topic.t.toLowerCase()).join(", or ")}.\nWhich of these is closest, or can you tell me a little more?` };
  }
  const topic = best.topic;
  const personal = FIRST_PERSON_SYMPTOM.test(t) && !/^(what|how|why|when|where|which|can|could|is|are|do|does|should|will|would|tell me|explain|define)\b/.test(t) && !t.endsWith("?");
  const opener = personal ? ["I'm sorry you're dealing with that.", "Thanks for telling me. That sounds uncomfortable.", "That sounds difficult to live with."][(hash(text) + s.turn) % 3] + " " : "";
  const body = detailed && topic.m ? `${topic.s}\n\n${topic.m}` : topic.s;
  const mid = midlifeLine(topic, facts, s, t);
  const unsure = best.p < 0.75 ? " If you meant something else, tell me a little more and I'll look again." : "";
  const parts = [`${opener}Here's general information about **${topic.t.toLowerCase()}** from MedlinePlus, the U.S. National Library of Medicine's health site:`, body, mid,
    brief ? "" : `This is general information, not a diagnosis. If it's new, severe, getting worse or worrying you, please talk to a clinician.${unsure}`].filter(Boolean);
  return { kind: "topic", topic, confidence: best.p >= 0.75 ? "high" : "medium", sources: [MEDLINEPLUS_PREFIX + topic.id, ...(mid ? ["nhs-menopause"] : [])], text: parts.join("\n\n"),
    suggestions: [`Tell me more about ${topic.t.toLowerCase()}`, ...relatedTitles(topic, lib.byId).slice(0, 2).map((r) => `Tell me about ${r.toLowerCase()}`)] };
}

export const CLARIFY_FALLBACK: GeneralReply = {
  kind: "clarify", confidence: "low", sources: [],
  text: "I'm not sure I've understood yet, and I'd like to get it right. I can talk about periods, menopause, sleep, mood, food and more than 1,000 general health topics, or simply listen.\nCould you tell me a little more, in a few words, about what's going on?",
  suggestions: ["My periods have changed", "I'm not sleeping well", "I just need to talk", "What is perimenopause?"],
};
