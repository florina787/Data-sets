// Runs the real Muse engine (local, no model, no network) for the showcase demos.
import { respond } from "../../muse/engine/conversationEngine";
import { newState } from "../../muse/engine/contextManager";
import type { ConversationState, EngineMessage, Turn } from "../../muse/engine/types";

export async function runConversation(lines: string[]): Promise<{ user: string; turn: Turn }[]> {
  let state: ConversationState = newState(); const history: EngineMessage[] = []; const out: { user: string; turn: Turn }[] = [];
  for (const [i, text] of lines.entries()) {
    const r = await respond({ text, messageId: `demo-u${i}`, history: [...history], state, name: "", place: "North America" });
    state = r.state; out.push({ user: text, turn: r.turn });
    history.push({ id: `demo-u${i}`, role: "user", text, at: i }, { id: `demo-a${i}`, role: "assistant", text: r.turn.text, at: i });
  }
  return out;
}
export async function askMuse(lines: string[]) { const r = await runConversation(lines); return r[r.length - 1].turn.text; }

export const FOUNDER_DEMO = [
  "I have been waking up at night and my periods are becoming irregular.",
  "I'm 46 and this has been happening for about six months.",
  "My latest blood report has an FSH result.",
  "I also have a wearable and my sleep has worsened.",
  "So does this mean I am in menopause?",
];
