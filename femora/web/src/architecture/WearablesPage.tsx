// FEMORA wearable ecosystem and architecture (/architecture/wearables): 16 presentable sections.
import { Link } from "react-router-dom";
import { usePageMeta } from "../site/usePageMeta";
import { ShowcaseShell, StatusBadge, Tech, Bullets, type SectionDef } from "./ui/kit";
import { EcosystemMap } from "./ui/EcosystemMap";
import { CostCalculator } from "./ui/CostCalculator";
import { VENDORS, METRICS, type Metric } from "./data/vendors";
import { ACCESS, VERIFIED_ON } from "./data/status";
import { ROADMAP } from "./data/roadmap";
import { STRATEGIES } from "./logic/cost";
import "./ui/showcase.css";

const SCHEMA = `{
  "schema": "femora.wearable.sample/1",
  "metric": "sleep_duration",          // canonical metric id
  "value": 412, "unit": "min",         // UCUM-style unit, always required
  "start": "2026-11-17T23:05:00-05:00",
  "end":   "2026-11-18T06:57:00-05:00",
  "timezone": "America/Toronto",
  "source": "health-connect",          // route it arrived through
  "device": "unknown",                 // only if the source states it
  "confidence": "estimated",           // measured | estimated (as the source labels it)
  "provenance": { "adapter": "health-connect/1", "received": "2026-11-18T07:10:02Z", "rawId": "…" },
  "consent": "consent-ledger-entry-id"
}`;

const PRIORITY = [
  { id: "apple", value: 3, effort: 2, why: "Large iPhone audience; clinical records available read-only." },
  { id: "health-connect", value: 3, effort: 2, why: "One Android route for many devices." },
  { id: "samsung", value: 2, effort: 2, why: "Extra Samsung-specific data types." },
  { id: "oura", value: 2, effort: 2, why: "Public OAuth API; approval needed past 10 users." },
  { id: "polar", value: 1, effort: 1, why: "Public licence, webhooks, clear rate limits." },
  { id: "withings", value: 2, effort: 2, why: "Public API; EU/US cloud fixed at contract." },
  { id: "whoop", value: 2, effort: 3, why: "Tiered approval from 10 to 5,000 members." },
  { id: "garmin", value: 2, effort: 3, why: "History and scale need Enterprise terms." },
  { id: "google-fitbit", value: 2, effort: 3, why: "Fitbit Web API shuts down; Google Health API terms unverified." },
];

function Matrix() {
  const ms = Object.keys(METRICS) as Metric[];
  return <div className="arch-card overflow-x-auto p-4"><table className="w-full min-w-[760px] text-sm"><caption className="arch-mute pb-2 text-left text-xs">✓ listed in vendor documentation (hover for wording) · "·" not verified, which is not the same as unsupported.</caption>
    <thead><tr className="text-left"><th className="py-2 pr-3">Source</th>{ms.map((m) => <th key={m} className="px-2 font-medium">{METRICS[m]}</th>)}</tr></thead>
    <tbody>{VENDORS.map((v) => <tr key={v.id} className="border-t border-[rgba(231,207,159,0.16)]"><th scope="row" className="py-2 pr-3 text-left font-normal">{v.name}</th>{ms.map((m) => <td key={m} className="px-2 text-center">{v.metrics[m] ? <span className="text-[#9fd3b0]" title={v.metrics[m]} aria-label={`Yes: ${v.metrics[m]}`}>✓</span> : <span className="arch-mute" aria-label="Not verified">·</span>}</td>)}</tr>)}</tbody></table></div>;
}

