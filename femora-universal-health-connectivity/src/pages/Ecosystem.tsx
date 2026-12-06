import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { AvailabilityPill, Card, Notice, PageHeader, SidePanel, Tabs } from "../components/shared/ui";
import { IntegrationDetail } from "../components/IntegrationCards/IntegrationDetail";
import { CATEGORY_LABEL, INTEGRATIONS, METHOD_LABEL, integrationById } from "../data/integrations";
import type { Availability, Category } from "../types/integrations";

const COMPETITORS = ["guava", "apple-health", "health-connect", "careclinic", "oura", "epic"];
const CLINICAL: Record<string, string> = {
  guava: "Yes: patient portals, described as most US providers", "apple-health": "Yes: Health Records (FHIR) from connected providers", "health-connect": "Yes: Medical Records feature (FHIR)",
  careclinic: "Imports via Apple Health Records on iPhone", oura: "No", epic: "Yes: FHIR R4 patient access per organization",
};
const WEARABLE: Record<string, string> = {
  guava: "Yes: fitness and medical devices", "apple-health": "Yes: Apple Watch and apps writing to HealthKit", "health-connect": "Yes: apps and devices writing to Health Connect",
  careclinic: "Yes: via Apple Health and Health Connect", oura: "Its own ring", epic: "No",
};

