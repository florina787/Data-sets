import { useMemo, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, DemoBadge, KV, Notice, PageHeader, Tabs } from "../components/shared/ui";
import { CYCLES, HORMONE_NOTE, LABS, SYMPTOMS, TODAY, WEARABLE } from "../data/syntheticPatient";
import { baseline, cycleStats, METRIC, symptomsByPhase, type MetricKey } from "../services/intelligenceService";
import { fmtDate } from "../utils/formatters";
import type { LabResult } from "../types/clinical";

type Tab = "baselines" | "cycle" | "hormonal" | "menopause" | "metabolic" | "thyroid" | "recovery";
const TABS: { id: Tab; label: string }[] = [
  { id: "baselines", label: "Personal baselines" }, { id: "cycle", label: "Cycle" }, { id: "hormonal", label: "Hormonal" }, { id: "menopause", label: "Menopause" },
  { id: "metabolic", label: "Metabolic" }, { id: "thyroid", label: "Thyroid" }, { id: "recovery", label: "Recovery" },
];
const AX = { stroke: "#8b90a8", fontSize: 11 };
const TT = { contentStyle: { background: "#111833", border: "1px solid rgba(201,184,245,.3)", borderRadius: 12, color: "#fff", fontSize: 12 } };

function BaselineChart({ metric }: { metric: MetricKey }) {
  const b = baseline(metric);
  const data = WEARABLE.slice(-60).map((d) => ({ date: d.date, v: d[metric] }));
  const meta = METRIC[metric];
  return (
    <Card title={meta.label} right={<span className={`chip ${b.deviation === "within" ? "!text-good" : "!text-warn"}`}>{b.deviation === "within" ? "Within her usual range" : `${b.deviation === "above" ? "Above" : "Below"} her usual range`}</span>}>
      <div className="h-48" role="img" aria-label={`${meta.label}: last 60 days with her personal baseline band`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ left: -10, right: 8, top: 6 }}>
            <CartesianGrid stroke="rgba(255,255,255,.05)" />
            <XAxis dataKey="date" tickFormatter={fmtDate} {...AX} minTickGap={30} />
            <YAxis {...AX} domain={["auto", "auto"]} />
            <ReferenceArea y1={b.low} y2={b.high} fill="#7fd1b0" fillOpacity={0.08} />
            <ReferenceLine y={b.median} stroke="#7fd1b0" strokeDasharray="4 4" />
            <Tooltip {...TT} labelFormatter={(l) => fmtDate(String(l))} formatter={(v) => [`${Number(v).toFixed(metric === "tempDev" ? 2 : 1)} ${meta.unit}`, meta.label]} />
            <Line dataKey="v" stroke="#c9b8f5" dot={false} strokeWidth={2} connectNulls={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="grid grid-cols-3 gap-2 mt-3 text-center text-xs">
        <div className="glass p-2"><div className="text-off">Baseline (median)</div><div className="text-white font-semibold">{b.median.toFixed(1)} {meta.unit}</div></div>
        <div className="glass p-2"><div className="text-off">Last 7 days</div><div className="text-white font-semibold">{b.recent.toFixed(1)} {meta.unit}</div></div>
        <div className="glass p-2"><div className="text-off">Baseline days</div><div className="text-white font-semibold">{b.days}{b.ready ? "" : " (not ready)"}</div></div>
      </div>
    </Card>
  );
}

function LabTable({ rows }: { rows: LabResult[] }) {
  return (
    <div className="overflow-x-auto scroll-thin"><table className="table">
      <thead><tr><th>Test</th><th>Date</th><th>Result</th><th>Reporting lab's range (that date, that unit)</th><th>LOINC</th></tr></thead>
      <tbody>{rows.map((r) => {
        const out = r.range && ((r.range.low !== undefined && r.value < r.range.low) || (r.range.high !== undefined && r.value > r.range.high));
        return <tr key={r.id}><td className="text-white">{r.analyte}</td><td>{r.date}</td><td className={out ? "text-warn font-semibold" : "text-white"}>{r.value} {r.unit}{out ? " · outside lab range" : ""}</td>
          <td>{r.range ? <>{r.range.text}<div className="text-[10px] text-off">{r.range.lab}</div></> : <span className="text-off">No range shown: interpretation depends on cycle day and context</span>}</td><td className="font-mono text-xs">{r.loinc ?? "unmapped"}</td></tr>;
      })}</tbody></table></div>
  );
}

