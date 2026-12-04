// Schema and integrity validation for the menopause knowledge files. Runs in tests and CI, so a broken
// reference (an unknown symptom, question, cause or source id) fails the build instead of reaching a user.
import { SYMPTOMS } from "./ontology";
import { QUESTIONS } from "./questions";
import { ALTERNATIVES } from "./alternatives";
import { PATTERNS } from "./patterns";
import { DOMAIN_LABEL, EVIDENCE_LABEL, type Domain } from "./types";
import { sourceById } from "../data/sourceRegistry";

export function validateKnowledge(): string[] {
  const errors: string[] = [];
  const sym = new Set(SYMPTOMS.map((s) => s.id)), qs = new Set(QUESTIONS.map((q) => q.id)), alt = new Set(ALTERNATIVES.map((a) => a.id));
  const dup = (ids: string[], what: string) => ids.filter((x, i) => ids.indexOf(x) !== i).forEach((x) => errors.push(`duplicate ${what} id ${x}`));
  dup(SYMPTOMS.map((s) => s.id), "symptom"); dup(QUESTIONS.map((q) => q.id), "question"); dup(ALTERNATIVES.map((a) => a.id), "alternative"); dup(PATTERNS.map((p) => p.id), "pattern");
  const src = (where: string, ids: string[]) => { if (!ids.length) errors.push(`${where}: no sources`); ids.forEach((id) => { if (!sourceById(id)) errors.push(`${where}: unknown source ${id}`); }); };

  const phraseOwner = new Map<string, string>();
  for (const s of SYMPTOMS) {
    const w = `symptom ${s.id}`;
    if (!/^[a-z0-9-]+$/.test(s.id)) errors.push(`${w}: bad id`);
    if (!(s.domain in DOMAIN_LABEL)) errors.push(`${w}: bad domain`);
    if (!(s.evidence in EVIDENCE_LABEL)) errors.push(`${w}: bad evidence level`);
    if (!s.name || s.explanation.length < 20 || !s.evidenceNote || !s.stageContext) errors.push(`${w}: missing text`);
    if (s.synonyms.length < 2) errors.push(`${w}: needs at least two everyday synonyms`);
    for (const p of s.synonyms) {
      if (p !== p.toLowerCase()) errors.push(`${w}: synonym "${p}" must be lower case`);
      const o = phraseOwner.get(p); if (o && o !== s.id) errors.push(`${w}: synonym "${p}" also used by ${o}`); phraseOwner.set(p, s.id);
    }
    if (!s.multilingual.es.length || !s.multilingual.fr.length) errors.push(`${w}: needs Spanish and French synonyms`);
    if (!s.questions.length) errors.push(`${w}: no follow-up questions`);
    s.questions.forEach((q) => { if (!qs.has(q)) errors.push(`${w}: unknown question ${q}`); });
    s.associated.forEach((a) => { if (!sym.has(a)) errors.push(`${w}: unknown associated symptom ${a}`); });
    s.alternatives.forEach((a) => { if (!alt.has(a)) errors.push(`${w}: unknown alternative ${a}`); });
    s.escalation.forEach((r) => { if (!sourceById(r.source)) errors.push(`${w}: escalation source ${r.source} unknown`); if (!r.advice) errors.push(`${w}: escalation without advice`); });
    if (s.domain === "emotional" && !s.notADiagnosis) errors.push(`${w}: emotional symptoms must be marked notADiagnosis`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s.reviewed)) errors.push(`${w}: bad review date`);
    src(w, s.sources);
  }
  for (const q of QUESTIONS) {
    if (!q.text.trim().endsWith("?")) errors.push(`question ${q.id}: text must be a question`);
    if ((q.text.match(/\?/g) ?? []).length > 1) errors.push(`question ${q.id}: one question only`);
    if (!q.why || q.options.length < 2) errors.push(`question ${q.id}: needs a reason and options`);
    for (const k of ["gain", "safety", "burden"] as const) if (q[k] < 0 || q[k] > 1) errors.push(`question ${q.id}: ${k} out of range`);
  }
  for (const a of ALTERNATIVES) { a.overlaps.forEach((o) => { if (!sym.has(o)) errors.push(`alternative ${a.id}: unknown symptom ${o}`); }); src(`alternative ${a.id}`, a.sources); }
  for (const p of PATTERNS) {
    p.symptoms.forEach((o) => { if (!sym.has(o)) errors.push(`pattern ${p.id}: unknown symptom ${o}`); });
    p.missing.forEach((o) => { if (!qs.has(o)) errors.push(`pattern ${p.id}: unknown question ${o}`); });
    p.alternatives.forEach((o) => { if (!alt.has(o)) errors.push(`pattern ${p.id}: unknown alternative ${o}`); });
    if (p.min < 2 || p.min > p.symptoms.length) errors.push(`pattern ${p.id}: bad min`);
    if (/\d+\s?%|probability|likelihood of \d/i.test(p.relationship + p.menopause.note)) errors.push(`pattern ${p.id}: must not state probabilities`);
    src(`pattern ${p.id}`, p.sources);
  }
  const domains = new Set(SYMPTOMS.map((s) => s.domain));
  (Object.keys(DOMAIN_LABEL) as Domain[]).forEach((d) => { if (!domains.has(d)) errors.push(`domain ${d} has no symptoms`); });
  return errors;
}
