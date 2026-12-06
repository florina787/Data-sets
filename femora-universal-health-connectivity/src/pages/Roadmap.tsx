import { useEffect, useState } from "react";
import { ChevronDown, Pencil, RotateCcw } from "lucide-react";
import { Card, KV, Notice, PageHeader, Tabs } from "../components/shared/ui";
import { PHASES, SIX_MONTHS, type Month } from "../data/plan";

const KEY = "femora-uhc:roadmap";
const load = (): Month[] => { try { const s = localStorage.getItem(KEY); return s ? (JSON.parse(s) as Month[]) : SIX_MONTHS; } catch { return SIX_MONTHS; } };
const FIELDS: [keyof Month, string][] = [["deliverables", "Deliverables"], ["roles", "Roles"], ["dependencies", "Dependencies"], ["risks", "Risks"], ["acceptance", "Acceptance criteria"]];

export default function Roadmap() {
  const [view, setView] = useState<"six" | "phases">("six");
  const [plan, setPlan] = useState<Month[]>(load);
  const [editing, setEditing] = useState<number | null>(null);
  const [open, setOpen] = useState<string | null>("p1");
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(plan)); } catch { /* storage unavailable */ } }, [plan]);
  const update = (k: number, f: keyof Month, v: string) => setPlan(plan.map((m, j) => (j === k ? { ...m, [f]: f === "title" || f === "budget" ? v : v.split("\n").filter(Boolean) } : m)));

  return (
    <div>
      <PageHeader eyebrow="Implementation roadmap" title="Six months to a closed beta" lead="An estimate, not a commitment. Edit the six-month plan directly; changes are kept in this browser only. The 14-week view shows the same work as five phases for a focused team.">
        <span className="chip !text-warn">Estimate</span>
      </PageHeader>
      <div className="flex flex-wrap gap-3 mb-5"><Tabs value={view} onChange={setView} items={[{ id: "six", label: "6-month plan (editable)" }, { id: "phases", label: "14-week phases" }]} label="Roadmap view" />
        {view === "six" && <button className="btn" onClick={() => { setPlan(SIX_MONTHS); setEditing(null); }}><RotateCcw size={14} />Restore original plan</button>}</div>

      {view === "six" && <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">{plan.map((m, k) => (
        <Card key={m.m} title={editing === k ? <input aria-label={`Month ${m.m} title`} className="field" value={m.title} onChange={(e) => update(k, "title", e.target.value)} /> : <>Month {m.m}: {m.title}</>}
          right={<button className="btn !p-2" aria-pressed={editing === k} aria-label={editing === k ? `Finish editing month ${m.m}` : `Edit month ${m.m}`} onClick={() => setEditing(editing === k ? null : k)}><Pencil size={14} /></button>}>
          {FIELDS.map(([f, label]) => <KV key={f} k={label}>{editing === k ? <textarea aria-label={`Month ${m.m} ${label}`} className="field w-full min-h-[60px]" value={(m[f] as string[]).join("\n")} onChange={(e) => update(k, f, e.target.value)} /> : <ul className="list-disc pl-4">{(m[f] as string[]).map((x) => <li key={x}>{x}</li>)}</ul>}</KV>)}
          <KV k="Budget">{editing === k ? <input aria-label={`Month ${m.m} budget`} className="field w-full" value={m.budget} onChange={(e) => update(k, "budget", e.target.value)} /> : m.budget}</KV>
        </Card>))}</div>}

      {view === "phases" && (<div className="space-y-5">
        <Card title="Timeline (weeks 1–14)">
          <div className="space-y-2" role="list">{PHASES.map((p) => (
            <div key={p.id} role="listitem" className="grid grid-cols-[180px_1fr] items-center gap-3 text-xs">
              <span className="text-mist truncate">{p.name}</span>
              <div className="relative h-6 rounded-full bg-white/5"><div className="absolute h-6 rounded-full bg-gradient-to-r from-lav to-rose text-[#191230] font-semibold grid place-items-center" style={{ left: `${((p.weeks[0] - 1) / 14) * 100}%`, width: `${((p.weeks[1] - p.weeks[0] + 1) / 14) * 100}%` }}>W{p.weeks[0]}–{p.weeks[1]}</div></div>
            </div>))}</div>
        </Card>
        {PHASES.map((p) => (
          <div key={p.id} className="glass">
            <button className="w-full flex items-center justify-between p-4 text-left" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>
              <span className="text-white font-semibold">{p.name} <span className="text-off text-xs ml-2">Weeks {p.weeks[0]}–{p.weeks[1]}</span></span><ChevronDown size={16} className={`transition-transform ${open === p.id ? "rotate-180" : ""}`} />
            </button>
            {open === p.id && <div className="px-4 pb-4 grid md:grid-cols-4 gap-4">{([["Deliverables", p.deliverables], ["Dependencies", p.dependencies], ["Risks", p.risks], ["Acceptance", p.acceptance]] as const).map(([k, v]) => <KV key={k} k={k}><ul className="list-disc pl-4">{v.map((x) => <li key={x}>{x}</li>)}</ul></KV>)}</div>}
          </div>))}
        <Notice>Durations assume a small dedicated team and vendor approvals arriving on time; approvals are outside FEMORA's control.</Notice>
      </div>)}
    </div>
  );
}
