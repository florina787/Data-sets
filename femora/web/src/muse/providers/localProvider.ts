// Default provider on GitHub Pages: returns the local engine's grounded answer. No network, no model.
import type { MuseProvider } from "./types";

export const localProvider: MuseProvider = {
  meta: { id: "muse-local", kind: "local", label: "Muse local knowledge engine (no AI model)" },
  available: () => true,
  health: async () => ({ ok: true, detail: "Runs in your browser. Answers come from FEMORA's reviewed knowledge library." }),
  generate: async (req) => req.draft,
  async *stream(req, signal) {
    for (const chunk of req.draft.match(/\S+\s*/g) ?? []) { if (signal?.aborted) return; yield chunk; }
  },
};
