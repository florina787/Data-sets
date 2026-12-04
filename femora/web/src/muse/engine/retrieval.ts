// Lightweight local retrieval: phrase index + context relevance. No vector database: the library is small,
// reviewed and structured, so exact phrases plus topic context outperform fuzzy similarity here.
import { KNOWLEDGE, GLOSSARY, entry, type KnowledgeEntry, type Term } from "../knowledge";
import { hasPhrase, norm } from "./text";

interface Indexed { entry: KnowledgeEntry; phrases: { p: string; w: number }[] }
let INDEX: Indexed[] | null = null;              // built once, on first use
const index = () => (INDEX ??= KNOWLEDGE.map((e) => ({ entry: e, phrases: e.patterns.map((p) => ({ p: norm(p), w: p.includes(" ") ? 3 : 1.5 })) })));

export interface Hit { entry: KnowledgeEntry; score: number; matched: string[] }
export const MIN_SCORE = 1.5;

export function retrieve(text: string, currentTopic?: string): Hit[] {
  const t = norm(text);
  const cur = entry(currentTopic);
  const hits: Hit[] = [];
  for (const { entry: e, phrases } of index()) {
    let score = 0; const matched: string[] = [];
    for (const { p, w } of phrases) if (hasPhrase(t, p)) { score += w; matched.push(p); }
    if (score === 0) continue;
    if (cur && (e.id === cur.id || cur.related.includes(e.id))) score += 0.75;   // context relevance
    hits.push({ entry: e, score, matched });
  }
  return hits.sort((a, b) => b.score - a.score);
}

export function findTerm(text: string): Term | undefined {
  const t = norm(text);
  return GLOSSARY.find((g) => g.aliases.some((a) => hasPhrase(t, a)));
}
