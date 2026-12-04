// Chooses the provider for this session. Local by default; the person's own llama.cpp server if they enabled it
// in Settings; a FEMORA backend only if one is configured at build time and the user allowed hosted replies.
import { load } from "../../lib/storage";
import { DEFAULT_LLAMA, type LlamaConfig } from "../../modules/conversation/llamaProvider";
import { localProvider } from "./localProvider";
import { userServerProvider } from "./userServerProvider";
import { backendProvider, BACKEND_URL } from "./backendProvider";
import { loadPrivacy } from "../storage/privacy";
import type { MuseProvider } from "./types";

export function activeMuseProvider(): MuseProvider {
  const llama = load<LlamaConfig>("llama", DEFAULT_LLAMA);
  if (llama.enabled) return userServerProvider(llama);
  const backend = backendProvider(BACKEND_URL, () => loadPrivacy().hostedModel);
  return backend.available() ? backend : localProvider;
}
