import { useMemo, useState } from "react";
import { Bell, Calendar, FileText, Moon, HeartPulse, Activity, Printer, Watch } from "lucide-react";
import { Bullets, Card, DemoBadge, KV, Notice, PageHeader, Tabs } from "../components/shared/ui";
import { CYCLES, PATIENT, SYMPTOMS, TODAY, WEARABLE } from "../data/syntheticPatient";
import { baseline, forecastNextPeriod, scenarios } from "../services/intelligenceService";
import { fmtDate } from "../utils/formatters";

type T = "dashboard" | "calendar" | "notifications" | "insights" | "report" | "connect";
const TABS: { id: T; label: string }[] = [{ id: "dashboard", label: "Dashboard" }, { id: "calendar", label: "Cycle calendar" }, { id: "notifications", label: "Notifications" }, { id: "insights", label: "Insights" }, { id: "report", label: "Monthly report" }, { id: "connect", label: "Connect Apple Watch" }];

type Freq = "off" | "weekly" | "important";
const NOTIF = [
  { id: "period", label: "Period window approaching", example: "Your next period is likely in the next 3–6 days." },
  { id: "baseline", label: "Change from baseline", example: "Your sleep has been below your usual range for 5 nights." },
  { id: "log", label: "Logging reminder", example: "Want to log how you slept?" },
  { id: "report", label: "Monthly report ready", example: "Your November summary is ready to share with your clinician." },
];

function Calendar30() {
  const last = CYCLES[CYCLES.length - 1]; const fc = forecastNextPeriod();
  const start = Date.parse(TODAY + "T00:00:00Z") - 27 * 86400000;
  const days = Array.from({ length: 42 }, (_, k) => new Date(start + k * 86400000).toISOString().slice(0, 10));
  const inPeriod = (d: string) => CYCLES.some((c) => { const s = Date.parse(c.start + "T00:00:00Z"); const t = Date.parse(d + "T00:00:00Z"); return t >= s && t < s + c.periodDays * 86400000; });
  const predicted = (d: string) => !fc.declined && d >= fc.earliest && d <= fc.latest;
  const logged = new Set(SYMPTOMS.map((s) => s.date));
  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5" role="grid" aria-label="Six-week cycle calendar">
        {days.map((d) => (
          <div key={d} role="gridcell" aria-label={`${d}${inPeriod(d) ? ", period" : ""}${predicted(d) ? ", predicted window" : ""}${d === TODAY ? ", today" : ""}`}
            className={`aspect-square rounded-lg text-[11px] grid place-items-center relative border ${d === TODAY ? "border-champ" : "border-transparent"} ${inPeriod(d) ? "bg-rose/40 text-white" : predicted(d) ? "bg-rose/10 text-rose border-dashed !border-rose/50" : d > TODAY ? "bg-white/[0.02] text-off" : "bg-white/5 text-mist"}`}>
            {Number(d.slice(8))}{logged.has(d) && d <= TODAY && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-lav" />}
          </div>))}
      </div>
      <div className="flex flex-wrap gap-3 text-[11px] text-mist mt-3"><span><span className="inline-block h-2 w-2 rounded bg-rose/60 mr-1" />Logged period</span><span><span className="inline-block h-2 w-2 rounded border border-dashed border-rose mr-1" />Predicted window</span><span><span className="inline-block h-1.5 w-1.5 rounded-full bg-lav mr-1" />Symptom logged</span></div>
      <p className="text-xs text-off mt-2">Current cycle started {fmtDate(last.start)}.</p>
    </div>
  );
}

