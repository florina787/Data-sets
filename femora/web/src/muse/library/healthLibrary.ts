// General health library: 1,000+ MedlinePlus health topics (public-domain summaries from the U.S. National
// Library of Medicine), with a small trained classifier that maps everyday wording to a topic.
//
// - The topics file is loaded lazily (a separate chunk), only when Muse's reviewed women's-health library has
//   no answer. Nothing is sent anywhere: the classifier runs in the browser.
// - The classifier is a multinomial naive Bayes model over word and word-pair features. It is trained in
//   memory, on first load, from topic titles, synonyms, distinctive summary words and the hand-written
//   lay-symptom lexicon (symptomLexicon.ts). Training takes a few tens of milliseconds.
// - It finds a topic of general information. It does not diagnose, and Muse says so.
import { SYMPTOM_LEXICON } from "./symptomLexicon";

export interface HealthTopic {
  id: string; t: string; u: string; a: string[]; g: string[]; r: string[];
  /** First part of the public-domain summary. */ s: string;
  /** More of the summary, for "tell me more". */ m: string;
  /** Distinctive summary words (training features). */ k: string[];
}
interface TopicsFile { source: string; sourceUrl: string; generated: string; count: number; topics: HealthTopic[] }
export interface TopicMatch { topic: HealthTopic; p: number; score: number }
export interface HealthLibrary { topics: HealthTopic[]; generated: string; byId: Map<string, HealthTopic>; byTitle: Map<string, HealthTopic>; classify: (text: string, n?: number) => TopicMatch[]; trainingExamples: number }

// ---------- features ----------
const STOP = new Set(("a an the and or but of to in on at for with from by is are was were be been being am do does did have has had " +
  "i i'm im i've ive me my mine myself you your it its it's this that these those there here what whats what's which who how why when " +
  "can could would should will shall may might must just really very so too also than then not no yes if about into over under up down out " +
  "get got getting feel feeling felt keep keeps lot lots much many some any all every since been bit kind sort thing things " +
  "please tell know want need think worried wondering anyone something someone " +
  // Question and time words say little about which topic is meant.
  "day days week weeks month months year years time times one two three four five first last ago lately recently anymore still again " +
  "symptom symptoms sign signs cause causes caused treat treated treatment risk risks safe normal mean means work works help ok okay " +
  "doctor gp come came go going went take taking always constantly usual like can't cant cannot won't don't doesn't").split(" "));
const SUFFIX: [RegExp, string][] = [[/ies$/, "y"], [/(ss)$/, "$1"], [/([^aeiou])es$/, "$1e"], [/([a-z]{3})s$/, "$1"], [/([a-z]{3})ing$/, "$1"], [/([a-z]{3})ed$/, "$1"], [/([a-z]{3})ly$/, "$1"]];
export function stem(w: string) { for (const [re, r] of SUFFIX) if (re.test(w)) return w.replace(re, r); return w; }
const SPELL: Record<string, string> = { anaemia: "anemia", haemoglobin: "hemoglobin", diarrhoea: "diarrhea", oestrogen: "estrogen", coeliac: "celiac", haemorrhoids: "hemorrhoids", apnoea: "apnea", tumour: "tumor", tummy: "stomach", belly: "stomach", wee: "pee", wees: "pee", poo: "stool", poop: "stool", womb: "uterus" };

export function features(text: string): string[] {
  const ws = text.toLowerCase().replace(/[’‘`]/g, "'").split(/[^a-z0-9'/-]+/).map((w) => w.replace(/'s$/, "").replace(/^'+|'+$/g, "")).filter(Boolean)
    .map((w) => SPELL[w] ?? w).filter((w) => !STOP.has(w) && !/^\d{2,3}$/.test(w) && (w.length > 1 || /\d/.test(w))).map(stem);
  const out = [...ws];
  for (let i = 0; i + 1 < ws.length; i++) out.push(ws[i] + "_" + ws[i + 1]);
  return out;
}

// ---------- naive Bayes ----------
const ALPHA = 0.05;
function train(topics: HealthTopic[]) {
  const idx = new Map(topics.map((t, i) => [t.t, i]));
  const counts = new Map<string, Map<number, number>>();
  const totals = new Float64Array(topics.length);
  let examples = 0;
  const add = (c: number, text: string, w: number) => {
    examples++;
    for (const f of features(text)) { let m = counts.get(f); if (!m) counts.set(f, (m = new Map())); m.set(c, (m.get(c) ?? 0) + w); totals[c] += w; }
  };
  topics.forEach((t, c) => {
    add(c, t.t, 4);
    for (const a of t.a) add(c, a, 3);
    add(c, t.k.slice(0, 20).join(" "), 0.5);
  });
  for (const [title, phrases] of SYMPTOM_LEXICON) { const c = idx.get(title); if (c !== undefined) for (const p of phrases) add(c, p, 4); }
  const V = counts.size;
  const denom = Float64Array.from(totals, (n) => Math.log(n + ALPHA * V));
  const logA = Math.log(ALPHA);
  // Inverse class frequency per feature, so words shared by many topics ("pain") count less than specific ones.
  const idf = new Map<string, number>(); for (const [f, m] of counts) idf.set(f, Math.log(1 + topics.length / m.size));
  return {
    examples,
    classify(text: string, n = 3): TopicMatch[] {
      const fs = features(text).filter((f) => counts.has(f));
      if (!fs.length) return [];
      const score = new Float64Array(topics.length);
      for (const f of fs) {
        const w = idf.get(f)!;
        for (const [c, k] of counts.get(f)!) score[c] += w * (Math.log(k + ALPHA) - logA);
      }
      const lenPen = fs.reduce((s, f) => s + idf.get(f)!, 0);
      for (let c = 0; c < score.length; c++) score[c] -= lenPen * 0.02 * (denom[c] - Math.log(ALPHA * V));
      const top = [...score.keys()].sort((a, b) => score[b] - score[a]).slice(0, Math.max(n, 5));
      const max = score[top[0]];
      if (max <= 0) return [];
      const z = top.reduce((s, c) => s + Math.exp(score[c] - max), 0);
      return top.slice(0, n).map((c) => ({ topic: topics[c], score: score[c], p: Math.exp(score[c] - max) / z }));
    },
  };
}

// ---------- loading ----------
let LIB: HealthLibrary | null = null;
let loading: Promise<HealthLibrary> | null = null;
export function buildLibrary(file: TopicsFile): HealthLibrary {
  const m = train(file.topics);
  return { topics: file.topics, generated: file.generated, byId: new Map(file.topics.map((t) => [t.id, t])), byTitle: new Map(file.topics.map((t) => [t.t, t])),
    classify: m.classify, trainingExamples: m.examples };
}
export function loadHealthLibrary(): Promise<HealthLibrary> {
  return (loading ??= import("./healthTopics.json").then((mod) => (LIB = buildLibrary((mod.default ?? mod) as TopicsFile))));
}
/** The library if it has already loaded (synchronous; used to resolve sources). */
export const healthLibrary = () => LIB;
export const MEDLINEPLUS_PREFIX = "mplus:";
