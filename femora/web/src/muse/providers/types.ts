// MuseProvider: the one interface any response generator implements. The UI never imports a concrete provider.
export type ProviderKind = "local" | "hosted" | "user-server";
export interface ProviderRequest {
  system: string;                       // persona and rules
  summary: string;                      // rolling summary of older turns
  recent: { role: "user" | "assistant"; text: string }[];
  grounding: { title: string; text: string; sources: string[] }[];
  draft: string;                        // the local engine's grounded answer
  followUp?: string;                    // the single question to ask, if any (decided by the engine, not the model)
}
export interface ProviderMeta { id: string; kind: ProviderKind; label: string; model?: string }
export interface MuseProvider {
  meta: ProviderMeta;
  available(): boolean;
  health(signal?: AbortSignal): Promise<{ ok: boolean; detail: string }>;
  generate(req: ProviderRequest, signal?: AbortSignal): Promise<string>;
  stream?(req: ProviderRequest, signal?: AbortSignal): AsyncIterable<string>;
}
