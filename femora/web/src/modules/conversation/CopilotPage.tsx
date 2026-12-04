// Muse: the conversation-first centre of FEMORA. Logic lives in src/muse/engine; this file is presentation only.
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Archive, ArchiveRestore, BookOpen, Check, Copy, Download, Eraser, Info, Mic, Pencil, Plus, RefreshCw, Search, Send, Shield, Square, ThumbsDown, ThumbsUp, Trash2 } from "lucide-react";
import { useApp } from "../../lib/app-state";
import { Markdown } from "../../lib/markdown";
import { Badge, Button, inputCls } from "../../components/ui";
import { STAGE_LABEL } from "../../data/examples/profiles";
import { foodFacts } from "../nutrition/summary";
import { journeyFacts, type Period } from "../journey/logic";
import { forecastNextPeriod } from "../forecast/forecast";
import { bodyFacts, type BodyRecord } from "../body/logic";
import { load } from "../../lib/storage";
import { sourceById } from "../../muse/data/sourceRegistry";
import { entry } from "../../muse/knowledge";
import { useMuse } from "../../muse/ui/useMuse";
import { activeMuseProvider } from "../../muse/providers/registry";
import { exportConversations, type StoredMessage } from "../../muse/storage/conversationRepository";
import { percentile } from "../../muse/engine/latencyManager";

const STARTERS = ["My periods have become irregular", "I feel tired all the time", "What is perimenopause?", "I'm waking up with night sweats", "Help me prepare for a doctor's appointment", "I just need to talk"];
const TYPE_LABEL: Record<string, string> = { safety: "Safety response", factual: "Explanation", detailed: "Detailed explanation", "personal-concern": "Personal concern", comparison: "Comparison", plan: "Plan", summary: "Summary", emotional: "Support", uncertain: "Uncertain: more information needed", clarify: "Clarifying question", companion: "Conversation", "personal-data": "From your own records", greeting: "Greeting" };