export function WearablesPage() {
  usePageMeta("Wearable ecosystem · FEMORA Architecture", "How FEMORA could connect Apple Health, Health Connect, Samsung, Oura, WHOOP, Withings, Polar, Garmin and more, with verified capabilities, costs, priorities and a phased roadmap.", "/architecture/wearables");
  const sections: SectionDef[] = [
    { id: "w-title", kicker: "Overview", title: "One data layer, any device", notes: "This page explains how FEMORA could use wearable data without depending on any single brand. Everything about vendors comes from their own documentation, read on 4 December 2026.",
      render: () => <div className="grid gap-4 md:grid-cols-3">{[["Today", "No wearable is connected. The vendor registry and the canonical schema are designed; Muse uses only what she types.", "implemented"], ["Next", "Native apps read Apple Health and Health Connect with her permission.", "native"], ["Later", "Selected vendor APIs through a secure backend, after approval.", "approval"]].map(([t, d, s]) =>
        <div key={t} className="arch-card p-5"><h3 className="font-display text-2xl">{t}</h3><p className="mt-2 text-[15px]">{d}</p><StatusBadge status={s as "implemented"} className="mt-3" /></div>)}</div> },
    { id: "w-why", kicker: "Why wearables", title: "Trends that add context", notes: "Wearables add context, such as sleep, temperature and heart-rate trends, to what she tells Muse. They never diagnose.",
      render: () => <div className="grid gap-4 md:grid-cols-2"><div className="arch-card p-5"><Bullets items={["Sleep and night-time waking trends to discuss with a clinician", "Skin-temperature and heart-rate trends as context for symptoms she logs", "Activity for strength and bone-health goals"]} /></div>
        <div className="rounded-2xl border border-[#b23a32] p-5 text-[15px]"><b>Limits.</b> No watch or ring can reliably diagnose pregnancy, PCOS, endometriosis or menopause. FEMORA presents wearable data as trends and context, alongside clinical care.</div></div> },
    { id: "w-ecosystem", kicker: "Device ecosystem", title: "Eleven routes, checked one by one", notes: "Each card shows the route's verified access status. 'Not verified' means we couldn't find official documentation; it's not a judgement about the product.",
      render: () => <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{VENDORS.map((v) => <div key={v.id} className="arch-card p-4"><h3 className="font-display text-xl">{v.name}</h3><p className="arch-mute text-xs">{v.route === "on-device" ? "On-device platform" : v.route === "cloud-api" ? "Vendor cloud API" : "No public route found"}</p>
        <ul className="mt-2 flex flex-wrap gap-1">{v.access.map((a) => <li key={a} className="arch-chip !py-0.5 text-[11px]">{ACCESS[a]}</li>)}</ul>
        <p className="mt-2 text-xs"><a className="underline" href={v.url} rel="noopener" target="_blank">Source</a> <span className="arch-mute">· {v.verified}</span></p></div>)}</div> },
    { id: "w-map", kicker: "Integration routes", title: "Interactive ecosystem map", notes: "Switch between 'Built today' and 'Planned', then the three tiers. Click Oura to show its path through the vendor cloud adapters and the secure backend into the data layer.",
      render: () => <EcosystemMap /> },
    { id: "w-layer", kicker: "Normalization layer", title: "FEMORA Universal Wearable Data Layer", notes: "Every source is translated into one canonical sample with unit, time zone, source, confidence and provenance, so Muse and the timeline never depend on a brand.",
      render: () => <div className="grid gap-4 md:grid-cols-4">{[["Ingest", "From native adapters on the phone, or vendor webhooks and pulls on the server."], ["Normalise", "Canonical metric ids and units; a value without a unit is rejected."], ["De-duplicate", "Prefer the original source when the same night arrives twice through two routes."], ["Attribute", "Every sample keeps its source, device (if stated), confidence and consent."]].map(([t, d], i) =>
        <div key={t} className="arch-card p-5"><p className="arch-gold text-xs">STEP {i + 1}</p><h3 className="font-display text-2xl">{t}</h3><p className="mt-2 text-sm">{d}</p></div>)}</div> },
    { id: "w-adapters", kicker: "Adapters", title: "One contract per route", notes: "Each adapter implements the same small interface, so adding a vendor never touches Muse or the timeline.",
      render: () => <div className="grid gap-4 md:grid-cols-2"><div className="arch-card p-5"><h3 className="font-display text-2xl">On-device adapters</h3><p className="mt-2 text-sm">HealthKit, Health Connect and the Samsung Health Data SDK, inside native apps. Data can stay on the phone; she chooses what syncs.</p><StatusBadge status="native" className="mt-3" /></div>
        <div className="arch-card p-5"><h3 className="font-display text-2xl">Cloud adapters</h3><p className="mt-2 text-sm">OAuth 2.0 on the secure server; tokens never reach the browser. Webhooks are signature-checked (Polar documents HMAC). Rate limits are respected per vendor.</p><StatusBadge status="backend" className="mt-3" /></div>
        <Tech><pre tabIndex={0} className="arch-card overflow-x-auto p-5 text-[12px] md:col-span-2">{`interface WearableAdapter {
  id: string; route: "on-device" | "cloud-oauth";
  scopes(consent: Consent): Metric[];
  pull(since: Date, signal?: AbortSignal): Promise<CanonicalSample[]>;
  webhook?(body: unknown, headers: Record<string, string>): CanonicalSample[];  // verify signature first
  revoke(): Promise<void>;                                                       // on consent withdrawal
}`}</pre></Tech></div> },
    { id: "w-schema", kicker: "Canonical schema", title: "A sample, fully attributed", notes: "This is the shape every wearable reading takes inside FEMORA. Note the required unit and the consent reference.",
      render: () => <div className="grid gap-4 md:grid-cols-2"><pre tabIndex={0} className="arch-card overflow-x-auto p-5 text-[12px]">{SCHEMA}</pre><div className="arch-card p-5"><Bullets items={["Unit is mandatory; numbers without units are rejected.", "Time zone is stored, so a night's sleep isn't split across days.", "Confidence comes from the source, never upgraded by FEMORA.", "Consent reference: deleting consent deletes the samples.", "Schema versioned for migration."]} /><StatusBadge status="backend" className="mt-4" /></div></div> },
    { id: "w-matrix", kicker: "Metric matrix", title: "Verified data types by source", notes: "Only data types listed in vendor documentation get a tick. Many cells are dots because pages didn't list specifics; that's an honest 'not yet verified'.",
      render: () => <Matrix /> },
    { id: "w-intel", kicker: "Intelligence platform", title: "What happens after the data arrives", notes: "The data layer feeds the timeline and Muse. Muse uses trends as context, with the same safety rules and the same refusal to diagnose.",
      render: () => <div className="grid gap-4 md:grid-cols-3">{[["Timeline", "Wearable trends shown next to cycles, symptoms and lab results.", "demonstration"], ["Muse", "Can mention a trend she has shared, as context, never as a diagnosis.", "implemented"], ["Appointment summaries", "A printable summary of trends for her clinician.", "backend"]].map(([t, d, s]) =>
        <div key={t} className="arch-card p-5"><h3 className="font-display text-2xl">{t}</h3><p className="mt-2 text-sm">{d}</p><StatusBadge status={s as "implemented"} className="mt-3" /></div>)}</div> },
    { id: "w-split", kicker: "Frontend vs backend", title: "What GitHub Pages can and can't do", notes: "GitHub Pages serves static files and is not intended for commercial SaaS. The FastAPI backend, PostgreSQL, OAuth secrets and any sensitive data must live elsewhere.",
      render: () => <div className="grid gap-4 md:grid-cols-2"><div className="arch-card p-5"><h3 className="font-display text-2xl">GitHub Pages (public)</h3><Bullets className="mt-2" items={["Static web app and these showcase pages", "Synthetic demonstrations only", "No secrets, tokens or health records", "Not intended for commercial SaaS (GitHub's own terms)"]} /></div>
        <div className="arch-card p-5"><h3 className="font-display text-2xl">Secure backend (not deployed)</h3><Bullets className="mt-2" items={["FastAPI service and PostgreSQL, encrypted at rest", "OAuth client secrets and user tokens", "Webhook receivers and consent ledger", "Server-side model calls, if ever adopted"]} /></div></div> },
    { id: "w-options", kicker: "Options", title: "Options A–D", notes: "Four ways to proceed, from what exists today to full clinical integration. Each adds cost and approvals.",
      render: () => <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">{(Object.keys(STRATEGIES) as (keyof typeof STRATEGIES)[]).map((k) => <div key={k} className="arch-card p-5"><p className="arch-gold text-xs font-semibold">OPTION {k} · {STRATEGIES[k].tier.toUpperCase()}</p><h3 className="font-display text-2xl">{STRATEGIES[k].name}</h3><p className="mt-2 text-sm">{STRATEGIES[k].summary}</p></div>)}</div> },
    { id: "w-cost", kicker: "Cost calculator", title: "Editable assumptions, no invented prices", notes: "All amounts start at zero because no vendor prices were verified. Enter quotes, or load illustrative inputs, then compare low, base and high scenarios and the break-even point.",
      render: () => <CostCalculator /> },
    { id: "w-priority", kicker: "Priority matrix", title: "Value against effort", notes: "Platforms first: they're high value and unlock many devices. Vendor APIs follow, ordered by documented access and approval effort. Scores are judgements, not measurements.",
      render: () => <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="arch-card p-4"><table className="w-full table-fixed text-sm"><caption className="arch-mute pb-2 text-left text-xs">Rows: value to women (high at top). Columns: effort and approvals needed. Scores are FEMORA's judgement.</caption>
          <thead><tr><th className="w-20" />{["Low effort", "Medium", "High effort / approval"].map((h) => <th key={h} scope="col" className="arch-mute pb-2 text-xs font-normal">{h}</th>)}</tr></thead>
          <tbody>{[3, 2, 1].map((val) => <tr key={val}><th scope="row" className="arch-mute pr-2 text-left text-xs font-normal">{["", "Lower value", "Medium value", "High value"][val]}</th>
            {[1, 2, 3].map((eff) => { const here = PRIORITY.filter((p) => p.value === val && p.effort === eff); return <td key={eff} className={`h-24 border border-[rgba(231,207,159,0.12)] p-2 align-top ${val === 3 && eff <= 2 ? "bg-[#2f6a4a]/25" : ""}`}>
              <ul className="flex flex-wrap gap-1">{here.map((p) => <li key={p.id} className="rounded-full bg-[#e7cf9f] px-2 py-0.5 text-[11px] text-[#17140f]">{VENDORS.find((v) => v.id === p.id)!.name.split(" (")[0]}</li>)}</ul></td>; })}</tr>)}</tbody></table>
          <p className="arch-mute mt-2 text-xs">Green cell: do first.</p></div>
        <ul className="arch-card space-y-2 p-5 text-sm">{PRIORITY.map((p) => <li key={p.id}><b>{VENDORS.find((v) => v.id === p.id)!.name}</b>: value {p.value}/3, effort {p.effort}/3. <span className="arch-mute">{p.why}</span></li>)}</ul></div> },
    { id: "w-roadmap", kicker: "Roadmap", title: "Phases 0–6", notes: "Wearables arrive in Phase 2 (platforms) and Phase 4 (vendor APIs), with expansion in Phase 6 only where a documented route exists.",
      render: () => <ol className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">{ROADMAP.map((p) => <li key={p.n} className="arch-card p-4"><p className="arch-gold text-xs font-semibold">PHASE {p.n}</p><h3 className="font-display text-xl">{p.name}</h3><StatusBadge status={p.status} className="mt-1 !text-[10px]" />
        <Bullets className="mt-2 !text-sm" items={p.wearables.length ? p.wearables : p.build} /><p className="mt-2 text-xs"><b className="text-[#9fd3b0]">Go:</b> {p.go[0]}</p></li>)}</ol> },
    { id: "w-privacy", kicker: "Privacy & data flows", title: "Consent per source, revocable", notes: "She grants each source separately and can withdraw it; withdrawal revokes tokens and deletes that source's samples. Health data is special-category data under GDPR Article 9.",
      render: () => <div className="grid gap-4 md:grid-cols-3">{[["Grant", "Per source and per purpose, in plain language. Health Connect's 30-day default history is respected unless she grants more."], ["Use", "Only for her timeline and her conversations. Never sold, never used for advertising, never used to train a model without separate consent."], ["Withdraw", "One switch revokes the token, stops sync and deletes that source's data."]].map(([t, d]) =>
        <div key={t} className="arch-card p-5"><h3 className="font-display text-2xl">{t}</h3><p className="mt-2 text-sm">{d}</p></div>)}</div> },
    { id: "w-registry", kicker: "Vendor registry", title: "Sources, dates and restrictions", notes: `Every row was read from the vendor's documentation on ${VERIFIED_ON}. Re-verify before any commitment; vendor terms change.`,
      render: () => <div className="space-y-3">{VENDORS.map((v) => <details key={v.id} className="arch-card p-4"><summary className="cursor-pointer"><b>{v.name}</b> <span className="arch-mute text-sm">· {v.access.map((a) => ACCESS[a]).join(" · ")}</span></summary>
        <div className="mt-3 grid gap-3 text-sm md:grid-cols-2"><div><p className="arch-gold text-xs font-semibold">RESTRICTIONS</p><ul className="mt-1 space-y-1">{v.restrictions.length ? v.restrictions.map((r) => <li key={r}>› {r}</li>) : <li className="arch-mute">None verified.</li>}</ul></div>
          <div><p className="arch-gold text-xs font-semibold">NOTES</p><ul className="mt-1 space-y-1">{v.notes.map((r) => <li key={r}>› {r}</li>)}</ul><p className="mt-2"><a className="underline" href={v.url} rel="noopener" target="_blank">{v.url}</a></p><p className="arch-mute text-xs">Verified {v.verified}{v.auth ? ` · ${v.auth}` : ""}</p></div></div></details>)}</div> },
  ];
  return <ShowcaseShell title="FEMORA Wearable Ecosystem" subtitle="How FEMORA can use the devices women already own: verified routes, a universal data layer, honest costs and a phased plan. Nothing here diagnoses; nothing here is connected yet." sections={sections}
    links={<><Link className="arch-mute text-sm hover:text-[#e7cf9f]" to="/architecture">Architecture</Link><Link className="arch-mute text-sm hover:text-[#e7cf9f]" to="/">Website</Link></>} />;
}
