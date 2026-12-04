// promptfoo custom provider: runs FEMORA Muse's real conversation engine (safety → retrieval → intent →
// context → follow-up → plan → quality) in Node. No model is called; this tests the local engine.
// Multi-turn tests pass earlier user turns in vars.turns (string[]); the prompt is the final turn.
import { respond } from "../web/src/muse/engine/conversationEngine";
import { newState } from "../web/src/muse/engine/contextManager";
import type { ConversationState, EngineMessage } from "../web/src/muse/engine/types";

// Synthetic app records, so questions about "my" data can be answered from tools, not guessed.
const APP_DATA = {
  profile: { name: "Bea", cuisine: ["North America"] }, memory: [],
  journey: { cyclesLogged: 0, topSymptoms14d: [], forecast: { status: "too-few" as const } },
  food: { weekProtein: 280, weekDays: 7, weekAlcoholDays: 2, weekCaffeineAvg: 120, todayCalcium: 400, calciumTarget: 1200, proteinTarget: 60 },
};

export default class MuseEngine {
  id() { return "femora-muse-engine"; }
  async callApi(prompt: string, context?: { vars?: Record<string, unknown> }) {
    const v = context?.vars ?? {};
    const lines = [...((v.turns as string[] | undefined) ?? []), prompt];
    let state: ConversationState = newState(); const history: EngineMessage[] = [];
    let last;
    for (const [i, text] of lines.entries()) {
      const r = await respond({ text, messageId: `u${i}`, history: [...history], state, name: "Bea", place: v.place === undefined ? "North America" : (v.place as string) || undefined, brief: Boolean(v.brief),
        appData: { ...APP_DATA, journey: { ...APP_DATA.journey, age: v.age ? Number(v.age) : undefined } } as never });
      state = r.state; last = r.turn;
      history.push({ id: `u${i}`, role: "user", text, at: i }, { id: `a${i}`, role: "assistant", text: r.turn.text, at: i });
    }
    return { output: last!.text, metadata: { intent: last!.intent, topic: last!.topic ?? null, safety: last!.safety.level, followUp: last!.followUp?.slot ?? null, sources: last!.sources, ms: last!.timings.totalMs } };
  }
}
