// FEMORA: Connected Women's Health Intelligence, the leadership architecture showcase (/architecture).
import { Link } from "react-router-dom";
import { usePageMeta } from "../site/usePageMeta";
import { ShowcaseShell, StatusBadge, Tech, Bullets, type SectionDef } from "./ui/kit";
import { IsoStack } from "./ui/IsoStack";
import { ClinicalLens } from "./ui/ClinicalLens";
import { MuseDemo } from "./ui/MuseDemo";
import { CostCalculator } from "./ui/CostCalculator";
import { LAYERS } from "./data/layers";
import { VENDORS, METRICS, type Metric } from "./data/vendors";
import { REGIONS } from "./data/regions";
import { DATASETS, EVIDENCE_RULES } from "./data/evidence";
import { ROADMAP, DECISIONS } from "./data/roadmap";
import { REFERENCES } from "./data/references";
import { STATUS } from "./data/status";
import { SCENARIOS } from "../muse/eval/scenarios";
import "./ui/showcase.css";

const count = (s: keyof typeof STATUS) => LAYERS.filter((l) => l.status === s).length;

function Stats() {
  const items = [["13", "architecture layers, each with an honest status"], [String(SCENARIOS.length), "Muse conversation scenarios passing in CI"], [String(VENDORS.length), "wearable routes checked against vendor docs"], [String(REGIONS.length), "health-record regions assessed"]];
  return <dl className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{items.map(([n, t]) => <div key={t} className="arch-card p-5"><dt className="arch-mute text-sm">{t}</dt><dd className="font-display text-5xl arch-gold">{n}</dd></div>)}</dl>;
}

function MetricMatrix({ only }: { only?: Metric[] }) {
  const ms = (only ?? (Object.keys(METRICS) as Metric[]));
  return <div className="arch-card overflow-x-auto p-4"><table className="w-full min-w-[760px] text-sm"><caption className="arch-mute pb-2 text-left text-xs">✓ = listed in the vendor's own documentation (hover for detail). · = not verified; this does not mean unsupported.</caption>
    <thead><tr className="text-left"><th className="py-2 pr-3">Source</th>{ms.map((m) => <th key={m} className="px-2 font-medium">{METRICS[m]}</th>)}</tr></thead>
    <tbody>{VENDORS.map((v) => <tr key={v.id} className="border-t border-[rgba(231,207,159,0.16)]"><th scope="row" className="py-2 pr-3 text-left font-normal">{v.name}</th>
      {ms.map((m) => <td key={m} className="px-2 text-center">{v.metrics[m] ? <span title={v.metrics[m]} className="text-[#9fd3b0]" aria-label={`Yes: ${v.metrics[m]}`}>✓</span> : <span className="arch-mute" aria-label="Not verified">·</span>}</td>)}</tr>)}</tbody></table></div>;
}

const TIMELINE = [
  { d: "2025-11", src: "Lab report", t: "FSH 9.8 IU/L (synthetic)", s: "demonstration" },
  { d: "2026-01", src: "Cycle log", t: "Cycle of 41 days logged", s: "implemented" },
  { d: "2026-03", src: "Lab report", t: "FSH 31.2 IU/L (synthetic)", s: "demonstration" },
  { d: "2026-05", src: "Symptoms", t: "Night sweats logged 9 times in May", s: "implemented" },
  { d: "2026-07", src: "Muse", t: "Conversation about waking at night", s: "implemented" },
  { d: "2026-09", src: "Wearable", t: "Sleep trend down (synthetic)", s: "native" },
  { d: "2026-11", src: "Lab report", t: "FSH 28.4 IU/L, ferritin 14 ug/L (synthetic)", s: "demonstration" },
] as const;

