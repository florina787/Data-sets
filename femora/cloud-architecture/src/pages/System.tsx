import { useMemo, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Card, PageHeader, Tabs } from "../components/shared/ui";
import { ArchitectureDiagram, LAYER_COLOR } from "../components/diagram/ArchitectureDiagram";
import { ComponentPanel } from "../components/diagram/ComponentPanel";
import { activeAt, LAYER_LABEL, STAGES, type Component, type Layer, type Platform, type StageId } from "../data/components";
import { CLASS_COLOR, CLASS_LABEL, type DataClass } from "../data/content";

export const PLATFORMS: { id: Platform; label: string }[] = [{ id: "local", label: "Local prototype" }, { id: "gcp", label: "GCP" }, { id: "aws", label: "AWS" }, { id: "hybrid", label: "Hybrid" }];

export default function System() {
  const [platform, setPlatform] = useState<Platform>("gcp");
  const [stage, setStage] = useState<StageId>("growth");
  const [flow, setFlow] = useState(true);
  const [pick, setPick] = useState<Component | null>(null);
  const ids = useMemo(() => activeAt(stage).filter((c) => platform !== "local" || c.impl.local !== "—").map((c) => c.id), [stage, platform]);
  return (
    <div>
      <PageHeader eyebrow="FEMORA system architecture" title="Device → cloud → AI, one component at a time" lead="Select any component to see what it does, why it exists, what it stores, whether it's free, its scaling limit, when to replace it and the alternatives." />
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <Tabs value={platform} onChange={setPlatform} items={PLATFORMS} label="Platform" />
        <label className="text-xs text-mist flex items-center gap-2">Stage<select className="field" value={stage} onChange={(e) => setStage(e.target.value as StageId)}>{STAGES.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.users})</option>)}</select></label>
        <button className="btn" aria-pressed={flow} onClick={() => setFlow(!flow)}>{flow ? <EyeOff size={14} /> : <Eye size={14} />}{flow ? "Hide data flow" : "Show data flow"}</button>
      </div>
      <Card><ArchitectureDiagram ids={ids} platform={platform} selected={pick?.id} onPick={setPick} showFlow={flow} label={`FEMORA architecture at the ${stage} stage on ${platform}`} />
        <div className="flex flex-wrap gap-3 mt-3 text-[11px] text-mist">{(Object.keys(LAYER_LABEL) as Layer[]).map((l) => <span key={l} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: LAYER_COLOR[l] }} />{LAYER_LABEL[l]}</span>)}</div>
      </Card>
      <div className="grid md:grid-cols-5 gap-3 mt-5">{(Object.keys(CLASS_LABEL) as DataClass[]).map((c) => <div key={c} className="glass p-3"><div className="h-1.5 rounded-full mb-2" style={{ background: CLASS_COLOR[c] }} /><div className="text-sm text-white font-semibold">{CLASS_LABEL[c]}</div><div className="text-[11px] text-mist mt-1">{{ population: "Licensed research, aggregate only", individual: "Her consented records", evidence: "Curated, dated, attributable", device: "Wearable samples with provenance", ai: "Labelled as generated" }[c]}</div></div>)}</div>
      <p className="text-xs text-off mt-3">These five data classes travel on separate paths and are tagged on every record. They are never merged into one undifferentiated dataset.</p>
      <ComponentPanel c={pick} platform={platform} onClose={() => setPick(null)} />
    </div>
  );
}
