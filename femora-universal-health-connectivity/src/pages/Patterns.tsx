import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, CheckCircle2, Link2, Unlink } from "lucide-react";
import { Bullets, Card, DemoBadge, KV, Notice, PageHeader } from "../components/shared/ui";
import { baseline, forecastNextPeriod, METRIC, scenarios } from "../services/intelligenceService";
import { WEARABLE } from "../data/syntheticPatient";
import { fmtDate } from "../utils/formatters";

const AX = { stroke: "#8b90a8", fontSize: 11 };
const CONF = { higher: "!text-good", moderate: "!text-warn", low: "!text-off" } as const;

export default function Patterns() {
  const list = useMemo(() => scenarios(), []);
  const [id, setId] = useState(list[0].id);
  const sc = list.find((s) => s.id === id)!;
  const fc = forecastNextPeriod();
  const b = sc.metric ? baseline(sc.metric) : null;
  const data = sc.metric ? WEARABLE.slice(-45).map((d) => ({ date: d.date, v: d[sc.metric!] })) : [];

  return (
    <div>
      <PageHeader eyebrow="Patterns & forecasting" title="Associations, never causes"
        lead="Five scenarios show how the pattern engine reports what it sees: the observation, the evidence behind it, what it does and doesn't mean, how confident it is, and a sensible next step.">
        <DemoBadge />
      </PageHeader>

      <div className="flex flex-wrap gap-2 mb-5" role="tablist" aria-label="Scenarios">
        {list.map((s) => <button key={s.id} role="tab" aria-selected={s.id === id} onClick={() => setId(s.id)} className={`btn ${s.id === id ? "btn-primary" : ""}`}>{s.title}</button>)}
      </div>

      <div className="grid xl:grid-cols-[1.3fr_1fr] gap-5">
        <div className="space-y-5">
          <Card title={`"${sc.question}"`} right={<span className={`chip ${CONF[sc.confidence]}`}>Confidence: {sc.confidence}</span>}>
            <p className="text-[#e4e7f5] leading-relaxed">{sc.observation}</p>
            {b && sc.metric && (
              <div className="h-48 mt-4" role="img" aria-label={`${METRIC[sc.metric].label} with her baseline band`}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data} margin={{ left: -10, right: 8, top: 6 }}>
                    <CartesianGrid stroke="rgba(255,255,255,.05)" /><XAxis dataKey="date" tickFormatter={fmtDate} {...AX} minTickGap={30} /><YAxis {...AX} domain={["auto", "auto"]} />
                    <ReferenceArea y1={b.low} y2={b.high} fill="#7fd1b0" fillOpacity={0.08} />
                    <Tooltip contentStyle={{ background: "#111833", border: "1px solid rgba(201,184,245,.3)", borderRadius: 12, fontSize: 12 }} labelFormatter={(l) => fmtDate(String(l))} />
                    <Line dataKey="v" stroke="#e3b7bd" dot={false} strokeWidth={2} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>)}
          </Card>
          <div className="grid md:grid-cols-2 gap-5">
            <Card title="Association" icon={<Link2 size={16} className="text-good" />}><p className="text-sm text-[#d7dbee]">{sc.association}</p></Card>
            <Card title="Not causation" icon={<Unlink size={16} className="text-rose" />}><p className="text-sm text-[#d7dbee]">{sc.notCausation}</p></Card>
          </div>
        </div>
        <div className="space-y-5">
          <Card title="Evidence used" icon={<CheckCircle2 size={16} className="text-lav" />}><Bullets items={sc.evidence} /></Card>
          <Card title="Limitations" icon={<AlertTriangle size={16} className="text-warn" />}><Bullets items={sc.limitations} /></Card>
          <Card title="Suggested next steps"><Bullets items={sc.next} /></Card>
        </div>
      </div>

      <h2 className="font-display text-2xl text-white mt-10 mb-4">Forecasting engine</h2>
      <div className="grid lg:grid-cols-3 gap-5">
        <Card title="Next period window" right={<span className={`chip ${CONF[fc.confidence]}`}>{fc.declined ? "Declined" : `Confidence: ${fc.confidence}`}</span>}>
          {fc.declined ? <p className="text-sm text-mist">{fc.reason}</p> : <><div className="font-display text-3xl text-white">{fmtDate(fc.earliest)} – {fmtDate(fc.latest)}</div><p className="text-sm text-mist mt-1">Most likely around {fmtDate(fc.start)}</p></>}
          <p className="text-[11px] text-off mt-3">{fc.method}. Backtest mean absolute error: {fc.backtestMae} days.</p>
        </Card>
        <Card title="What it will forecast">
          <Bullets items={["Next-period window, with the interval widening as cycles become irregular", "Symptom likelihood by cycle phase, from her own logs", "When a personal baseline will be ready"]} />
        </Card>
        <Card title="What it won't forecast">
          <Bullets items={["Ovulation or fertile days as fact (wearables can't confirm ovulation)", "Pregnancy", "Menopause onset date", "Any diagnosis"]} />
        </Card>
      </div>

      <h2 className="font-display text-2xl text-white mt-10 mb-4">Model evaluation and monitoring (production plan)</h2>
      <div className="grid lg:grid-cols-2 gap-5">
        <Card title="Evaluation">
          <KV k="Backtesting">Rolling-origin backtests per user; publish mean absolute error and interval coverage.</KV>
          <KV k="Subgroups">Report error separately for regular, irregular and perimenopausal cycle patterns.</KV>
          <KV k="Calibration">Check that "higher confidence" windows contain the actual start more often than "low" ones.</KV>
        </Card>
        <Card title="Monitoring">
          <KV k="Drift">Watch for device or firmware changes that shift a metric (e.g. a new watch model).</KV>
          <KV k="Abstention rate">Track how often the engine declines to forecast; a rising rate is surfaced, not hidden.</KV>
          <KV k="Human review">Pattern and copy changes reviewed by a clinician before release.</KV>
        </Card>
      </div>
      <div className="mt-5"><Notice>No accuracy figures are claimed for real users: this demonstration has not been clinically validated. Numbers shown are computed live from synthetic data.</Notice></div>
    </div>
  );
}
