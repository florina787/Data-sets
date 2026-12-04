// Editable cost calculator. Starts with zero amounts: FEMORA has not verified vendor prices,
// so the team enters its own quotes, or loads clearly labelled illustrative inputs.
import { useMemo, useState } from "react";
import { COMPONENTS, SCENARIOS, STRATEGIES, exampleInputs, monthlyCost, zeroInputs, type Component, type CostInputs, type Strategy } from "../logic/cost";
import { Tech } from "./kit";

const money = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: n < 10 ? 2 : 0 });

export function CostCalculator({ strategies = ["A", "B", "C", "D"] as Strategy[] }: { strategies?: Strategy[] }) {
  const [inp, setInp] = useState<CostInputs>(zeroInputs);
  const [example, setExample] = useState(false);
  const [strategy, setStrategy] = useState<Strategy>(strategies[1] ?? strategies[0]);
  const results = useMemo(() => Object.fromEntries((Object.keys(SCENARIOS) as (keyof typeof SCENARIOS)[]).map((k) => [k, monthlyCost(inp, strategy, SCENARIOS[k])])) as Record<keyof typeof SCENARIOS, ReturnType<typeof monthlyCost>>, [inp, strategy]);
  const all = strategies.map((s) => ({ s, r: monthlyCost(inp, s) }));
  const max = Math.max(1, ...all.map((x) => x.r.total));
  const setFixed = (c: Component, v: number) => { setExample(false); setInp({ ...inp, fixed: { ...inp.fixed, [c]: v } }); };
  const num = (label: string, value: number, on: (v: number) => void, step = 1, help?: string) => <label className="block text-sm"><span className="arch-mute">{label}</span>
    <input type="number" min={0} step={step} value={value} onChange={(e) => { setExample(false); on(Math.max(0, Number(e.target.value) || 0)); }} aria-describedby={help ? undefined : undefined} title={help} /></label>;
  const inc = new Set(STRATEGIES[strategy].includes);

  return <div className="space-y-6">
    <div className="arch-card flex flex-wrap items-center gap-3 p-4">
      <span className="text-sm font-semibold">Option</span>
      {strategies.map((s) => <button key={s} className="arch-chip" aria-pressed={strategy === s} onClick={() => setStrategy(s)}>{s}: {STRATEGIES[s].name} · {STRATEGIES[s].tier}</button>)}
      <div className="ml-auto flex gap-2">
        <button className="arch-chip" onClick={() => { setInp(exampleInputs()); setExample(true); }}>Load illustrative inputs</button>
        <button className="arch-chip" onClick={() => { setInp(zeroInputs()); setExample(false); }}>Reset</button>
      </div>
    </div>
    <p className="text-sm" role="note">{example
      ? <><b className="arch-gold">Illustrative inputs:</b> round numbers chosen to demonstrate the arithmetic. They are not quotes and not vendor prices.</>
      : <><b className="arch-gold">No prices are built in.</b> FEMORA has not verified vendor pricing. Enter monthly amounts from your own quotes, in any one currency.</>}</p>

    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="arch-card space-y-4 p-5">
        <h3 className="font-display text-2xl">Assumptions</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {num("Registered users", inp.users, (v) => setInp({ ...inp, users: v }), 100)}
          {num("Monthly active share (0–1)", inp.activeShare, (v) => setInp({ ...inp, activeShare: Math.min(1, v) }), 0.05)}
          {num("Conversations / active user / month", inp.conversationsPerActive, (v) => setInp({ ...inp, conversationsPerActive: v }))}
          {num("Price per paying user / month", inp.pricePerPayingUser, (v) => setInp({ ...inp, pricePerPayingUser: v }), 0.5)}
          {num("Paying share of active (0–1)", inp.payingShare, (v) => setInp({ ...inp, payingShare: Math.min(1, v) }), 0.01)}
          {num("Model cost / conversation", inp.modelPerConversation, (v) => setInp({ ...inp, modelPerConversation: v }), 0.001, COMPONENTS.model.help)}
        </div>
        <h4 className="pt-2 text-sm font-semibold">Fixed monthly costs</h4>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {(Object.keys(COMPONENTS) as Component[]).filter((c) => c !== "model").map((c) => <div key={c}>{num(COMPONENTS[c].label + (inc.has(c) ? "" : " (not in option)"), inp.fixed[c], (v) => setFixed(c, v), 50, COMPONENTS[c].help)}</div>)}
        </div>
        <h4 className="pt-2 text-sm font-semibold">Per active user / month</h4>
        <div className="grid grid-cols-3 gap-3">
          {num("Storage & compute", inp.perActiveUser.storage, (v) => setInp({ ...inp, perActiveUser: { ...inp.perActiveUser, storage: v } }), 0.01)}
          {num("Vendor API fees", inp.perActiveUser.vendorApis, (v) => setInp({ ...inp, perActiveUser: { ...inp.perActiveUser, vendorApis: v } }), 0.01)}
          {num("Support", inp.perActiveUser.support, (v) => setInp({ ...inp, perActiveUser: { ...inp.perActiveUser, support: v } }), 0.01)}
        </div>
      </div>

      <div className="space-y-4">
        <div className="arch-card overflow-x-auto p-5">
          <h3 className="font-display text-2xl">Option {strategy}: monthly</h3>
          <p className="arch-mute text-sm">{STRATEGIES[strategy].summary}</p>
          <table className="mt-3 w-full text-sm"><caption className="sr-only">Monthly cost by scenario</caption>
            <thead><tr className="arch-mute text-left"><th className="py-1 font-normal">Scenario</th><th className="font-normal">Cost</th><th className="font-normal">Revenue</th><th className="font-normal">Net</th><th className="font-normal">Active users</th></tr></thead>
            <tbody>{(["low", "base", "high"] as const).map((k) => <tr key={k} className="border-t border-[rgba(231,207,159,0.16)]"><td className="py-1.5 capitalize">{k} <span className="arch-mute text-xs">(cost ×{SCENARIOS[k].cost}, users ×{SCENARIOS[k].volume})</span></td>
              <td>{money(results[k].total)}</td><td>{money(results[k].revenue)}</td><td className={results[k].net < 0 ? "text-[#e59a8f]" : "text-[#9fd3b0]"}>{money(results[k].net)}</td><td>{money(results[k].activeUsers)}</td></tr>)}</tbody></table>
          <p className="mt-4 text-[15px]"><b>Break-even:</b> {results.base.breakEvenUsers === null ? "not reached. Each active user costs more than they bring in, so adding users never covers the fixed costs." : results.base.fixed === 0 && results.base.variable === 0 ? "enter costs to calculate." : `about ${money(results.base.breakEvenUsers)} registered users (base scenario).`}</p>
          <Tech><p className="arch-mute mt-2 text-xs">Break-even users = fixed ÷ ((price × paying share − variable cost per active user) × active share). Scenarios multiply all costs and the user count.</p></Tech>
        </div>
        <div className="arch-card p-5">
          <h3 className="font-display text-2xl">Compare options (base)</h3>
          <div className="mt-3 space-y-2">{all.map(({ s, r }) => <div key={s} className="text-sm"><div className="flex justify-between"><span>{s}: {STRATEGIES[s].name}</span><span>{money(r.total)}</span></div>
            <div className="mt-1 h-2 rounded-full bg-white/10"><div className="h-2 rounded-full bg-[#e7cf9f]" style={{ width: `${(r.total / max) * 100}%` }} /></div></div>)}</div>
          <ul className="mt-4 space-y-1 text-sm">{results.base.lines.filter((l) => l.amount).map((l) => <li key={l.label} className="flex justify-between"><span className="arch-mute">{l.label}</span><span>{money(l.amount)}</span></li>)}</ul>
        </div>
      </div>
    </div>
  </div>;
}