function LabTrend({ analyte, color = "#c9b8f5" }: { analyte: string; color?: string }) {
  const rows = LABS.filter((l) => l.analyte === analyte).sort((a, b) => a.date.localeCompare(b.date));
  const r = rows[0]?.range;
  return (
    <Card title={`${analyte} trend`} right={<span className="chip">{rows[0]?.unit}</span>}>
      {rows.length < 2 ? <p className="text-sm text-mist">Only one result: a trend needs at least two. <span className="text-off">(Missing data is shown, not filled in.)</span></p> : (
        <div className="h-40" role="img" aria-label={`${analyte} results over time`}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows.map((x) => ({ date: x.date, v: x.value }))} margin={{ left: -10, right: 8, top: 6 }}>
              <CartesianGrid stroke="rgba(255,255,255,.05)" />
              <XAxis dataKey="date" {...AX} /><YAxis {...AX} domain={["auto", "auto"]} />
              {r && <ReferenceArea y1={r.low ?? 0} y2={r.high ?? (rows[0].value * 2)} fill="#7fd1b0" fillOpacity={0.07} />}
              <Tooltip {...TT} />
              <Line dataKey="v" stroke={color} strokeWidth={2} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>)}
      {r && <p className="text-[11px] text-off mt-2">Shaded band: {r.text}, as printed by {r.lab}.</p>}
    </Card>
  );
}

