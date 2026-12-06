import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, KV, Notice, PageHeader, Tabs } from "../components/shared/ui";
import { breakEven, convert, devCost, DEVICE_FEES, revenue, scaleCost, SCENARIOS, scenarioTotals, VERIFIED_FEES, type Cur, type DevRole } from "../services/costService";
import { fmtMoney, fmtNum } from "../utils/formatters";

type T = "scenarios" | "dev" | "scale" | "revenue" | "fees";
const TABS: { id: T; label: string }[] = [{ id: "scenarios", label: "Scenarios" }, { id: "dev", label: "Development cost" }, { id: "scale", label: "User-scale calculator" }, { id: "revenue", label: "Revenue & break-even" }, { id: "fees", label: "Device & platform fees" }];

function Num({ label, value, onChange, step = 1, min = 0, suffix }: { label: string; value: number; onChange: (n: number) => void; step?: number; min?: number; suffix?: string }) {
  return <label className="block text-xs text-mist"><span className="block mb-1">{label}{suffix ? ` (${suffix})` : ""}</span><input type="number" className="field w-full" value={value} step={step} min={min} onChange={(e) => onChange(Number(e.target.value) || 0)} /></label>;
}

const MODEL1: DevRole[] = [{ role: "Founder (product, design, AI-assisted build)", months: 6, monthlyRate: 0 }];
const MODEL2: DevRole[] = [
  { role: "iOS engineer", months: 6, monthlyRate: 12000 }, { role: "Android engineer", months: 5, monthlyRate: 12000 }, { role: "Backend engineer", months: 6, monthlyRate: 12000 },
  { role: "Data / ML engineer", months: 4, monthlyRate: 13000 }, { role: "Product designer", months: 3, monthlyRate: 10000 }, { role: "QA", months: 3, monthlyRate: 8000 },
];

