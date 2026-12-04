// Symptom extraction from free text (English, plus Spanish and French everyday phrases). Rule-based and
// transparent: longest phrase wins, and a negation shortly before a phrase ("no night sweats", "I don't
// have hot flushes", "without any pain") records the symptom as absent rather than present.
import { SYMPTOMS } from "./ontology";
import { escapeRe, norm } from "../engine/text";

interface Phrase { re: RegExp; id: string; len: number }
let INDEX: Phrase[] | null = null;
const index = () => (INDEX ??= SYMPTOMS.flatMap((s) => [...s.synonyms, ...s.multilingual.es, ...s.multilingual.fr].map((p) => {
  const n = norm(p);
  return { id: s.id, len: n.length, re: new RegExp(`(^|[^a-zà-ÿ0-9])${escapeRe(n)}(?=$|[^a-zà-ÿ0-9])`, "g") };
})).sort((a, b) => b.len - a.len));

const NEGATION = /\b(no|not|never|without|none|nor|neither|don'?t (have|get|really)|do not have|haven'?t (had|got|noticed)|hasn'?t|isn'?t|aren'?t|no more|any more|free of|sin|pas de|jamais)\b[^.,;!?]{0,25}$/;
const NOT_A_SYMPTOM = /^(sick and tired|tired of|exhausted by (my|the|this|everything)|sick of)\b/;
const SCOPE_BREAK = /\b(but|however|although|though|except|yet)\b/;

export interface Detected { present: string[]; absent: string[] }
export function detectSymptoms(raw: string): Detected {
  const t = norm(raw);
  const taken: [number, number][] = [];
  const present = new Set<string>(), absent = new Set<string>();
  for (const p of index()) {
    p.re.lastIndex = 0;
    for (let m = p.re.exec(t); m; m = p.re.exec(t)) {
      const start = m.index + m[1].length, end = start + p.len;
      if (taken.some(([a, b]) => start < b && end > a)) continue;
      if (NOT_A_SYMPTOM.test(t.slice(start))) continue;          // "tired of my job" is not fatigue
      taken.push([start, end]);
      let before = t.slice(Math.max(0, start - 40), start);
      const br = before.split(SCOPE_BREAK); before = br[br.length - 1];
      (NEGATION.test(before) ? absent : present).add(p.id);
    }
  }
  for (const id of present) absent.delete(id);
  return { present: [...present], absent: [...absent] };
}
