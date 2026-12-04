// State and actions for the Muse chat UI. Business logic stays in the engine; this hook wires it to storage.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { uid } from "../../lib/storage";
import { respond, type EngineInput } from "../engine/conversationEngine";
import { newState } from "../engine/contextManager";
import { turnEvent, feedbackEvent } from "../engine/metadataManager";
import type { MuseProvider } from "../providers/types";
import { loadConversations, saveConversations, moveConversations, deleteAllConversations, type StoredConversation, type StoredMessage } from "../storage/conversationRepository";
import { loadPrivacy, savePrivacy, type MusePrivacy } from "../storage/privacy";
import { LocalMetadataRepository } from "../storage/metadataRepository";

export const titleFrom = (t: string) => { const s = t.replace(/\s+/g, " ").trim(); return s.length > 44 ? s.slice(0, 42).trimEnd() + "…" : s || "New conversation"; };
const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export interface Streaming { convId: string; messageId: string; shown: string; full: string }

export function useMuse(opts: { profileId: string; name: string; place?: string; appData: () => EngineInput["appData"]; provider?: MuseProvider }) {
  const [privacy, setPrivacyState] = useState<MusePrivacy>(() => loadPrivacy());
  const initial = useMemo(() => loadConversations(opts.profileId, privacy.keepHistory), [opts.profileId]); // eslint-disable-line react-hooks/exhaustive-deps
  const [list, setList] = useState<StoredConversation[]>(initial.conversations);
  const [notice, setNotice] = useState(initial.notice);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [streaming, setStreaming] = useState<Streaming | null>(null);
  const [error, setError] = useState<{ convId: string; text: string } | null>(null);
  const [announce, setAnnounce] = useState("");
  const stopRef = useRef(false);
  const fastForward = useRef(false);
  const busyRef = useRef(false);   // state updates lag; the ref is the source of truth for "a reply is in progress"
  const queued = useRef<{ text: string; brief?: boolean } | null>(null);
  const metrics = useMemo(() => new LocalMetadataRepository(() => loadPrivacy().localDiagnostics), []);

  useEffect(() => { saveConversations(opts.profileId, privacy.keepHistory, list); }, [list, opts.profileId, privacy.keepHistory]);
  const active = list.find((c) => c.id === activeId) ?? null;

  const setPrivacy = useCallback((p: MusePrivacy) => {
    if (p.keepHistory !== privacy.keepHistory) moveConversations(opts.profileId, privacy.keepHistory, p.keepHistory);
    if (!p.localDiagnostics && privacy.localDiagnostics) void metrics.clear();
    savePrivacy(p); setPrivacyState(p);
  }, [privacy, opts.profileId, metrics]);

  const update = (id: string, f: (c: StoredConversation) => StoredConversation) => setList((l) => { const c = l.find((x) => x.id === id); return c ? [f(c), ...l.filter((x) => x.id !== id)] : l; });

  const newConversation = useCallback(() => {
    const c: StoredConversation = { id: uid(), title: "New conversation", createdAt: Date.now(), updatedAt: Date.now(), archived: false, messages: [], state: newState() };
    setList((l) => [c, ...l]); setActiveId(c.id); setError(null); return c;
  }, []);

  async function reveal(convId: string, msg: StoredMessage) {
    if (reducedMotion()) return msg.text;
    const chunks = msg.text.match(/\S+\s*/g) ?? [msg.text];
    let shown = "";
    stopRef.current = false; fastForward.current = false;
    for (let i = 0; i < chunks.length; i += 4) {
      if (stopRef.current || fastForward.current) break;
      shown += chunks.slice(i, i + 4).join("");
      setStreaming({ convId, messageId: msg.id, shown, full: msg.text });
      await new Promise((r) => setTimeout(r, 16));
    }
    return stopRef.current ? shown : msg.text;   // fast-forward shows the full reply
  }

  /** Send a user message (or re-run the engine for `regenerateOf`). */
  const send = useCallback(async (text: string, regenerateOf?: string, brief?: boolean) => {
    const t = text.trim();
    if (!t) return;
    // Sending while a reply is still appearing: show that reply in full, then send this one.
    if (busyRef.current) { queued.current = { text: t, brief }; fastForward.current = true; return; }
    busyRef.current = true; setBusy(true); setError(null);
    const conv = active ?? newConversation();
    // For regenerate: drop the last assistant reply and reuse the state from before the user turn.
    let history = conv.messages;
    let state = conv.state;
    let userId = uid();
    if (regenerateOf) {
      // Re-run the last turn from the state as it was before that user message.
      const idx = conv.messages.findIndex((m) => m.id === regenerateOf);
      history = conv.messages.slice(0, Math.max(0, idx - 1));
      state = conv.prevState ?? conv.state;
      userId = conv.messages[idx - 1]?.id ?? userId;
    }
    const userMsg: StoredMessage = { id: userId, role: "user", text: t, at: Date.now() };
    const prevState = state;
    if (!regenerateOf) update(conv.id, (c) => ({ ...c, messages: [...c.messages, userMsg], updatedAt: Date.now(), title: c.messages.length === 0 ? titleFrom(t) : c.title }));
    else update(conv.id, (c) => ({ ...c, messages: c.messages.filter((m) => m.id !== regenerateOf) }));
    try {
      const out = await respond({ text: t, messageId: userId, history: history.map(({ id, role, text, at }) => ({ id, role, text, at })), state, name: opts.name, place: opts.place, appData: opts.appData(), provider: opts.provider, brief });
      const tr = out.turn;
      const msg: StoredMessage = { id: uid(), role: "assistant", text: tr.text, at: Date.now(), meta: { type: tr.type, intent: tr.intent, topic: tr.topic, sources: tr.sources, suggestions: tr.suggestions,
        followUp: tr.followUp && { slot: tr.followUp.slot, question: tr.followUp.question }, safety: tr.safety.level, confidence: tr.confidence, timings: tr.timings, provider: tr.provider, actions: tr.actions } };
      const finalText = await reveal(conv.id, msg);
      const stopped = finalText !== msg.text;
      const saved = { ...msg, text: finalText, meta: { ...msg.meta!, stopped } };
      update(conv.id, (c) => ({ ...c, messages: [...c.messages, saved], state: out.state, updatedAt: Date.now(), prevState }));
      setStreaming(null);
      setAnnounce(`Muse replied: ${finalText.slice(0, 300)}`);
      const answered = prevState.pending ? out.state.asked.find((a) => a.slot === prevState.pending!.slot && a.turn === prevState.pending!.turn)?.answered : undefined;
      void metrics.record(turnEvent(tr, { conversationId: conv.id, messageId: msg.id }, { followUpAnswered: answered }));
    } catch (e) {
      setStreaming(null);
      setError({ convId: conv.id, text: t });
      void metrics.record({ ...turnEventError(conv.id), error: e instanceof Error ? e.message : "engine-error" } as never);
    } finally {
      busyRef.current = false; setBusy(false);
      const next = queued.current; queued.current = null;
      if (next) setTimeout(() => sendRef.current?.(next.text, undefined, next.brief), 0);
    }
  }, [active, busy, newConversation, opts, metrics]); // eslint-disable-line react-hooks/exhaustive-deps

  const sendRef = useRef(send);
  useEffect(() => { sendRef.current = send; }, [send]);
  const stop = () => { stopRef.current = true; };
  const retry = () => { if (error) { const c = list.find((x) => x.id === error.convId); if (c) { update(c.id, (x) => ({ ...x, messages: x.messages.filter((m, i) => !(i === x.messages.length - 1 && m.role === "user" && m.text === error.text)) })); void send(error.text); } } };
  const regenerate = (assistantId: string) => { if (!active) return; const i = active.messages.findIndex((m) => m.id === assistantId); const u = active.messages[i - 1]; if (u?.role === "user") void send(u.text, assistantId); };
  const feedback = (messageId: string, rating: "helpful" | "not-helpful") => {
    if (!active) return;
    update(active.id, (c) => ({ ...c, messages: c.messages.map((m) => (m.id === messageId && m.meta ? { ...m, meta: { ...m.meta, feedback: rating } } : m)) }));
    void metrics.record(feedbackEvent({ conversationId: active.id, messageId }, rating));
  };
  const clearConversation = () => { if (active) update(active.id, (c) => ({ ...c, messages: [], state: newState(), title: "New conversation" })); };
  const rename = (id: string, title: string) => update(id, (c) => ({ ...c, title }));
  const archive = (id: string, archived: boolean) => { update(id, (c) => ({ ...c, archived })); if (id === activeId) setActiveId(null); };
  const remove = (id: string) => { setList((l) => l.filter((c) => c.id !== id)); if (id === activeId) setActiveId(null); };
  const deleteAll = () => { deleteAllConversations(opts.profileId); setList([]); setActiveId(null); };

  return { list, active, activeId, setActiveId, busy, streaming, error, announce, notice, dismissNotice: () => setNotice(undefined), privacy, setPrivacy, metrics,
    send, stop, retry, regenerate, feedback, newConversation, clearConversation, rename, archive, remove, deleteAll };
}

function turnEventError(conversationId: string) {
  return { schema: 1, kind: "turn", sessionId: "", conversationId, messageId: "", at: Date.now(), feature: "muse-chat" };
}
