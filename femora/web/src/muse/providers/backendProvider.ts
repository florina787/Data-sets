// Adapter for a future FEMORA backend (e.g. FastAPI) that holds model keys server-side and authenticates users.
// Disabled unless VITE_MUSE_BACKEND_URL is set at build time AND the user allows hosted replies. No key ever
// reaches the browser: the backend owns provider credentials (Anthropic, OpenAI or a private model).
import type { MuseProvider, ProviderRequest } from "./types";

export const BACKEND_URL = (import.meta.env?.VITE_MUSE_BACKEND_URL as string | undefined)?.replace(/\/+$/, "") || undefined;
export const TIMEOUT_MS = 15000;

function withTimeout(signal?: AbortSignal) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(new Error("timeout")), TIMEOUT_MS);
  signal?.addEventListener("abort", () => c.abort(signal.reason));
  return { signal: c.signal, done: () => clearTimeout(t) };
}

export function backendProvider(url = BACKEND_URL, allowed: () => boolean = () => false, fetcher: typeof fetch = (...a) => fetch(...a)): MuseProvider {
  return {
    meta: { id: "femora-backend", kind: "hosted", label: url ? `FEMORA backend (${new URL(url).host})` : "FEMORA backend (not configured)" },
    available: () => !!url && allowed(),
    async health(signal) {
      if (!url) return { ok: false, detail: "No FEMORA backend is configured for this site." };
      const r = await fetcher(`${url}/v1/health`, { signal, credentials: "include" });
      return { ok: r.ok, detail: r.ok ? "Backend reachable." : `Backend answered ${r.status}.` };
    },
    async generate(req: ProviderRequest, signal?: AbortSignal) {
      if (!url) throw new Error("not-configured");
      const w = withTimeout(signal);
      try {
        const r = await fetcher(`${url}/v1/muse/respond`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(req), signal: w.signal });
        if (!r.ok) throw new Error(`backend-${r.status}`);
        const j = (await r.json()) as { text?: string };
        if (!j.text?.trim()) throw new Error("empty");
        return j.text.trim();
      } finally { w.done(); }
    },
  };
}