export default function Ecosystem() {
  const [tab, setTab] = useState<"matrix" | "compete" | "methods">("matrix");
  const [cat, setCat] = useState<Category | "all">("all");
  const [av, setAv] = useState<Availability | "all">("all");
  const [q, setQ] = useState("");
  const [pick, setPick] = useState<string>();
  const rows = useMemo(() => INTEGRATIONS.filter((i) => (cat === "all" || i.category === cat) && (av === "all" || i.availability === av) && (!q || (i.name + i.vendor + i.summary).toLowerCase().includes(q.toLowerCase()))), [cat, av, q]);
  const sel = pick ? integrationById(pick) : undefined;
  const counts = { green: INTEGRATIONS.filter((i) => i.availability === "green").length, amber: INTEGRATIONS.filter((i) => i.availability === "amber").length, grey: INTEGRATIONS.filter((i) => i.availability === "grey").length };

  return (
    <div>
      <PageHeader eyebrow="Ecosystem landscape" title="What can actually be connected today"
        lead="Every provider below was checked against its own public pages. Nothing is assumed: if a capability or Canadian coverage wasn't confirmed, it says so.">
        <AvailabilityPill a="green" /><AvailabilityPill a="amber" /><AvailabilityPill a="grey" />
      </PageHeader>
      <div className="grid grid-cols-3 gap-4 mb-6">
        {(["green", "amber", "grey"] as const).map((k) => (
          <button key={k} onClick={() => { setTab("matrix"); setAv(av === k ? "all" : k); }} className={`glass p-4 text-left ${av === k ? "!border-lav/50" : ""}`} aria-pressed={av === k}>
            <div className="font-display text-3xl text-white">{counts[k]}</div><div className="mt-1"><AvailabilityPill a={k} short /></div>
          </button>
        ))}
      </div>
      <Tabs label="Ecosystem views" value={tab} onChange={setTab} items={[{ id: "matrix", label: "Integration availability matrix" }, { id: "compete", label: "Competitive comparison" }, { id: "methods", label: "Access methods" }]} />

      {tab === "matrix" && (
        <Card className="mt-5">
          <div className="flex flex-wrap gap-3 mb-4 items-center">
            <label className="relative"><span className="sr-only">Search providers</span><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-off" /><input className="field !pl-8 w-56" placeholder="Search providers" value={q} onChange={(e) => setQ(e.target.value)} /></label>
            <label className="text-sm text-mist">Category <select className="field ml-1" value={cat} onChange={(e) => setCat(e.target.value as Category | "all")}><option value="all">All</option>{Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label className="text-sm text-mist">Status <select className="field ml-1" value={av} onChange={(e) => setAv(e.target.value as Availability | "all")}><option value="all">All</option><option value="green">Green</option><option value="amber">Amber</option><option value="grey">Grey</option></select></label>
            <span className="text-xs text-off" aria-live="polite">{rows.length} of {INTEGRATIONS.length} providers</span>
          </div>
          <div className="overflow-x-auto scroll-thin">
            <table className="table min-w-[880px]">
              <thead><tr><th>Provider</th><th>Category</th><th>Status</th><th>Method</th><th>Authentication</th><th>Canada</th><th>Priority</th></tr></thead>
              <tbody>
                {rows.map((i) => (
                  <tr key={i.id} className="cursor-pointer" onClick={() => setPick(i.id)}>
                    <td><button className="text-left font-semibold text-white hover:text-lav" onClick={(e) => { e.stopPropagation(); setPick(i.id); }}>{i.name}</button><div className="text-[11px] text-off">{i.vendor}</div></td>
                    <td className="text-mist">{CATEGORY_LABEL[i.category]}</td>
                    <td><AvailabilityPill a={i.availability} short /></td>
                    <td className="text-mist">{i.methods.map((m) => METHOD_LABEL[m]).join(", ")}</td>
                    <td className="text-mist max-w-[220px]">{i.auth}</td>
                    <td className="text-mist max-w-[220px]">{i.canada}</td>
                    <td><span className="chip">P{i.priority}</span></td>
                  </tr>
                ))}
                {!rows.length && <tr><td colSpan={7} className="text-center text-off py-8">No providers match these filters.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === "compete" && (
        <Card className="mt-5" title="Competitive and partner landscape">
          <div className="overflow-x-auto scroll-thin">
            <table className="table min-w-[1000px]">
              <thead><tr><th>Company</th><th>Clinical records</th><th>Wearables</th><th>API availability</th><th>Authentication</th><th>Canada</th><th>Commercial access</th><th>FEMORA priority</th></tr></thead>
              <tbody>{COMPETITORS.map((id) => { const i = integrationById(id)!; return (
                <tr key={id} onClick={() => setPick(id)} className="cursor-pointer">
                  <td><div className="font-semibold text-white">{i.vendor}</div><AvailabilityPill a={i.availability} short /></td>
                  <td className="text-mist">{CLINICAL[id]}</td><td className="text-mist">{WEARABLE[id]}</td><td className="text-mist">{i.apiAvailability}</td>
                  <td className="text-mist">{i.auth}</td><td className="text-mist">{i.canada}</td><td className="text-mist">{i.commercial}</td><td><span className="chip">P{i.priority}</span></td>
                </tr>); })}</tbody>
            </table>
          </div>
          <div className="mt-4"><Notice>These companies are potential partners and routes as much as competitors. FEMORA's differentiation is women's-health intelligence on top of connected data, not owning the connections.</Notice></div>
        </Card>
      )}

      {tab === "methods" && (
        <div className="mt-5 grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Object.entries(METHOD_LABEL).map(([k, v]) => {
            const list = INTEGRATIONS.filter((i) => i.methods.includes(k as never));
            const desc: Record<string, string> = { "public-api": "Documented API anyone can register for, subject to terms.", "native-device": "On-device frameworks read by a native FEMORA app.", "commercial-partner": "Access via a commercial programme or partnership.", "patient-portal": "The patient signs in and authorizes access (e.g. SMART on FHIR).", contract: "Requires a contractual agreement before access.", conceptual: "Not implemented and not verified; research needed." };
            return <Card key={k} title={v}><p className="text-sm text-mist mb-3">{desc[k]}</p><div className="flex flex-wrap gap-1.5">{list.map((i) => <button key={i.id} className="chip hover:!border-lav/50" onClick={() => setPick(i.id)}>{i.name}</button>)}{!list.length && <span className="text-xs text-off">None</span>}</div></Card>;
          })}
        </div>
      )}

      <SidePanel open={!!sel} onClose={() => setPick(undefined)} title={sel?.name ?? ""}>{sel && <IntegrationDetail i={sel} />}</SidePanel>
    </div>
  );
}