export function CopilotPage() {
  const app = useApp();
  const nav = useNavigate();
  const provider = useMemo(() => activeMuseProvider(), []);
  const m = useMuse({
    profileId: app.profile.id, name: app.profile.name, place: app.location?.region, provider,
    appData: () => {
      const ps = load<Period[]>(`periods:${app.profile.id}`, []);
      return {
        brief: false, memory: [],
        profile: { name: app.profile.name, stage: app.profile.stage ? STAGE_LABEL[app.profile.stage] : undefined, cuisine: app.profile.cuisine, diet: app.profile.diet, livesAlone: app.profile.livesAlone },
        food: foodFacts(app.profile.id), body: bodyFacts(load<BodyRecord[]>(`body:${app.profile.id}`, [])),
        journey: { ...journeyFacts(ps, app.symptoms), forecast: forecastNextPeriod(ps), age: app.profile.age || undefined },
      };
    },
  });
  const [draft, setDraft] = useState("");
  const [q, setQ] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [brief, setBrief] = useState(false);
  const [listening, setListening] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const active = m.active;

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return m.list.filter((c) => c.archived === showArchived && (!s || c.title.toLowerCase().includes(s) || c.messages.some((x) => x.text.toLowerCase().includes(s))));
  }, [m.list, q, showArchived]);

  useEffect(() => { const el = scroller.current; if (el) el.scrollTop = el.scrollHeight; }, [active?.messages.length, m.streaming?.shown, m.busy]);

  const submit = (text: string) => { if (!text.trim()) return; void m.send(text, undefined, brief); setDraft(""); composer.current?.focus(); };
  const lastAssistant = [...(active?.messages ?? [])].reverse().find((x) => x.role === "assistant");

  function voice() {
    const SR = (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any }).SpeechRecognition // eslint-disable-line @typescript-eslint/no-explicit-any
      ?? (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition; // eslint-disable-line @typescript-eslint/no-explicit-any
    if (!SR) { alert("Voice input isn't supported in this browser. Try Chrome or Edge."); return; }
    const rec = new SR();
    rec.lang = navigator.language || "en-US"; rec.interimResults = false;
    rec.onresult = (e: any) => setDraft((d) => (d ? d + " " : "") + e.results[0][0].transcript); // eslint-disable-line @typescript-eslint/no-explicit-any
    rec.onend = () => setListening(false);
    setListening(true); rec.start();
  }

  function download() {
    const url = URL.createObjectURL(new Blob([exportConversations(active ? [active] : m.list)], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = `femora-muse-${active ? active.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase() : "conversations"}.json`; a.click(); URL.revokeObjectURL(url);
  }

  return (
    <div className="grid h-[calc(100dvh-8.5rem)] min-h-[540px] gap-4 lg:grid-cols-[280px_1fr]">
      <aside className="hidden flex-col gap-3 overflow-hidden rounded-f bg-surface p-4 shadow-f lg:flex" aria-label="Conversations">
        <Button variant="primary" onClick={() => m.newConversation()}><Plus size={16} /> New conversation</Button>
        <label className="relative"><span className="sr-only">Search conversations</span>
          <Search size={15} className="absolute left-3 top-3 text-muted" aria-hidden />
          <input className={inputCls + " pl-9"} placeholder="Search conversations" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <div className="flex gap-1 text-sm" role="group" aria-label="Show">
          <button aria-pressed={!showArchived} className={`rounded-full px-3 py-1 ${!showArchived ? "bg-surface-2 font-medium" : "text-muted"}`} onClick={() => setShowArchived(false)}>Active</button>
          <button aria-pressed={showArchived} className={`rounded-full px-3 py-1 ${showArchived ? "bg-surface-2 font-medium" : "text-muted"}`} onClick={() => setShowArchived(true)}>Archived</button>
        </div>
        <ul className="-mx-1 flex-1 space-y-1 overflow-y-auto">
          {shown.length === 0 && <li className="px-2 py-4 text-sm text-muted">{q ? "No matches." : showArchived ? "Nothing archived." : "Your conversations will appear here."}</li>}
          {shown.map((c) => (
            <li key={c.id} className={`group rounded-f-sm px-2 py-2 ${c.id === m.activeId ? "bg-surface-2" : "hover:bg-surface-2"}`}>
              <button className="w-full text-left" onClick={() => m.setActiveId(c.id)} aria-current={c.id === m.activeId ? "true" : undefined}>
                <div className="truncate text-sm font-medium">{c.title}</div>
                <div className="text-xs text-muted">{c.messages.length} messages · {new Date(c.updatedAt).toLocaleDateString()}</div>
              </button>
              <div className="mt-1 flex gap-1 opacity-70 group-hover:opacity-100 group-focus-within:opacity-100">
                <IconBtn label={`Rename ${c.title}`} onClick={() => { const t = prompt("Rename conversation", c.title); if (t?.trim()) m.rename(c.id, t.trim()); }}><Pencil size={14} /></IconBtn>
                <IconBtn label={c.archived ? `Unarchive ${c.title}` : `Archive ${c.title}`} onClick={() => m.archive(c.id, !c.archived)}>{c.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />}</IconBtn>
                <IconBtn label={`Delete ${c.title}`} onClick={() => { if (confirm("Delete this conversation permanently?")) m.remove(c.id); }}><Trash2 size={14} /></IconBtn>
              </div>
            </li>
          ))}
        </ul>
        <button className="flex items-center gap-2 rounded-f-sm px-2 py-2 text-left text-sm text-muted hover:bg-surface-2" onClick={() => setShowPrivacy(true)}><Shield size={15} /> Privacy & history</button>
      </aside>

      <section className="relative flex min-h-0 flex-col overflow-hidden rounded-f bg-surface shadow-f" aria-label="Muse conversation">
        <header className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 sm:px-5">
          <h1 className="font-display text-xl">Muse</h1>
          <Badge tone={provider.meta.kind === "local" ? "neutral" : "good"} title={provider.meta.label}>{provider.meta.kind === "local" ? "Local knowledge engine · no AI model" : provider.meta.label}</Badge>
          <div className="ml-auto flex items-center gap-2">
            <label data-tour="brief" className="flex items-center gap-2 text-sm"><input type="checkbox" checked={brief} onChange={(e) => setBrief(e.target.checked)} /> Brief answers</label>
            {active && active.messages.length > 0 && <Button size="sm" variant="ghost" onClick={() => { if (confirm("Clear this conversation?")) m.clearConversation(); }} aria-label="Clear conversation"><Eraser size={15} /><span className="hidden sm:inline">Clear</span></Button>}
            {active && active.messages.length > 0 && <Button size="sm" variant="ghost" onClick={download} aria-label="Export conversation"><Download size={15} /><span className="hidden sm:inline">Export</span></Button>}
            <Button size="sm" variant="ghost" className="lg:hidden" onClick={() => setShowPrivacy(true)} aria-label="Privacy and history"><Shield size={15} /></Button>
            <Button size="sm" className="lg:hidden" onClick={() => m.newConversation()}><Plus size={14} /> New</Button>
          </div>
        </header>

        {m.notice && (
          <div className="flex items-center gap-2 border-b border-line bg-surface-2 px-5 py-2 text-sm" role="status">
            {m.notice === "migrated" ? "Your earlier conversations were moved to the new Muse history format." : "Some saved conversation data couldn't be read, so it was safely reset."}
            <button className="ml-auto underline" onClick={m.dismissNotice}>Dismiss</button>
          </div>
        )}

        <div ref={scroller} className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6" aria-label="Messages">
          {!active || active.messages.length === 0 ? (
            <div className="mx-auto max-w-xl py-6 text-center">
              <div className="font-display text-3xl leading-tight">Hi {app.profile.name}. What's on your mind?</div>
              <p className="mx-auto mt-3 max-w-md text-muted">Ask about cycles, perimenopause, sleep, energy or anything that's weighing on you. Muse keeps track of what you've said in this conversation and asks only what it needs.</p>
              <div data-tour="modes" className="mt-6 flex flex-wrap justify-center gap-2" aria-label="Conversation starters">
                {STARTERS.map((s) => <button key={s} onClick={() => submit(s)} className="rounded-full border border-line px-3.5 py-2 text-sm hover:bg-surface-2">{s}</button>)}
              </div>
              <p className="mt-6 text-xs text-muted">{m.privacy.keepHistory ? "Conversations are saved in this browser only." : "This conversation stays in this tab and disappears when you close it, unless you turn on history."}</p>
            </div>
          ) : active.messages.map((msg) => (
            <MessageRow key={msg.id} msg={msg} isLast={msg.id === lastAssistant?.id} busy={m.busy}
              onCopy={() => navigator.clipboard?.writeText(msg.text)} onRegenerate={() => m.regenerate(msg.id)}
              onFeedback={(r) => m.feedback(msg.id, r)} onAction={(p) => nav(p)} />
          ))}
          {m.streaming && m.streaming.convId === active?.id && (
            <div className="flex justify-start"><div className="max-w-[88%] rounded-f bg-surface-2 px-4 py-3"><Markdown text={m.streaming.shown} /></div></div>
          )}
          {m.busy && !m.streaming && <div className="flex justify-start" role="status"><span className="inline-flex items-center gap-2 rounded-f bg-surface-2 px-4 py-3 text-muted"><span className="h-2 w-2 animate-pulse rounded-full bg-accent" /> Muse is thinking…</span></div>}
          {m.error && m.error.convId === active?.id && (
            <div role="alert" className="rounded-f border border-danger/40 bg-surface p-3 text-sm">Muse couldn't answer that. <button className="ml-2 inline-flex items-center gap-1 font-medium text-primary underline" onClick={m.retry}><RefreshCw size={14} /> Retry</button></div>
          )}
          {active && !m.busy && lastAssistant?.meta?.suggestions?.length ? (
            <div className="flex flex-wrap gap-2" aria-label="Suggested next questions">
              {lastAssistant.meta.suggestions.map((s) => <button key={s} onClick={() => submit(s)} className="rounded-full border border-line px-3 py-1.5 text-sm hover:bg-surface-2">{s}</button>)}
            </div>
          ) : null}
        </div>
        <div className="sr-only" aria-live="polite">{m.announce}</div>

        <form data-tour="composer" className="border-t border-line p-3 sm:p-4" onSubmit={(e) => { e.preventDefault(); submit(draft); }}>
          <div className="flex items-end gap-2">
            <label className="flex-1"><span className="sr-only">Message Muse</span>
              <textarea ref={composer} rows={2} className={inputCls + " resize-none"} placeholder="Write as much as you like…" value={draft}
                onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(draft); } }} />
            </label>
            <Button aria-label="Voice input" onClick={voice} className={listening ? "!bg-warm text-white" : ""}><Mic size={18} /></Button>
            {m.streaming ? <Button aria-label="Stop" onClick={m.stop}><Square size={16} /></Button>
              : <Button type="submit" variant="primary" aria-label="Send" disabled={!draft.trim() || m.busy}><Send size={18} /></Button>}
          </div>
          <p className="mt-2 text-xs text-muted">Enter to send · Shift+Enter for a new line. Muse is a wellbeing companion, not a clinician, and can't diagnose. In an emergency, call your local emergency number.</p>
        </form>

        {showPrivacy && <PrivacyPanel m={m} onClose={() => setShowPrivacy(false)} />}
      </section>
    </div>
  );
}

