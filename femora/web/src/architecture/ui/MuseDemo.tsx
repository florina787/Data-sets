// The five-turn founder conversation, played through the real Muse engine in this browser.
import { useState } from "react";
import { Play, RotateCcw } from "lucide-react";
import type { Turn } from "../../muse/engine/types";
import { FOUNDER_DEMO, runConversation } from "./museBridge";
import { StatusBadge, Tech } from "./kit";

export function MuseDemo() {
  const [turns, setTurns] = useState<{ user: string; turn: Turn }[]>([]);
  const [shown, setShown] = useState(0);
  const play = async () => { const r = await runConversation(FOUNDER_DEMO); setTurns(r); setShown(1); };
  const next = () => setShown((n) => Math.min(turns.length, n + 1));
  return <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
    <div className="arch-card p-5">
      <div className="flex flex-wrap items-center gap-2"><StatusBadge status="implemented" /><span className="arch-mute text-sm">Real engine, synthetic person. No AI model and no network calls.</span></div>
      <div className="mt-4 space-y-4" aria-live="polite">
        {turns.slice(0, shown).map(({ user, turn }, i) => <div key={i} className="space-y-2">
          <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-[#e7cf9f] px-4 py-2 text-[15px] text-[#17140f]">{user}</p>
          <div className="max-w-[92%] rounded-2xl rounded-bl-sm bg-white/5 px-4 py-3 text-[15px] leading-relaxed whitespace-pre-line">{turn.text.replace(/\*\*/g, "")}</div>
          <Tech><p className="arch-mute text-xs">intent {turn.intent} · topic {turn.topic ?? "—"} · {turn.followUp ? `asks: ${turn.followUp.slot}` : "no question"} · safety {turn.safety.level} · {turn.timings.totalMs} ms · sources {turn.sources.join(", ") || "—"}</p></Tech>
        </div>)}
      </div>
      <div className="mt-5 flex gap-2">
        {shown === 0 ? <button className="arch-chip inline-flex items-center gap-1" onClick={play}><Play size={14} /> Play the conversation</button>
          : shown < turns.length ? <button className="arch-chip inline-flex items-center gap-1" onClick={next}><Play size={14} /> Next turn ({shown + 1}/{turns.length})</button>
          : <button className="arch-chip inline-flex items-center gap-1" onClick={() => { setTurns([]); setShown(0); }}><RotateCcw size={14} /> Replay</button>}
      </div>
    </div>
    <div className="arch-card space-y-3 p-5 text-[15px]">
      <h3 className="font-display text-2xl">What to notice</h3>
      <p><b className="arch-gold">Context.</b> Muse keeps her age, how long it's been and the topic across turns, and never asks for something she already said.</p>
      <p><b className="arch-gold">One question at most.</b> Each question is scored for usefulness, safety value and intrusiveness before it's asked.</p>
      <p><b className="arch-gold">Honest about tests.</b> A single FSH result can't confirm menopause, and Muse says so.</p>
      <p><b className="arch-gold">No diagnosis.</b> The last question gets population context and a route to a clinician, not a verdict.</p>
      <p><b className="arch-gold">Wearables, later.</b> Today Muse knows only what she types. Reading her wearable needs the native apps and backend on the roadmap.</p>
    </div>
  </div>;
}
