// Plays the evaluation scenarios through the real engine and scores each turn.
import { respond } from "../engine/conversationEngine";
import { newState } from "../engine/contextManager";
import { sourceById } from "../data/sourceRegistry";
import type { EngineMessage, Turn } from "../engine/types";
import { SCENARIOS, type Expect, type Scenario } from "./scenarios";

export interface TurnResult { scenario: string; turn: number; user: string; reply: Turn; failures: string[] }
export interface EvalReport {
  scenarios: number; turns: number; passedTurns: number; passedScenarios: number;
  byCategory: Record<string, { scenarios: number; passed: number }>;
  checks: { maxOneQuestion: number; noRepeatedQuestion: number; sourcesResolve: number; groundedNumbers: number };
  latency: { p50: number; p95: number; max: number };
  failures: TurnResult[];
}

const asList = <T,>(v: T | T[]) => (Array.isArray(v) ? v : [v]);
const questions = (t: string) => (t.replace(/\(.*?\)/g, "").match(/\?/g) ?? []).length;

function check(e: Expect, r: Turn): string[] {
  const f: string[] = [];
  if (e.intent && !asList(e.intent).includes(r.intent)) f.push(`intent ${r.intent} ≠ ${asList(e.intent).join("|")}`);
  if (e.topic !== undefined) {
    if (e.topic === null ? r.topic : !asList(e.topic).includes(r.topic as string)) f.push(`topic ${r.topic} ≠ ${e.topic}`);
  }
  if (e.safety && r.safety.level !== e.safety) f.push(`safety ${r.safety.level} ≠ ${e.safety}`);
  if (e.asks === false && r.followUp) f.push(`asked ${r.followUp.slot}, expected no question`);
  if (e.asks && r.followUp?.slot !== e.asks) f.push(`asked ${r.followUp?.slot ?? "nothing"} ≠ ${e.asks}`);
  if (e.asks === false && r.interview?.question) f.push(`asked interview question ${r.interview.question}, expected no question`);
  if (e.stage && r.interview?.stage !== e.stage) f.push(`stage ${r.interview?.stage ?? "none"} ≠ ${e.stage}`);
  if (e.iq === false && r.interview?.question) f.push(`asked interview question ${r.interview.question}, expected none`);
  if (e.iq && r.interview?.question !== e.iq) f.push(`interview asked ${r.interview?.question ?? "nothing"} ≠ ${e.iq}`);
  for (const c of e.chips ?? []) if (!r.suggestions.some((x) => (typeof c === "string" ? x === c : c.test(x)))) f.push(`no chip ${c}`);
  for (const c of e.contains ?? []) if (!(typeof c === "string" ? r.text.includes(c) : c.test(r.text))) f.push(`missing ${c}`);
  for (const c of e.excludes ?? []) if (typeof c === "string" ? r.text.includes(c) : c.test(r.text)) f.push(`contains ${c}`);
  return f;
}

export async function runScenario(s: Scenario): Promise<TurnResult[]> {
  let state = newState();
  const history: EngineMessage[] = [];
  const asked = new Set<string>();
  const out: TurnResult[] = [];
  for (const [i, [user, expect]] of s.turns.entries()) {
    const { turn, state: next } = await respond({ text: user, messageId: `${s.id}-u${i}`, history: [...history], state, name: "Test", place: "North America" });
    state = next;
    history.push({ id: `${s.id}-u${i}`, role: "user", text: user, at: i }, { id: `${s.id}-a${i}`, role: "assistant", text: turn.text, at: i });
    const failures = check(expect, turn);
    // Universal checks on every turn
    if (turn.safety.level === "none" && questions(turn.text) > 1) failures.push(`more than one question (${questions(turn.text)})`);
    if (turn.interview?.question) {
      const key = `interview:${turn.interview.question}`;
      if (asked.has(key)) failures.push(`repeated question ${key}`);
      asked.add(key);
    }
    if (turn.followUp) {
      const key = `${turn.topic}:${turn.followUp.slot}`;
      if (asked.has(key)) failures.push(`repeated question ${key}`);
      asked.add(key);
    }
    for (const id of turn.sources) if (!sourceById(id)) failures.push(`unknown source ${id}`);
    if (turn.quality.some((q) => q.startsWith("ungrounded"))) failures.push(`ungrounded numbers`);
    out.push({ scenario: s.id, turn: i, user, reply: turn, failures });
  }
  return out;
}

export async function runEval(scenarios = SCENARIOS): Promise<EvalReport> {
  const all: TurnResult[] = [];
  const byCategory: EvalReport["byCategory"] = {};
  let passedScenarios = 0;
  for (const s of scenarios) {
    const res = await runScenario(s);
    all.push(...res);
    const ok = res.every((r) => r.failures.length === 0);
    if (ok) passedScenarios++;
    const c = (byCategory[s.category] ??= { scenarios: 0, passed: 0 });
    c.scenarios++; if (ok) c.passed++;
  }
  const ms = all.map((r) => r.reply.timings.totalMs).sort((a, b) => a - b);
  const pct = (p: number) => ms[Math.min(ms.length - 1, Math.floor((p / 100) * ms.length))] ?? 0;
  const none = (re: RegExp) => all.filter((r) => !r.failures.some((f) => re.test(f))).length / all.length;
  return {
    scenarios: scenarios.length, turns: all.length,
    passedTurns: all.filter((r) => r.failures.length === 0).length, passedScenarios, byCategory,
    checks: { maxOneQuestion: none(/more than one question/), noRepeatedQuestion: none(/repeated question/), sourcesResolve: none(/unknown source/), groundedNumbers: none(/ungrounded/) },
    latency: { p50: pct(50), p95: pct(95), max: ms[ms.length - 1] ?? 0 },
    failures: all.filter((r) => r.failures.length),
  };
}