export default function CostModel() {
  const [tab, setTab] = useState<T>("scenarios");
  const [cur, setCur] = useState<Cur>("CAD");
  const [fx, setFx] = useState(1.38);
  const m = (usd: number, d = 0) => fmtMoney(convert(usd, cur, fx), cur, d);

  const [founderHours, setFounderHours] = useState(25); const [founderRate, setFounderRate] = useState(75); const [tools, setTools] = useState(40);
  const [team, setTeam] = useState<DevRole[]>(MODEL2);

  const [sc, setSc] = useState({ fixedMonthly: 150, infraPerUser: 0.05, aiPerActiveUser: 0.3, activeShare: 0.4 });
  const [rv, setRv] = useState({ premiumShare: 0.06, premiumPrice: 9.99, familyShare: 0.01, familyPrice: 17.99, reportShare: 0.02, reportPrice: 4.99, b2bContracts: 0, b2bMonthly: 2000, storeFeeShare: 0.15 });
  const [users, setUsers] = useState(10000);

  const scale = useMemo(() => [100, 1000, 10000, 50000, 100000].map((u) => ({ users: u, ...scaleCost({ ...sc, users: u }) })), [sc]);
  const cost = scaleCost({ ...sc, users });
  const rev = revenue({ ...rv, users }, cost.monthly);
  const be = breakEven(rv, sc);

  return (
    <div>
      <PageHeader eyebrow="Cost & financial model" title="What it costs, and what is still unknown" lead="Verified fees are labelled as verified. Everything else is an editable planning assumption, and anything that needs a vendor's quote says so. Nothing here is a vendor quotation.">
        <span className="chip !text-good">Verified</span><span className="chip !text-warn">Assumption (editable)</span><span className="chip !text-off">Contact vendor</span>
      </PageHeader>
      <div className="flex flex-wrap items-end gap-3 mb-5">
        <Tabs value={tab} onChange={setTab} items={TABS} label="Financial views" />
        <div className="flex items-end gap-2 ml-auto">
          <div role="radiogroup" aria-label="Currency" className="flex gap-1">{(["CAD", "USD"] as Cur[]).map((c) => <button key={c} role="radio" aria-checked={cur === c} onClick={() => setCur(c)} className={`chip cursor-pointer ${cur === c ? "!bg-lav/20 !text-white !border-lav/50" : ""}`}>{c}</button>)}</div>
          <label className="text-[11px] text-mist">USD→CAD assumption<input type="number" step="0.01" className="field ml-2 w-20" value={fx} onChange={(e) => setFx(Number(e.target.value) || 1)} aria-label="USD to CAD exchange rate assumption" /></label>
        </div>
      </div>

      {tab === "scenarios" && (<div className="space-y-5">
        <div className="grid md:grid-cols-3 gap-5">{SCENARIOS.map((s) => { const t = scenarioTotals(s); return (
          <Card key={s.id} title={s.name} right={<span className="chip">{s.users ? `${fmtNum(s.users)} users` : "No users"}</span>}>
            <div className="font-display text-3xl text-white">{m(t.monthly)}<span className="text-sm text-mist">/month</span></div>
            <p className="text-xs text-mist mt-1">One-time {m(t.oneTime)} · First year {m(t.firstYear)}</p>
            {t.contactItems > 0 && <p className="text-xs text-warn mt-2">+ {t.contactItems} item{t.contactItems > 1 ? "s" : ""} needing a vendor or provider quote (not included)</p>}
          </Card>); })}</div>
        {SCENARIOS.map((s) => (
          <Card key={s.id} title={`${s.name}: line items`}>
            <div className="overflow-x-auto scroll-thin"><table className="table">
              <thead><tr><th>Component</th><th>Technology</th><th>Pricing basis</th><th>One-time</th><th>Monthly</th><th>Annual</th><th>Scaling</th><th>Required</th></tr></thead>
              <tbody>{s.items.map((i) => <tr key={i.component}><td className="text-white">{i.component}</td><td>{i.technology}</td>
                <td className={i.kind === "verified" ? "text-good" : i.kind === "contact" ? "text-off" : "text-warn"}>{i.basis}</td>
                <td>{i.kind === "contact" ? "Quote" : m(i.oneTime)}</td><td>{i.kind === "contact" ? "Quote" : m(i.monthly, 2)}</td><td>{i.kind === "contact" ? "Quote" : m(i.monthly * 12)}</td><td>{i.scaling}</td><td>{i.mandatory ? "Mandatory" : "Optional"}</td></tr>)}</tbody>
            </table></div>
          </Card>))}
      </div>)}

      {tab === "dev" && (<div className="grid lg:grid-cols-2 gap-5">
        <Card title="Model 1: founder + AI-assisted development">
          <div className="grid grid-cols-3 gap-3 mb-4"><Num label="Hours per week" value={founderHours} onChange={setFounderHours} /><Num label="Value of an hour" value={founderRate} onChange={setFounderRate} suffix="USD" /><Num label="Tools per month" value={tools} onChange={setTools} suffix="USD" /></div>
          <KV k="Cash cost over 6 months">{m(tools * 6)} (tool subscriptions, plus the verified store fees)</KV>
          <KV k="Labour value (not cash)">{m(founderHours * 26 * founderRate)}: the founder's time, valued at the rate above</KV>
          {MODEL1.map((r) => <p key={r.role} className="text-xs text-off mt-2">{r.role}</p>)}
        </Card>
        <Card title="Model 2: professional team (contract rates are assumptions)">
          <table className="table"><thead><tr><th>Role</th><th>Months</th><th>Monthly rate (USD)</th><th>Cost</th></tr></thead>
            <tbody>{team.map((r, k) => <tr key={r.role}><td className="text-white">{r.role}</td>
              <td><input aria-label={`${r.role} months`} type="number" className="field w-16" value={r.months} onChange={(e) => setTeam(team.map((x, j) => j === k ? { ...x, months: Number(e.target.value) || 0 } : x))} /></td>
              <td><input aria-label={`${r.role} monthly rate`} type="number" className="field w-24" value={r.monthlyRate} onChange={(e) => setTeam(team.map((x, j) => j === k ? { ...x, monthlyRate: Number(e.target.value) || 0 } : x))} /></td>
              <td>{m(r.months * r.monthlyRate)}</td></tr>)}</tbody></table>
          <div className="mt-3 text-white font-semibold">Total cash: {m(devCost(team))}</div>
        </Card>
      </div>)}

      {tab === "scale" && (<div className="space-y-5">
        <Card title="Assumptions (USD)"><div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Num label="Fixed platform cost / month" value={sc.fixedMonthly} onChange={(v) => setSc({ ...sc, fixedMonthly: v })} />
          <Num label="Infrastructure per user / month" value={sc.infraPerUser} step={0.01} onChange={(v) => setSc({ ...sc, infraPerUser: v })} />
          <Num label="AI cost per active user / month" value={sc.aiPerActiveUser} step={0.05} onChange={(v) => setSc({ ...sc, aiPerActiveUser: v })} />
          <Num label="Share of users active monthly" value={sc.activeShare} step={0.05} onChange={(v) => setSc({ ...sc, activeShare: Math.min(1, v) })} />
        </div></Card>
        <div className="grid lg:grid-cols-[1.2fr_1fr] gap-5">
          <Card title="Monthly cost by user count">
            <div className="h-64" role="img" aria-label="Monthly cost by user count"><ResponsiveContainer width="100%" height="100%">
              <BarChart data={scale.map((s) => ({ users: fmtNum(s.users), infra: convert(s.infra, cur, fx), ai: convert(s.ai, cur, fx) }))} margin={{ left: 10, right: 8, top: 6 }}>
                <CartesianGrid stroke="rgba(255,255,255,.05)" /><XAxis dataKey="users" stroke="#8b90a8" fontSize={11} /><YAxis stroke="#8b90a8" fontSize={11} />
                <Tooltip contentStyle={{ background: "#111833", border: "1px solid rgba(201,184,245,.3)", borderRadius: 12, fontSize: 12 }} formatter={(v) => fmtMoney(Number(v), cur)} />
                <Bar dataKey="infra" name="Infrastructure" stackId="a" fill="#c9b8f5" isAnimationActive={false} /><Bar dataKey="ai" name="AI" stackId="a" fill="#e3b7bd" isAnimationActive={false} />
              </BarChart></ResponsiveContainer></div>
          </Card>
          <Card title="Table"><table className="table"><thead><tr><th>Users</th><th>Monthly</th><th>Annual</th><th>Per user</th></tr></thead>
            <tbody>{scale.map((s) => <tr key={s.users}><td className="text-white">{fmtNum(s.users)}</td><td>{m(s.monthly)}</td><td>{m(s.annual)}</td><td>{m(s.perUser, 3)}</td></tr>)}</tbody></table></Card>
        </div>
      </div>)}

      {tab === "revenue" && (<div className="space-y-5">
        <Notice tone="warn">Hypothetical model. Prices and conversion rates are placeholders to explore the shape of the business, not forecasts.</Notice>
        <Card title="Assumptions"><div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <Num label="Total users" value={users} step={1000} onChange={setUsers} />
          <Num label="Premium share" value={rv.premiumShare} step={0.01} onChange={(v) => setRv({ ...rv, premiumShare: v })} />
          <Num label="Premium price / month" value={rv.premiumPrice} step={0.5} suffix="USD" onChange={(v) => setRv({ ...rv, premiumPrice: v })} />
          <Num label="Family share" value={rv.familyShare} step={0.01} onChange={(v) => setRv({ ...rv, familyShare: v })} />
          <Num label="Family price / month" value={rv.familyPrice} step={0.5} suffix="USD" onChange={(v) => setRv({ ...rv, familyPrice: v })} />
          <Num label="Advanced-report share" value={rv.reportShare} step={0.01} onChange={(v) => setRv({ ...rv, reportShare: v })} />
          <Num label="Report price / month" value={rv.reportPrice} step={0.5} suffix="USD" onChange={(v) => setRv({ ...rv, reportPrice: v })} />
          <Num label="B2B contracts" value={rv.b2bContracts} onChange={(v) => setRv({ ...rv, b2bContracts: v })} />
          <Num label="B2B fee / month" value={rv.b2bMonthly} step={100} suffix="USD" onChange={(v) => setRv({ ...rv, b2bMonthly: v })} />
          <Num label="App-store fee share" value={rv.storeFeeShare} step={0.01} onChange={(v) => setRv({ ...rv, storeFeeShare: v })} />
        </div><p className="text-[11px] text-off mt-2">Free tier: all users. Shares are fractions (0.06 = 6%). Store fee share is an assumption; check Apple's and Google's current terms.</p></Card>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {[["MRR", m(rev.mrr)], ["ARR", m(rev.arr)], ["Monthly cost", m(cost.monthly)], ["Gross margin", `${(rev.grossMargin * 100).toFixed(0)}%`], ["Break-even users", be ? fmtNum(be) : "Not reached"]].map(([k, v]) => <Card key={k}><div className="text-[11px] uppercase tracking-wider text-champ/80">{k}</div><div className="font-display text-2xl text-white mt-1" data-testid={`rev-${k}`}>{v}</div></Card>)}
        </div>
      </div>)}

      {tab === "fees" && (<div className="grid lg:grid-cols-2 gap-5">
        <Card title="Verified platform fees">{VERIFIED_FEES.map((f) => <KV key={f.item} k={f.item}><span className="text-good">{f.fee}</span> · <a className="text-lav text-xs hover:underline" href={f.source} target="_blank" rel="noopener noreferrer">source</a></KV>)}<p className="text-[11px] text-off mt-2">Checked 6 December 2026.</p></Card>
        <Card title="Device and data-partner fees">{DEVICE_FEES.map((f) => <KV key={f.vendor} k={f.vendor}><span className={f.status === "verified" ? "text-good" : "text-off"}>{f.fee}</span></KV>)}</Card>
      </div>)}
    </div>
  );
}
