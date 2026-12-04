// The knowledge library. Add entries in the category files; retrieval builds its index from this list once.
import { MENSTRUAL } from "./menstrualHealth";
import { MENOPAUSE } from "./menopause";
import { WELLBEING } from "./wellbeing";
import { CARE } from "./care";
import type { KnowledgeEntry } from "./types";
export { GLOSSARY, type Term } from "./glossary";
export type { KnowledgeEntry } from "./types";

export const KNOWLEDGE: KnowledgeEntry[] = [...MENSTRUAL, ...MENOPAUSE, ...WELLBEING, ...CARE];
const byId = new Map(KNOWLEDGE.map((k) => [k.id, k]));
export const entry = (id?: string) => (id ? byId.get(id) : undefined);
