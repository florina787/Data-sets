import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, KV, Notice, PageHeader, Tabs } from "../components/shared/ui";
import { SCALING, AWS, GCP, v, type ProfileId } from "../data/config";
import { fmtBytes, profileInputs, storage, type StorageInputs } from "../logic/storage";
import { fmtNum } from "../utils/formatters";

const FIELDS: [keyof StorageInputs, string, number][] = [["users", "Users", 1], ["symptomRecordsPerMonth", "Symptom records / user / month", 1], ["cycleRecordsPerMonth", "Cycle records / user / month", 1], ["wearableEventsPerDay", "Wearable events / user / day", 1], ["wearableEventBytes", "Bytes per wearable event", 10], ["documentsPerUser", "Documents / user", 1], ["documentMb", "Average document size (MB)", 0.1], ["retentionMonths", "Retention (months)", 1], ["backupMultiplier", "Backup multiplier", 0.5]];

export default function Storage() {
  const [prof, setProf] = useState<ProfileId>("B");
  const [inp, setInp] = useState<StorageInputs>(profileInputs("B", 1000));
  const r = useMemo(() => storage(inp), [inp]);
  const series = useMemo(() => Array.from({ length: 25 }, (_, m) => { const s = storage({ ...inp, retentionMonths: Math.min(m, inp.retentionMonths) }); return { m, db: +(s.databaseGb + s.indexGb).toFixed(3), obj: +s.objectGb.toFixed(3), bak: +s.backupGb.toFixed(3) }; }), [inp]);
  const pick = (p: ProfileId) => { setProf(p); setInp(profileInputs(p, inp.users)); };
  const objCost = (P: typeof GCP) => r.objectGb * v(P.objectStorageGbMonth) + r.billableDbGb * v(P.dbStorageGbMonth) + r.backupGb * v(P.backupGbMonth);
  const rows: [string, number][] = [["Database (records)", r.databaseGb], ["Indexes", r.indexGb], ["Object storage", r.objectGb], ["Backups", r.backupGb], ["Model artefacts", r.modelGb], ["Research datasets", r.researchGb]];
  return (
    <div>
      <PageHeader eyebrow="Storage calculator" title="How much data will FEMORA hold?" lead="Pick a usage profile, then adjust any assumption. Logical data and billable storage are shown separately because managed databases bill provisioned capacity, not just bytes used." />
      <div className="mb-4"><Tabs value={prof} onChange={pick} items={(Object.keys(SCALING.profiles) as ProfileId[]).map((p) => ({ id: p, label: `Profile ${p}: ${SCALING.profiles[p].name}` }))} label="Usage profile" /></div>
      <div className="grid xl:grid-cols-[340px_1fr] gap-5">
        <Card title="Inputs"><div className="space-y-2">{FIELDS.map(([k, l, step]) => <label key={k} className="block text-xs text-mist">{l}<input type="number" min={0} step={step} value={inp[k] as number} onChange={(e) => setInp({ ...inp, [k]: Math.max(0, Number(e.target.value) || 0) })} className="input mt-1" /></label>)}
          <label className="flex gap-2 items-center text-xs text-mist"><input type="checkbox" checked={inp.rawWearableToObject} onChange={(e) => setInp({ ...inp, rawWearableToObject: e.target.checked })} />Raw wearable events to object storage (DB keeps summaries)</label></div></Card>
        <div className="space-y-5">
          <div className="grid sm:grid-cols-4 gap-3 text-center">{[["Logical total", fmtBytes(r.logicalGb)], ["Billable DB (provisioned)", fmtBytes(r.billableDbGb)], ["Monthly growth", fmtBytes(r.monthlyGrowthGb)], ["Per user / month", `${fmtNum(Math.round(r.perUserMonthBytes / 1000))} KB`]].map(([k, val]) => <div key={k} className="glass p-3"><div className="text-[10px] uppercase tracking-wider text-off">{k}</div><div className="text-white font-semibold text-lg mt-1" aria-live="polite">{val}</div></div>)}</div>
          <Card title="Breakdown">{rows.map(([k, gb]) => <KV key={k} k={k}>{fmtBytes(gb)} <span className="text-off text-[11px]">({fmtNum(Math.round(gb * 1000))} MB · {(gb / 1000).toFixed(4)} TB)</span></KV>)}</Card>
          <Card title="Growth over 24 months"><div className="h-56" role="img" aria-label="Stacked storage growth over 24 months"><ResponsiveContainer width="100%" height="100%"><AreaChart data={series}><CartesianGrid stroke="rgba(255,255,255,.06)" /><XAxis dataKey="m" stroke="#8b93b0" fontSize={10} unit="mo" /><YAxis stroke="#8b93b0" fontSize={10} unit=" GB" width={60} /><Tooltip contentStyle={{ background: "#0d1532", border: "1px solid rgba(196,181,253,.3)", borderRadius: 12, fontSize: 12 }} />
            <Area dataKey="db" name="Database + index" stackId="1" stroke="#c4b5fd" fill="#c4b5fd55" isAnimationActive={false} /><Area dataKey="obj" name="Objects" stackId="1" stroke="#67e8f9" fill="#67e8f955" isAnimationActive={false} /><Area dataKey="bak" name="Backups" stackId="1" stroke="#2dd4bf" fill="#2dd4bf55" isAnimationActive={false} /></AreaChart></ResponsiveContainer></div></Card>
          <Card title="Storage cost by provider (estimate, USD / month)"><KV k="Google Cloud">USD {objCost(GCP).toFixed(2)}</KV><KV k="AWS">USD {objCost(AWS).toFixed(2)}</KV><KV k="Local prototype">USD 0 (your own disk)</KV><p className="text-[11px] text-off mt-2">Storage only (objects + provisioned DB storage + backups), excluding database instance hours. Unit prices are estimates from config/cloud-pricing.json.</p></Card>
        </div>
      </div>
      <div className="mt-5"><Notice>Profiles are planning assumptions, not measurements. Replace them with measured per-user averages as soon as real (consented) usage exists.</Notice></div>
    </div>
  );
}
