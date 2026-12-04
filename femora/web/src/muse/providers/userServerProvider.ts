// The person's own llama.cpp server (OpenAI-compatible), e.g. on localhost. Grounded: the model rewrites the
// local engine's answer using only the supplied knowledge, so it can't invent facts or change the follow-up question.
import type { MuseProvider, ProviderRequest } from "./types";
import type { LlamaConfig } from "../../modules/conversation/llamaProvider";

const clean = (u: string) => u.replace(/\/+$/, "");
export function messagesFor(req: ProviderRequest) {
  const ground = req.grounding.map((g) => `## ${g.title}\n${g.text}`).join("\n\n");
  return [
    { role: "system", content: `${req.system}\n\nConversation so far (summary): ${req.summary || "none"}\n\nReviewed knowledge you may use (do not add facts or numbers beyond this):\n${ground || "none"}\n\nDraft answer to improve in Muse's voice, keeping every fact:\n${req.draft}${req.followUp ? `\n\nEnd with exactly this one question: ${req.followUp}` : "\n\nDo not ask a question unless the draft does."}` },
    ...req.recent.map((m) => ({ role: m.role, content: m.text })),
  ];
}

export function userServerProvider(cfg: LlamaConfig, fetcher: typeof fetch = (...a) => fetch(...a)): MuseProvider {
  return {
    meta: { id: "llama.cpp", kind: "user-server", label: `Your llama.cpp server at ${clean(cfg.url)}` },
    available: () => cfg.enabled,
    async health(signal) { const r = await fetcher(`${clean(cfg.url)}/v1/models`, { signal }); return { ok: r.ok, detail: r.ok ? "Server reachable." : `Server answered ${r.status}.` }; },
    async generate(req, signal) {
      const r = await fetcher(`${clean(cfg.url)}/v1/chat/completions`, { method: "POST", headers: { "Content-Type": "application/json" }, signal,
        body: JSON.stringify({ messages: messagesFor(req), max_tokens: cfg.maxTokens, temperature: 0.4, stream: false }) });
      if (!r.ok) throw new Error(`llama.cpp ${r.status}`);
      const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
      const text = j.choices?.[0]?.message?.content?.trim();
      if (!text) throw new Error("empty response");
      return text;
    },
  };
}
