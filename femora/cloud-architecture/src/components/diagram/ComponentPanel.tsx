import { COST_LABEL, LAYER_LABEL, STAGES, type Component, type Platform } from "../../data/components";
import { KV, SidePanel } from "../shared/ui";

const COST_TONE = { free: "!text-good", "free-tier": "!text-cyan", paid: "!text-warn", local: "!text-lav" } as const;

export function ComponentPanel({ c, platform, onClose }: { c: Component | null; platform: Platform; onClose: () => void }) {
  return (
    <SidePanel open={!!c} onClose={onClose} title={c?.label ?? ""}>
      {c && <div>
        <div className="flex flex-wrap gap-2 mb-4"><span className="chip">{LAYER_LABEL[c.layer]}</span><span className={`chip ${COST_TONE[c.cost[platform]]}`}>{COST_LABEL[c.cost[platform]]}</span><span className="chip">From: {STAGES.find((s) => s.id === c.from)?.name}</span></div>
        <KV k={`Implementation (${platform.toUpperCase()})`}>{c.impl[platform]}</KV>
        <div className="grid grid-cols-3 gap-2 my-2 text-[11px]">{(["local", "gcp", "aws"] as Platform[]).map((p) => <div key={p} className="glass p-2"><div className="text-off uppercase">{p}</div><div className="text-white">{c.impl[p]}</div></div>)}</div>
        <KV k="What it does">{c.what}</KV>
        <KV k="Why it exists">{c.why}</KV>
        <KV k="What it stores">{c.stores}</KV>
        <KV k="Is it free?">{COST_LABEL[c.cost[platform]]}. Free tiers change: check the provider's page before relying on them.</KV>
        <KV k="Scaling limitation">{c.limit}</KV>
        <KV k="When to replace or upgrade">{c.replaceWhen}</KV>
        <KV k="Introduce it when">{c.trigger}</KV>
        <KV k="Alternatives">{c.alternatives.length ? c.alternatives.join(" · ") : "—"}</KV>
      </div>}
    </SidePanel>
  );
}