export function ShowcasePage() {
  usePageMeta("FEMORA: Connected Women's Health Intelligence · Architecture", "One intelligence layer connecting women's health history, wearables, clinical records, research evidence and meaningful conversations. Architecture, status, costs and roadmap.", "/architecture");
  const sections: SectionDef[] = [
    { id: "overview", kicker: "Executive overview", title: "What exists, what's next, what it needs", notes: "Open with the honest picture: the web app and Muse engine are real and tested; everything that touches real records needs a secure backend, native apps or partner approval. Today's decision is whether to fund Phase 1.",
      render: () => <div className="grid gap-4 md:grid-cols-3">
        <div className="arch-card p-5"><h3 className="font-display text-2xl">Built and tested</h3><p className="arch-mute mt-1 text-sm">{count("implemented")} of 13 layers</p><Bullets className="mt-3" items={["Muse conversation engine with safety first", "Reviewed knowledge library with 34 sources", "Cycle, symptom and food tracking on the device", "Public web app, no trackers, no secrets"]} /></div>
        <div className="arch-card p-5"><h3 className="font-display text-2xl">Shown with synthetic data</h3><p className="arch-mute mt-1 text-sm">{count("demonstration")} layers</p><Bullets className="mt-3" items={["Clinical Lens: lab report to structured results", "A combined personal health timeline"]} /></div>
        <div className="arch-card p-5"><h3 className="font-display text-2xl">Needs investment or approval</h3><p className="arch-mute mt-1 text-sm">{13 - count("implemented") - count("demonstration")} layers</p><Bullets className="mt-3" items={["Secure backend, consent and encrypted storage", "Native apps for Apple Health and Health Connect", "Vendor and clinical-network approvals", "Regulatory and compliance review"]} /></div>
      </div> },
    { id: "vision", kicker: "Vision", title: "Device-independent, consent-first, honest", notes: "The vision is one place where a woman's history makes sense, whatever device or clinic it came from. Stress the principles: she owns it, she consents per source, and Muse never overclaims.",
      render: () => <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">{[
        ["One history", "Cycles, symptoms, lab results, wearable trends and conversations in one timeline she controls."],
        ["Any device", "A universal data layer, so FEMORA works with the watch or ring she already owns."],
        ["Evidence, not guesses", "Answers grounded in reviewed sources; research shown as population context, never as a diagnosis."],
        ["Affordable by design", "A local engine with no per-message model costs; pay only for what each phase needs."],
      ].map(([t, d]) => <div key={t} className="arch-card p-5"><h3 className="font-display text-2xl arch-gold">{t}</h3><p className="mt-2 text-[15px]">{d}</p></div>)}</div> },
    { id: "architecture", kicker: "3D architecture", title: "Thirteen layers, one intelligence", notes: "Click through the layers top to bottom. Play the three flows: a conversation, a night of sleep data, an uploaded report. Point out the colours: green is running today; blue needs the backend; orange needs approval.",
      render: () => <IsoStack /> },
    { id: "wearables", kicker: "Wearable ecosystem", title: "What each device route really offers", notes: "Everything in this matrix comes from vendor documentation read on 4 December 2026. A dot means we haven't verified it, not that it's missing. The full interactive ecosystem, adapters and options are on the wearables page.",
      render: () => <div className="space-y-4"><MetricMatrix />
        <div className="grid gap-4 md:grid-cols-3">
          <div className="arch-card p-5"><h3 className="font-display text-xl">On-device platforms</h3><p className="mt-2 text-sm">Apple Health, Health Connect and Samsung Health are read from a native app, with her permission, on her phone.</p><StatusBadge status="native" className="mt-3" /></div>
          <div className="arch-card p-5"><h3 className="font-display text-xl">Vendor cloud APIs</h3><p className="mt-2 text-sm">Oura, WHOOP, Withings, Polar and Garmin use OAuth from a secure server, often after vendor approval.</p><StatusBadge status="approval" className="mt-3" /></div>
          <div className="arch-card p-5"><h3 className="font-display text-xl">Not a diagnosis</h3><p className="mt-2 text-sm">No watch or ring can reliably diagnose pregnancy, PCOS, endometriosis or menopause. FEMORA uses trends as context only.</p></div>
        </div>
        <Tech><div className="arch-card p-5 text-sm"><h3 className="font-display text-xl">Adapter contract</h3><pre tabIndex={0} className="mt-2 overflow-x-auto text-[12px]">{`interface WearableAdapter {
  source: "healthkit" | "health-connect" | "samsung" | "oura" | "polar" | "withings" | "whoop" | "garmin";
  route: "on-device" | "cloud-oauth";
  scopes(): Metric[];                       // only what she consented to
  pull(since: Date): Promise<CanonicalSample[]>;
  webhook?(payload: unknown, signature: string): CanonicalSample[];   // verified (e.g. HMAC)
}
interface CanonicalSample { metric: Metric; value: number; unit: string; start: string; end: string;
  timezone: string; source: string; device?: string; confidence: "measured" | "estimated"; provenance: string }`}</pre></div></Tech>
        <Link className="arch-chip inline-block" to="/architecture/wearables">Open the full wearable ecosystem →</Link></div> },
    { id: "clinical-lens", kicker: "Clinical Lens", title: "From a lab report to confirmed results", notes: "Run the demo live. Upload is simulated; extraction and validation really run in the browser. Show the haemoglobin row: no unit, so Muse refuses to interpret it. Show vitamin D: no value, so it stays empty. Confirm FSH and open the technical view for the FHIR-shaped output.",
      render: () => <ClinicalLens /> },
    { id: "global-access", kicker: "Global data access", title: "How women can reach their own records", notes: "Each region has a different, legitimate route. FEMORA never scrapes portals, bypasses MFA, stores portal passwords or impersonates a patient. Where we couldn't verify a page, we say so.",
      render: () => <div className="space-y-4">
        <p className="rounded-2xl border border-[#b23a32] p-4 text-[15px]"><b>Never:</b> scrape patient portals, bypass MFA, store portal passwords, access records without authorisation, or build a connector that impersonates a patient.</p>
        <div className="grid gap-4 md:grid-cols-2">{REGIONS.map((r) => <div key={r.id} className="arch-card p-5"><div className="flex items-center gap-2"><h3 className="font-display text-2xl">{r.name}</h3><StatusBadge status={r.status} className="ml-auto" /></div>
          <p className="mt-2 text-[15px]">{r.summary}</p>
          <ul className="mt-3 space-y-1.5 text-sm">{r.facts.map((f) => <li key={f.text}>› {f.text} <a className="arch-gold underline" href={f.url} rel="noopener" target="_blank">source</a></li>)}</ul>
          {r.unverified && <p className="arch-mute mt-2 text-xs">Not verified: {r.unverified.join("; ")}.</p>}
          <p className="mt-3 text-sm"><b className="arch-gold">FEMORA route:</b> {r.femoraRoute}</p></div>)}</div></div> },
    { id: "evidence", kicker: "Menopause evidence engine", title: "Research as context, never as a verdict", notes: "These datasets are valuable but restricted. SWAN through the NIA Biobank and WHI through BioLINCC carry commercial-use restrictions. We cite findings; we don't train on restricted data.",
      render: () => <div className="space-y-4"><div className="grid gap-4 md:grid-cols-2">{DATASETS.map((d) => <div key={d.id} className="arch-card p-5"><h3 className="font-display text-2xl">{d.name}</h3><p className="mt-2 text-sm">{d.what}</p>
        <p className="mt-2 text-sm"><b>Access:</b> {d.access}</p><ul className="mt-2 space-y-1 text-sm">{d.restrictions.map((r) => <li key={r}>⚠ {r}</li>)}</ul>
        <p className="mt-3 text-sm"><b className="arch-gold">FEMORA use:</b> {d.femoraUse}</p><p className="mt-2 text-xs"><a className="underline" href={d.url} rel="noopener" target="_blank">Source</a> <span className="arch-mute">· verified {d.verified}</span></p></div>)}</div>
        <div className="arch-card p-5"><h3 className="font-display text-2xl">Rules</h3><Bullets className="mt-2" items={EVIDENCE_RULES} /></div></div> },
    { id: "muse", kicker: "Muse intelligence", title: "A conversation that remembers and stays honest", notes: "Play the five turns. Everything you see is the real engine running in this browser: no model, no network. Open the technical view to show intent, topic, follow-up decision and latency for each turn.",
      render: () => <MuseDemo /> },
    { id: "timeline", kicker: "Personal health timeline", title: "One story across sources", notes: "This timeline mixes real app capabilities (cycles, symptoms, Muse) with synthetic lab and wearable entries. The badge on each entry says which is which.",
      render: () => <div className="arch-card overflow-x-auto p-6"><ol className="relative flex min-w-[900px] gap-4 before:absolute before:left-0 before:right-0 before:top-3 before:h-px before:bg-[rgba(231,207,159,0.3)]">
        {TIMELINE.map((e) => <li key={e.d + e.t} className="relative flex-1 pt-8"><span aria-hidden className="absolute left-0 top-1.5 h-3 w-3 rounded-full" style={{ background: STATUS[e.s].color }} />
          <p className="arch-gold text-xs">{e.d} · {e.src}</p><p className="mt-1 text-sm">{e.t}</p><StatusBadge status={e.s} className="mt-2 !text-[10px]" /></li>)}</ol>
        <p className="arch-mute mt-4 text-xs">Synthetic person. Lab and wearable entries are invented for the demonstration; cycle, symptom and Muse entries show capabilities that exist in the app.</p></div> },
    { id: "privacy", kicker: "Privacy & governance", title: "The public site never touches real records", notes: "Two halves: the public frontend on GitHub Pages, which holds no health records and no secrets, and the secure backend, which doesn't exist yet. A cloud provider's BAA does not by itself make FEMORA HIPAA compliant.",
      render: () => <div className="grid gap-4 md:grid-cols-2">
        <div className="arch-card p-5"><div className="flex items-center gap-2"><h3 className="font-display text-2xl">Public frontend</h3><StatusBadge status="implemented" className="ml-auto" /></div><Bullets className="mt-3" items={["GitHub Pages: static files only", "Synthetic demonstrations only; no real records", "No API keys: CI scans every build", "Personal data stays in her browser, by her choice", "No analytics, ads or trackers"]} /></div>
        <div className="arch-card p-5"><div className="flex items-center gap-2"><h3 className="font-display text-2xl">Secure backend</h3><StatusBadge status="backend" className="ml-auto" /></div><Bullets className="mt-3" items={["Accounts with MFA; per-source consent ledger", "OAuth tokens and model calls server-side only", "Encryption at rest, region choice, audit logs, deletion", "GDPR Article 9 explicit consent; HIPAA assessed per role", "A cloud BAA alone doesn't make FEMORA HIPAA compliant"]} /></div>
      </div> },
    { id: "cost", kicker: "Cost & alternatives", title: "Three strategies, your numbers", notes: "No vendor prices are built in, because none were verified. Enter real quotes, or load the clearly labelled illustrative inputs to show how break-even moves between strategies.",
      render: () => <CostCalculator strategies={["A", "B", "C"]} /> },
    { id: "roadmap", kicker: "Roadmap", title: "Phases 0–5, each with a go/no-go", notes: "No dates are promised: each phase starts when the previous gate passes. Phase 1, the secure backend, unlocks everything else.",
      render: () => <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{ROADMAP.slice(0, 6).map((p) => <div key={p.n} className="arch-card p-5"><p className="arch-gold text-xs font-semibold">PHASE {p.n}</p><h3 className="font-display text-2xl">{p.name}</h3><StatusBadge status={p.status} className="mt-2" />
        <p className="mt-2 text-sm">{p.goal}</p><Bullets className="mt-2 !text-sm" items={p.build} />
        <p className="mt-3 text-sm"><b className="text-[#9fd3b0]">Go:</b> {p.go.join("; ")}</p><p className="mt-1 text-sm"><b className="text-[#e59a8f]">No-go:</b> {p.noGo.join("; ")}</p></div>)}</div> },
    { id: "decisions", kicker: "Leadership decisions", title: "Six decisions to make", notes: "End with the decisions. The first, funding the secure backend, is the gate for everything else on this page.",
      render: () => <ol className="grid gap-4 md:grid-cols-2">{DECISIONS.map((d, i) => <li key={d.q} className="arch-card p-5"><p className="arch-gold text-xs font-semibold">DECISION {i + 1}</p><h3 className="font-display text-2xl">{d.q}</h3><p className="mt-2 text-sm">{d.why}</p><div className="mt-3 flex flex-wrap gap-2">{d.options.map((o) => <span key={o} className="arch-chip">{o}</span>)}</div></li>)}</ol> },
    { id: "references", kicker: "References", title: "Sources", notes: "Every external claim on this page links to one of these sources, read on 4 December 2026. Items we could not verify are marked as such where they appear.",
      render: () => <div className="grid gap-6 md:grid-cols-2">{REFERENCES.map((g) => <div key={g.group}><h3 className="font-display text-2xl">{g.group}</h3><ul className="mt-2 space-y-1 text-sm">{g.items.map(([t, u]) => <li key={u}><a className="underline decoration-[rgba(231,207,159,0.4)]" href={u} rel="noopener" target="_blank">{t}</a></li>)}</ul></div>)}
        <p className="arch-mute text-xs md:col-span-2">All sources read on 2026-12-04. Muse's health content cites its own 34-source registry, listed with each answer in the app.</p></div> },
  ];
  return <ShowcaseShell title="FEMORA — Connected Women's Health Intelligence" subtitle="One intelligence layer connecting women's health history, wearables, clinical records, research evidence, and meaningful conversations." sections={sections}
    links={<><Link className="arch-mute text-sm hover:text-[#e7cf9f]" to="/architecture/wearables">Wearables</Link><Link className="arch-mute text-sm hover:text-[#e7cf9f]" to="/">Website</Link></>}>
    <Stats />
  </ShowcaseShell>;
}