export default function Experience() {
  const [tab, setTab] = useState<T>("dashboard");
  const [freq, setFreq] = useState<Record<string, Freq>>({ period: "important", baseline: "weekly", log: "off", report: "important" });
  const [quiet, setQuiet] = useState(true);
  const [connectStep, setConnectStep] = useState(0);
  const sl = baseline("sleepHours"), rhr = baseline("rhr"), hrv = baseline("hrv");
  const fc = forecastNextPeriod();
  const sc = useMemo(scenarios, []);
  const last7 = WEARABLE.slice(-7);
  const monthSymptoms = SYMPTOMS.filter((s) => s.date.startsWith("2026-11"));
  const counts = monthSymptoms.reduce<Record<string, number>>((a, s) => ({ ...a, [s.symptom]: (a[s.symptom] ?? 0) + 1 }), {});
  const CONNECT = ["Open FEMORA on iPhone and tap Connect Apple Health", "Read what FEMORA will read and why (sleep, heart rate, HRV, cycle tracking, steps)", "Apple's Health permission sheet: choose each data type", "FEMORA reads the last 90 days in the background", "Records are validated, normalized and de-duplicated", "Baselines start; they're ready after 14 days of data", "Revoke at any time in the Health app or in FEMORA settings"];

  return (
    <div>
      <PageHeader eyebrow="Product experience" title={`What ${PATIENT.name.split(" ")[0]} sees`} lead="The consumer layer: a calm dashboard, a cycle calendar, notifications she controls, plain-language insights and a monthly report she can bring to an appointment.">
        <DemoBadge />
      </PageHeader>
      <div className="mb-5"><Tabs value={tab} onChange={setTab} items={TABS} label="Experience views" /></div>

      {tab === "dashboard" && (<div className="grid md:grid-cols-2 xl:grid-cols-4 gap-5">
        {[{ i: Moon, k: "Sleep (7-day avg)", b: sl, u: "h" }, { i: HeartPulse, k: "Resting HR", b: rhr, u: "bpm" }, { i: Activity, k: "HRV (SDNN)", b: hrv, u: "ms" }].map(({ i: I, k, b, u }) => (
          <Card key={k} title={k} icon={<I size={16} className="text-lav" />}><div className="font-display text-4xl text-white">{b.recent.toFixed(1)}<span className="text-base text-mist ml-1">{u}</span></div>
            <p className={`text-xs mt-1 ${b.deviation === "within" ? "text-good" : "text-warn"}`}>{b.deviation === "within" ? "Within your usual range" : `${b.deviation === "above" ? "Above" : "Below"} your usual ${b.median.toFixed(1)} ${u}`}</p></Card>))}
        <Card title="Next period" icon={<Calendar size={16} className="text-rose" />}><div className="font-display text-2xl text-white">{fc.declined ? "Not forecast" : `${fmtDate(fc.earliest)} – ${fmtDate(fc.latest)}`}</div><p className="text-xs text-mist mt-1">Confidence: {fc.confidence}</p></Card>
        <Card title="Last 7 days" className="md:col-span-2 xl:col-span-4"><div className="grid grid-cols-7 gap-2 text-center text-xs">{last7.map((d) => <div key={d.date} className="glass p-2"><div className="text-off">{fmtDate(d.date)}</div><div className="text-white font-semibold mt-1">{d.sleepHours.toFixed(1)} h</div><div className="text-mist">{d.rhr} bpm</div></div>)}</div></Card>
      </div>)}

      {tab === "calendar" && <Card title="Cycle calendar"><Calendar30 /></Card>}

      {tab === "notifications" && (<div className="grid lg:grid-cols-[1.3fr_1fr] gap-5">
        <Card title="Notification settings" icon={<Bell size={16} className="text-lav" />}>
          <div className="space-y-3">{NOTIF.map((n) => (
            <fieldset key={n.id} className="glass p-3"><legend className="sr-only">{n.label}</legend>
              <div className="flex flex-wrap items-center justify-between gap-2"><div><div className="text-sm text-white font-semibold">{n.label}</div><div className="text-xs text-off">"{n.example}"</div></div>
                <div className="flex gap-1">{(["off", "weekly", "important"] as Freq[]).map((f) => <button key={f} aria-pressed={freq[n.id] === f} onClick={() => setFreq({ ...freq, [n.id]: f })} className={`chip cursor-pointer ${freq[n.id] === f ? "!bg-lav/20 !text-white !border-lav/50" : ""}`}>{f === "important" ? "Only important" : f === "weekly" ? "Weekly digest" : "Off"}</button>)}</div></div>
            </fieldset>))}
            <label className="flex items-center gap-3 text-sm text-mist"><input type="checkbox" checked={quiet} onChange={(e) => setQuiet(e.target.checked)} className="accent-[#c9b8f5] h-4 w-4" />Quiet hours 21:00–08:00</label>
          </div>
        </Card>
        <Card title="Preview">
          <p className="text-xs text-off mb-3">What she'd receive this week with these settings:</p>
          <Bullets items={NOTIF.filter((n) => freq[n.id] !== "off").map((n) => `${n.example} (${freq[n.id] === "weekly" ? "in Sunday's digest" : "when it happens"}${quiet ? ", outside quiet hours" : ""})`)} />
          {NOTIF.every((n) => freq[n.id] === "off") && <p className="text-sm text-mist">No notifications. FEMORA never sends health details on the lock screen.</p>}
        </Card>
      </div>)}

      {tab === "insights" && (<div className="grid lg:grid-cols-2 gap-5">{sc.map((s) => <Card key={s.id} title={s.title} right={<span className="chip">{s.confidence}</span>}><p className="text-sm text-[#d7dbee]">{s.observation}</p><p className="text-xs text-off mt-2">{s.notCausation}</p></Card>)}</div>)}

      {tab === "report" && (<Card title="November 2026 summary (synthetic)" icon={<FileText size={16} className="text-champ" />} right={<button className="btn no-print" onClick={() => window.print()}><Printer size={14} />Print</button>}>
        <div className="grid md:grid-cols-2 gap-x-8">
          <KV k="Cycle">Current cycle started {fmtDate(CYCLES[CYCLES.length - 1].start)}; recent lengths {CYCLES.slice(-4, -1).map((c) => c.length).join(", ")} days.</KV>
          <KV k="Symptoms logged">{Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(" · ") || "None"}</KV>
          <KV k="Sleep">Averaged {sl.recent.toFixed(1)} h in the last week vs usual {sl.median.toFixed(1)} h.</KV>
          <KV k="Heart">Resting HR {rhr.recent.toFixed(0)} bpm vs usual {rhr.median.toFixed(0)}; HRV {hrv.recent.toFixed(0)} ms vs usual {hrv.median.toFixed(0)}.</KV>
          <KV k="New lab results">TSH, free T4, ferritin, hemoglobin, FSH, LH, estradiol, progesterone (28 Nov); metabolic panel and vitamin D (30 Nov).</KV>
          <KV k="Questions to bring">Falling ferritin trend; more frequent night sweats; cycle variability.</KV>
        </div>
        <p className="text-[11px] text-off mt-4">Generated from synthetic data. Not a clinical document.</p>
      </Card>)}

      {tab === "connect" && (<div className="grid lg:grid-cols-[1fr_1fr] gap-5">
        <Card title="Simulated journey: connecting an Apple Watch" icon={<Watch size={16} className="text-lav" />}>
          <ol className="space-y-2">{CONNECT.map((c, k) => <li key={c} className={`rounded-xl border p-3 text-sm ${k === connectStep ? "border-champ bg-champ/5 text-white" : k < connectStep ? "border-good/30 text-[#cfeee0]" : "hairline text-mist"}`}><span className="font-display mr-2">{k + 1}.</span>{c}</li>)}</ol>
          <div className="flex gap-2 mt-4"><button className="btn" disabled={connectStep === 0} onClick={() => setConnectStep(connectStep - 1)}>Back</button><button className="btn btn-primary" disabled={connectStep === CONNECT.length - 1} onClick={() => setConnectStep(connectStep + 1)}>Next step</button><button className="btn" onClick={() => setConnectStep(0)}>Restart</button></div>
        </Card>
        <Card title="Where this happens">
          <KV k="Device layer">Apple Watch writes to HealthKit on her iPhone. There is no direct Apple cloud API for HealthKit, so a native iOS app is required.</KV>
          <KV k="Integration layer">FEMORA's iOS app reads with her permission and sends records to FEMORA's API over TLS.</KV>
          <KV k="Intelligence layer">Server validates, normalizes, de-duplicates and updates baselines; Muse answers from that record.</KV>
          <Notice>This walkthrough is a simulation. No HealthKit access occurs in a web browser.</Notice>
        </Card>
      </div>)}
    </div>
  );
}
