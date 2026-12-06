import { useState } from "react";
import { motion } from "framer-motion";
import { Check, ChevronDown, Copy } from "lucide-react";
import { AvailabilityPill, Bullets, Card, Notice, PageHeader, Sources, Tabs } from "../components/shared/ui";
import { DEVICES } from "../data/devices";
import { integrationById } from "../data/integrations";
import { useReduced } from "../hooks/useReducedMotion";

function DeviceGlyph({ id, active }: { id: string; active: boolean }) {
  const c = active ? "#e8d5b0" : "#c9b8f5";
  if (id === "oura") return <svg viewBox="0 0 60 60" className="h-12 w-12"><ellipse cx="30" cy="30" rx="18" ry="18" fill="none" stroke={c} strokeWidth="7" /><ellipse cx="30" cy="30" rx="18" ry="18" fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="1" /></svg>;
  if (id === "other") return <svg viewBox="0 0 60 60" className="h-12 w-12"><rect x="10" y="10" width="40" height="40" rx="10" fill="none" stroke={c} strokeWidth="2.5" strokeDasharray="5 4" /><path d="M30 22v16M22 30h16" stroke={c} strokeWidth="2.5" /></svg>;
  const round = id === "samsung" || id === "garmin";
  return (
    <svg viewBox="0 0 60 60" className="h-12 w-12">
      <rect x="22" y="2" width="16" height="56" rx="5" fill="#2a2f4a" />
      {round ? <circle cx="30" cy="30" r="15" fill="#0b1020" stroke={c} strokeWidth="2.5" /> : <rect x="16" y="15" width="28" height="30" rx="8" fill="#0b1020" stroke={c} strokeWidth="2.5" />}
      <polyline points="20,31 25,31 27,25 30,36 33,28 35,31 40,31" fill="none" stroke={active ? "#e3b7bd" : c} strokeWidth="1.6" className="anim-wave" />
    </svg>
  );
}

function CodeBlock({ body, lang }: { body: string; lang: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="relative">
      <button className="btn !py-1 !px-2.5 !text-xs absolute right-3 top-3 z-10" onClick={() => { navigator.clipboard?.writeText(body).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => {}); }} aria-label="Copy code">
        {copied ? <Check size={12} /> : <Copy size={12} />}{copied ? "Copied" : "Copy"}</button>
      <pre className="code max-h-[460px] scroll-thin" aria-label={`${lang} code`}><code>{body}</code></pre>
    </div>
  );
}

