// Dynamic model routing. Deterministic, explainable rules: every decision returns the path it took.
export type Route = "A" | "B" | "C" | "D" | "E";
export const ROUTE_NAME: Record<Route, string> = { A: "Deterministic engine", B: "Retrieval (RAG)", C: "Local Qwen", D: "Advanced model", E: "Human / clinical escalation" };
export type Task = "calculation" | "evidence" | "conversation" | "complex" | "urgent";
export interface Features { task: Task; complexity: number; containsHealthData: boolean }
export interface Policy {
  localModel: string; hostedModel: string; allowHosted: boolean; userConsentHosted: boolean;
  confidenceThreshold: number; costCeilingUsd: number; spentUsd: number; estCostPerHostedCall: number;
  requestsToday: number; dailyLimit: number;
}
export interface Decision { route: Route; model: string; path: string[]; blocked?: string }

const URGENT = /\b(chest pain|can'?t breathe|suicid|kill myself|heavy bleeding|soaking (a )?pad|faint(ed|ing)?|stroke|severe (headache|pain)|bleeding after menopause|blood in (my )?(pee|urine|poo|stool))\b/i;
const CALC = /\b(when is my next period|how many days|how long (was|is) my|count|average|cycle length|days since|calculate|trend in my)\b/i;
const EVIDENCE = /\b(research|study|studies|evidence|guideline|is (hrt|hormone therapy) safe|what does .* say|nice|who recommends|source)\b/i;
const COMPLEX = /\b(compare|explain why|pros and cons|summari[sz]e (my|the) (last|past)|trade-?offs?|in detail|step by step)\b/i;

export function classify(text: string): Features {
  const t = text.trim();
  const complexity = Math.min(1, t.split(/\s+/).length / 60 + (COMPLEX.test(t) ? 0.45 : 0));
  const containsHealthData = /\b(my|i)\b/i.test(t);
  const task: Task = URGENT.test(t) ? "urgent" : CALC.test(t) ? "calculation" : EVIDENCE.test(t) ? "evidence" : COMPLEX.test(t) ? "complex" : "conversation";
  return { task, complexity, containsHealthData };
}

/** Local-model confidence proxy: falls with task complexity. In production this comes from evaluation results per task type. */
export const localConfidence = (f: Features) => Math.max(0, 1 - f.complexity * 0.6);

export function route(f: Features, p: Policy): Decision {
  const path: string[] = [];
  if (p.requestsToday >= p.dailyLimit && f.task !== "urgent") return { route: "A", model: "none", path: ["Daily request limit reached"], blocked: "Rate limit: try again tomorrow. Urgent-symptom routing is never rate-limited." };
  if (f.task === "urgent") { path.push("Urgent-symptom rule matched", "Bypass all models"); return { route: "E", model: "Safety guidance + clinician / emergency services", path }; }
  path.push("No urgent symptoms detected");
  if (f.task === "calculation") { path.push("Arithmetic / dates / counts", "Never use an LLM for calculation"); return { route: "A", model: "Tested TypeScript/Python code", path }; }
  path.push("Not a pure calculation");
  if (f.task === "evidence") { path.push("Needs medical evidence", "Retrieve from curated knowledge base with sources"); return { route: "B", model: `${p.localModel} (explains retrieved passages)`, path }; }
  path.push("No evidence retrieval needed");
  const conf = localConfidence(f);
  path.push(`Local confidence ${(conf * 100).toFixed(0)}% vs threshold ${(p.confidenceThreshold * 100).toFixed(0)}%`);
  if (conf >= p.confidenceThreshold) { path.push("Local model is sufficient"); return { route: "C", model: p.localModel, path }; }
  if (!p.allowHosted) { path.push("Hosted models disabled by policy → stay local"); return { route: "C", model: p.localModel, path }; }
  if (f.containsHealthData && !p.userConsentHosted) { path.push("Personal health data without consent for hosted processing → stay local"); return { route: "C", model: p.localModel, path }; }
  if (p.spentUsd + p.estCostPerHostedCall > p.costCeilingUsd) { path.push("Monthly cost ceiling would be exceeded → stay local"); return { route: "C", model: p.localModel, path }; }
  path.push("Consent, policy and budget allow escalation");
  return { route: "D", model: p.hostedModel, path };
}

export const EXAMPLES = [
  "When is my next period likely?",
  "What does research say about hormone therapy and sleep?",
  "Can you help me write a note to remember my symptoms today?",
  "Compare my last three months of sleep and symptoms and explain why my energy has changed, step by step, with pros and cons of what I could try",
  "I have chest pain and feel faint",
  "How many days was my last cycle?",
];