function MessageRow({ msg, isLast, busy, onCopy, onRegenerate, onFeedback, onAction }: { msg: StoredMessage; isLast: boolean; busy: boolean; onCopy: () => void; onRegenerate: () => void; onFeedback: (r: "helpful" | "not-helpful") => void; onAction: (path: string) => void }) {
  const [copied, setCopied] = useState(false);
  if (msg.role === "user") return <div className="flex justify-end"><p className="max-w-[85%] whitespace-pre-wrap rounded-f bg-primary px-4 py-2.5 text-[15px] text-primary-ink">{msg.text}</p></div>;
  const meta = msg.meta;
  const safety = meta?.type === "safety";
  return (
    <article className="flex justify-start" aria-label="Muse reply">
      <div className={`max-w-[92%] sm:max-w-[85%] rounded-f px-4 py-3 ${safety ? "border-2 border-danger bg-surface" : "bg-surface-2"}`}>
        {safety && <div className="mb-1"><Badge tone="danger">{meta?.safety === "crisis" || meta?.safety === "distress" ? "Safety check" : meta?.safety === "emergency" ? "Seek help now" : meta?.safety === "medication" ? "Medication question" : "Please get this checked"}</Badge></div>}
        <Markdown text={msg.text} />
        {meta?.stopped && <p className="mt-1 text-xs italic text-muted">Stopped.</p>}
        {meta?.actions?.length ? <div className="mt-2 flex flex-wrap gap-2">{meta.actions.map((a) => <Button key={a.label} size="sm" variant="ghost" className="border border-line" onClick={() => onAction(a.payload)}>{a.label}</Button>)}</div> : null}
        {meta && (
          <div className="mt-2 space-y-1">
            {meta.sources.length > 0 && (
              <details className="text-sm">
                <summary className="flex cursor-pointer items-center gap-1 text-xs text-muted"><BookOpen size={13} /> {meta.sources.length} source{meta.sources.length > 1 ? "s" : ""}</summary>
                <ul className="mt-1 space-y-1 text-xs">
                  {meta.sources.map((id) => { const s = sourceById(id); return s ? <li key={id}><a className="text-primary underline" href={s.url} target="_blank" rel="noreferrer">{s.title}</a> · {s.publisher}, {s.year}</li> : null; })}
                </ul>
              </details>
            )}
            <details className="text-xs text-muted">
              <summary className="flex cursor-pointer items-center gap-1"><Info size={13} /> About this answer</summary>
              <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
                <dt>Type</dt><dd>{TYPE_LABEL[meta.type] ?? meta.type}</dd>
                {meta.topic && <><dt>Topic</dt><dd>{entry(meta.topic)?.title ?? meta.topic}</dd></>}
                <dt>Made by</dt><dd>{meta.provider === "safety-rules" ? "Safety rules (run before anything else)" : meta.provider === "muse-library" ? "Muse's reviewed conversation library" : meta.provider.startsWith("muse-local") ? `Local knowledge engine, no AI model${meta.provider.includes("fallback") ? " (fallback)" : ""}` : meta.provider}</dd>
                <dt>Confidence</dt><dd>{meta.confidence}</dd>
                <dt>Time</dt><dd>{meta.timings.totalMs} ms on this device</dd>
                {meta.followUp && <><dt>Asked</dt><dd>One follow-up, because the answer would change the advice</dd></>}
              </dl>
            </details>
          </div>
        )}
        <div className="mt-2 flex gap-1 text-muted">
          <IconBtn label={copied ? "Copied" : "Copy reply"} onClick={() => { onCopy(); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? <Check size={14} /> : <Copy size={14} />}</IconBtn>
          {isLast && !busy && <IconBtn label="Regenerate reply" onClick={onRegenerate}><RefreshCw size={14} /></IconBtn>}
          {meta && !safety && <>
            <IconBtn label="Helpful" pressed={meta.feedback === "helpful"} onClick={() => onFeedback("helpful")}><ThumbsUp size={14} /></IconBtn>
            <IconBtn label="Not helpful" pressed={meta.feedback === "not-helpful"} onClick={() => onFeedback("not-helpful")}><ThumbsDown size={14} /></IconBtn>
          </>}
        </div>
      </div>
    </article>
  );
}

function PrivacyPanel({ m, onClose }: { m: ReturnType<typeof useMuse>; onClose: () => void }) {
  const [stats, setStats] = useState<{ n: number; p50: number; p95: number } | null>(null);
  useEffect(() => { void m.metrics.list().then((l) => { const t = l.filter((e) => e.kind === "turn").map((e) => (e as { latency: { totalMs: number } }).latency?.totalMs ?? 0); setStats({ n: t.length, p50: percentile(t, 50), p95: percentile(t, 95) }); }); }, [m.metrics, m.privacy.localDiagnostics]);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.focus(); const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);
  return (
    <div className="absolute inset-0 z-10 flex items-start justify-center bg-black/30 p-4" onClick={onClose}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="muse-privacy-title" className="max-h-full w-full max-w-lg overflow-y-auto rounded-f bg-surface p-5 shadow-f outline-none" onClick={(e) => e.stopPropagation()}>
        <h2 id="muse-privacy-title" className="font-display text-xl">Privacy & history</h2>
        <p className="mt-2 text-sm text-muted">Muse runs in your browser. Nothing you write is sent to FEMORA or any AI service. There is no FEMORA server yet.</p>
        <div className="mt-4 space-y-3 text-sm">
          <label className="flex gap-3"><input type="checkbox" className="mt-1" checked={m.privacy.keepHistory} onChange={(e) => m.setPrivacy({ ...m.privacy, keepHistory: e.target.checked })} />
            <span><b>Keep my conversations on this device</b><br /><span className="text-muted">Off: conversations stay in this tab and are gone when you close it. On: saved in this browser's storage, which isn't encrypted. Anyone using this device and browser could read them.</span></span></label>
          <label className="flex gap-3"><input type="checkbox" className="mt-1" checked={m.privacy.localDiagnostics} onChange={(e) => m.setPrivacy({ ...m.privacy, localDiagnostics: e.target.checked })} />
            <span><b>Keep anonymous quality metrics on this device</b><br /><span className="text-muted">Response times, topic categories and your thumbs up/down. Never the text of your messages. Never sent anywhere.</span>
              {m.privacy.localDiagnostics && stats && <span className="mt-1 block text-xs">{stats.n} replies measured · median {stats.p50.toFixed(1)} ms · 95th percentile {stats.p95.toFixed(1)} ms</span>}</span></label>
          <label className="flex gap-3 opacity-70"><input type="checkbox" className="mt-1" disabled checked={false} readOnly />
            <span><b>Use a hosted AI model</b><br /><span className="text-muted">Not available. This needs a secure FEMORA backend that keeps model keys off your device, and that hasn't been built yet.</span></span></label>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={() => { if (confirm("Delete all Muse conversations from this browser?")) m.deleteAll(); }}><Trash2 size={15} /> Delete all conversations</Button>
          {m.privacy.localDiagnostics && <Button onClick={() => { void m.metrics.clear(); setStats({ n: 0, p50: 0, p95: 0 }); }}>Clear metrics</Button>}
          <Button variant="primary" className="ml-auto" onClick={onClose}>Done</Button>
        </div>
      </div>
    </div>
  );
}

function IconBtn({ label, onClick, children, pressed }: { label: string; onClick: () => void; children: React.ReactNode; pressed?: boolean }) {
  return <button type="button" aria-label={label} title={label} aria-pressed={pressed} onClick={onClick} className={`rounded-md p-1.5 hover:bg-line hover:text-ink ${pressed ? "bg-line text-ink" : "text-muted"}`}>{children}</button>;
}