export default function WearableIntegrations() {
  const reduce = useReduced();
  const [id, setId] = useState("apple");
  const [code, setCode] = useState(0);
  const [openStep, setOpenStep] = useState<number | null>(0);
  const d = DEVICES.find((x) => x.id === id)!;
  const integ = integrationById(d.integration);
  return (
    <div>
      <PageHeader eyebrow="Wearable integration studio" title="One adapter per ecosystem. One engine for all of them."
        lead="FEMORA works with devices women already own. Choose a manufacturer to see the integration chain, implementation steps, available data, honest limitations and reference code." />

      <div role="radiogroup" aria-label="Choose a device ecosystem" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {DEVICES.map((x) => {
          const on = x.id === id; const a = integrationById(x.integration)?.availability ?? "grey";
          return (
            <motion.button key={x.id} role="radio" aria-checked={on} onClick={() => { setId(x.id); setCode(0); setOpenStep(0); }} whileHover={reduce ? undefined : { y: -3 }}
              className={`glass p-4 text-left ${on ? "!border-champ/60 shadow-[0_0_30px_-12px_rgba(232,213,176,.7)]" : ""}`}>
              <div className={reduce ? "" : "anim-float"}><DeviceGlyph id={x.id} active={on} /></div>
              <div className="mt-2 text-sm font-semibold text-white">{x.name}</div>
              <div className="mt-1"><AvailabilityPill a={x.id === "other" ? "grey" : a} short /></div>
            </motion.button>
          );
        })}
      </div>

      <Card className="mt-6" title={`${d.name}: integration chain`}>
        <div className="flex flex-col md:flex-row md:items-stretch gap-2 md:gap-0">
          {d.chain.map((step, k) => (
            <div key={step} className="flex md:flex-1 items-center md:flex-col">
              <motion.div className="glass-strong px-3 py-3 text-center text-xs md:text-[0.8rem] font-semibold text-white w-full md:w-auto md:min-w-[120px] md:mx-1"
                initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: k * 0.08 }} key={id + k}>{step}</motion.div>
              {k < d.chain.length - 1 && (
                <svg className="shrink-0 h-8 w-6 md:h-6 md:w-full md:mt-2 rotate-90 md:rotate-0" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden>
                  <line x1="0" y1="5" x2="100" y2="5" stroke="#c9b8f5" strokeOpacity=".5" strokeWidth="2" className={reduce ? "" : "anim-dash"} />
                </svg>
              )}
            </div>
          ))}
        </div>
      </Card>

      <div className="grid xl:grid-cols-[1.15fr_1fr] gap-5 mt-5">
        <Card title="Implementation steps">
          <ol className="space-y-2">
            {d.steps.map((s, k) => (
              <li key={s.title} className="rounded-xl border hairline overflow-hidden">
                <button className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-white/[0.03]" aria-expanded={openStep === k} onClick={() => setOpenStep(openStep === k ? null : k)}>
                  <span className="flex items-center gap-3"><span className="font-display text-champ/80 w-6">{k + 1}</span><span className="text-sm text-white font-medium">{s.title}</span></span>
                  <ChevronDown size={15} className={`text-off transition-transform ${openStep === k ? "rotate-180" : ""}`} />
                </button>
                {openStep === k && <div className="px-4 pb-4 pl-13 text-sm text-mist leading-relaxed" style={{ paddingLeft: "3.25rem" }}>{s.detail}</div>}
              </li>
            ))}
          </ol>
        </Card>
        <div className="space-y-5">
          <Card title="Data categories">
            <div className="flex flex-wrap gap-2">{d.data.map((x) => <span key={x.name} className="chip !whitespace-normal max-w-full" title={x.note}>{x.name}{x.note && <span className="text-off font-normal">· {x.note}</span>}</span>)}</div>
          </Card>
          <Card title="Limitations"><Bullets items={d.limitations} /></Card>
          <Card title="Fees and access"><p className="text-sm text-mist">{d.fees}</p>{integ && <div className="mt-3"><Sources items={integ.sources} checked={integ.checked} /></div>}</Card>
        </div>
      </div>

      <Card className="mt-5" title="Reference code">
        <Tabs label="Code samples" value={String(code)} onChange={(v) => setCode(Number(v))} items={d.code.map((c, k) => ({ id: String(k), label: c.title }))} />
        <div className="mt-4"><CodeBlock body={d.code[code]?.body ?? ""} lang={d.code[code]?.lang ?? ""} /></div>
        <p className="mt-3 text-[11px] text-off">Architectural reference using the APIs named in each vendor's documentation. It hasn't been compiled against a device or vendor account in this demonstration.</p>
      </Card>

      <Card className="mt-5" title="Extensible connector architecture">
        <div className="grid md:grid-cols-[1fr_2fr] gap-6 items-center">
          <div className="font-mono text-sm text-[#dcd6f5] leading-7">
            <div className="text-champ">WearableAdapter</div>
            {["AppleHealthAdapter", "HealthConnectAdapter", "GoogleHealthAdapter", "GarminAdapter", "OuraAdapter", "WhoopAdapter", "FutureDeviceAdapter"].map((a, k, arr) => <div key={a}><span className="text-off">{k === arr.length - 1 ? "└── " : "├── "}</span>{a}</div>)}
          </div>
          <Notice>New devices plug in as adapters that output the same canonical record. The baseline, cycle, forecasting and Muse engines never change when a manufacturer is added, and an adapter can be switched off without affecting the others.</Notice>
        </div>
      </Card>
    </div>
  );
}