export default function ClinicalIntelligence() {
  const [tab, setTab] = useState<Tab>("baselines");
  const cs = cycleStats();
  const sweats = useMemo(() => symptomsByPhase("Night sweats"), []);
  const missing = WEARABLE.filter((d) => d.tempDev === null).length;
  const symptomMonths = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of SYMPTOMS) { const mo = s.date.slice(0, 7); m.set(mo, (m.get(mo) ?? 0) + 1); }
    return [...m.entries()].sort().map(([month, n]) => ({ month, n }));
  }, []);
  const vasomotor = ["Hot flushes", "Night sweats"].map((s) => ({ s, n: SYMPTOMS.filter((x) => x.symptom === s).length }));
  const recovery = WEARABLE.slice(-45).map((d) => ({ date: d.date, sleep: d.sleepHours, eff: d.sleepEfficiency, steps: d.steps }));

  return (
    <div>
      <PageHeader eyebrow="Women's health intelligence" title="Her data, compared with her own baseline"
        lead="Every chart compares Sarah with herself, not with a population. Lab results are shown with the range printed by the reporting lab on that date. Hormone results are never labelled normal or abnormal.">
        <DemoBadge /><span className="chip">Data up to {TODAY}</span>
      </PageHeader>
      <div className="mb-5"><Tabs value={tab} onChange={setTab} items={TABS} label="Intelligence views" /></div>

      {tab === "baselines" && (<div className="space-y-5">
        <div className="grid lg:grid-cols-2 gap-5">{(["rhr", "hrv", "sleepHours", "tempDev"] as MetricKey[]).map((m) => <BaselineChart key={m} metric={m} />)}</div>
        <Notice>Baseline = median of the 30 days before the most recent 7, with a band of ±1 standard deviation. A baseline is marked "not ready" with fewer than 14 days. {missing} days have no temperature reading; gaps are drawn as gaps, never as zero.</Notice>
      </div>)}

      {tab === "cycle" && (<div className="grid lg:grid-cols-[1fr_320px] gap-5">
        <Card title="Cycle lengths (patient-reported)">
          <div className="h-60" role="img" aria-label="Bar chart of cycle lengths">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={CYCLES.filter((c) => c.length !== null).map((c) => ({ start: c.start, len: c.length }))} margin={{ left: -10, right: 8, top: 6 }}>
                <CartesianGrid stroke="rgba(255,255,255,.05)" /><XAxis dataKey="start" tickFormatter={fmtDate} {...AX} /><YAxis {...AX} domain={[0, 45]} />
                <ReferenceLine y={cs.mean} stroke="#e8d5b0" strokeDasharray="4 4" /><Tooltip {...TT} formatter={(v) => [`${v} days`, "Cycle length"]} />
                <Bar dataKey="len" fill="#e3b7bd" radius={[6, 6, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Summary">
          <KV k="Average length">{cs.mean.toFixed(1)} days (range {cs.min}–{cs.max})</KV>
          <KV k="Recent variability">{cs.variability} (SD {cs.recentSd.toFixed(1)} days over the last 6)</KV>
          <KV k="Night sweats by phase">{sweats.map((p) => `${p.name}: ${p.rate}/100 days`).join(" · ")}</KV>
          <p className="text-xs text-off mt-3">Wearable signals can't confirm ovulation or pregnancy. Temperature shifts are device estimates.</p>
        </Card>
      </div>)}

      {tab === "hormonal" && (<div className="space-y-5">
        <Notice tone="warn">{HORMONE_NOTE}</Notice>
        <Card title="Reproductive hormones (FSH, LH, estradiol, progesterone)"><LabTable rows={LABS.filter((l) => ["FSH", "LH", "Estradiol", "Progesterone"].includes(l.analyte))} /></Card>
        <div className="grid lg:grid-cols-2 gap-5"><LabTrend analyte="FSH" color="#e3b7bd" /><LabTrend analyte="Estradiol" /></div>
      </div>)}

      {tab === "menopause" && (<div className="grid lg:grid-cols-2 gap-5">
        <Card title="Logged symptoms per month">
          <div className="h-56" role="img" aria-label="Symptom logs per month">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={symptomMonths} margin={{ left: -10, right: 8, top: 6 }}>
                <CartesianGrid stroke="rgba(255,255,255,.05)" /><XAxis dataKey="month" {...AX} /><YAxis {...AX} /><Tooltip {...TT} />
                <Area dataKey="n" stroke="#c9b8f5" fill="#c9b8f5" fillOpacity={0.2} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Transition indicators (context, not diagnosis)">
          <KV k="Cycle variability">{cs.variability} recently (lengths {cs.min}–{cs.max} days)</KV>
          <KV k="Vasomotor logs">{vasomotor.map((v) => `${v.s}: ${v.n}`).join(" · ")}</KV>
          <KV k="FSH">Two results, drawn on different cycle days; see Hormonal tab.</KV>
          <p className="text-xs text-off mt-3">Perimenopause is a clinical assessment based mainly on age, symptoms and cycle changes. FEMORA describes the pattern and suggests questions for a clinician; it doesn't assign a stage.</p>
        </Card>
      </div>)}

      {tab === "metabolic" && (<div className="space-y-5">
        <Card title="Metabolic results"><LabTable rows={LABS.filter((l) => ["HbA1c", "Fasting glucose", "Total cholesterol", "LDL cholesterol (calculated)", "HDL cholesterol", "Triglycerides", "Vitamin D (25-OH, total)"].includes(l.analyte))} /></Card>
        <div className="grid lg:grid-cols-2 gap-5"><LabTrend analyte="Total cholesterol" color="#e8d5b0" /><LabTrend analyte="HbA1c" /></div>
      </div>)}

      {tab === "thyroid" && (<div className="space-y-5">
        <Card title="Thyroid results"><LabTable rows={LABS.filter((l) => ["TSH", "Free T4", "Free T3"].includes(l.analyte))} /></Card>
        <div className="grid lg:grid-cols-2 gap-5"><LabTrend analyte="TSH" /><LabTrend analyte="Free T4" color="#7fd1b0" /></div>
        <Notice>All results sit within the reporting lab's ranges. The gentle upward TSH trend is something to mention at the next visit, not an alert.</Notice>
      </div>)}

      {tab === "recovery" && (<div className="grid lg:grid-cols-2 gap-5">
        <Card title="Sleep duration and efficiency (device estimates)">
          <div className="h-56" role="img" aria-label="Sleep duration over 45 days">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={recovery} margin={{ left: -10, right: 8, top: 6 }}>
                <CartesianGrid stroke="rgba(255,255,255,.05)" /><XAxis dataKey="date" tickFormatter={fmtDate} {...AX} minTickGap={30} /><YAxis {...AX} domain={[4, 9]} />
                <Tooltip {...TT} labelFormatter={(l) => fmtDate(String(l))} />
                <Area dataKey="sleep" name="Sleep (h)" stroke="#c9b8f5" fill="#c9b8f5" fillOpacity={0.18} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Activity (steps)">
          <div className="h-56" role="img" aria-label="Daily steps over 45 days">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={recovery} margin={{ left: -10, right: 8, top: 6 }}>
                <CartesianGrid stroke="rgba(255,255,255,.05)" /><XAxis dataKey="date" tickFormatter={fmtDate} {...AX} minTickGap={30} /><YAxis {...AX} />
                <Tooltip {...TT} labelFormatter={(l) => fmtDate(String(l))} />
                <Bar dataKey="steps" fill="#e8d5b0" isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <div className="lg:col-span-2"><Notice>"Recovery" here means sleep, resting HR, HRV and activity relative to her own baseline. FEMORA doesn't compute a proprietary readiness score, because it couldn't be validated in this demonstration.</Notice></div>
      </div>)}
    </div>
  );
}
