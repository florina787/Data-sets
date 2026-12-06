import { useMemo, useState } from "react";
import { Card, PageHeader } from "../components/shared/ui";
import { RISKS, type Level } from "../data/plan";

const SCORE: Record<Level, number> = { Low: 1, Medium: 2, High: 3 };
const TONE: Record<Level, string> = { Low: "!text-good", Medium: "!text-warn", High: "!text-rose" };

export default function Risks() {
  const [cat, setCat] = useState("All");
  const cats = ["All", ...new Set(RISKS.map((r) => r.category))];
  const rows = useMemo(() => RISKS.filter((r) => cat === "All" || r.category === cat).sort((a, b) => SCORE[b.probability] * SCORE[b.impact] - SCORE[a.probability] * SCORE[a.impact]), [cat]);
  const levels: Level[] = ["High", "Medium", "Low"];
  return (
    <div>
      <PageHeader eyebrow="Risk register" title="What could go wrong, and what we'd do" lead="Ten risks rated by probability and impact, with mitigation, owner and the residual risk after mitigation. Ratings are judgements for discussion." />
      <div className="grid xl:grid-cols-[320px_1fr] gap-5">
        <Card title="Heat map (before mitigation)">
          <div className="grid grid-cols-[auto_repeat(3,1fr)] gap-1 text-[11px]">
            <span />{(["Low", "Medium", "High"] as Level[]).map((l) => <span key={l} className="text-center text-off">{l} impact</span>)}
            {levels.map((p) => [<span key={p} className="text-off self-center">{p}</span>, ...(["Low", "Medium", "High"] as Level[]).map((i) => { const ids = RISKS.filter((r) => r.probability === p && r.impact === i).map((r) => r.id); const s = SCORE[p] * SCORE[i];
              return <div key={p + i} className={`aspect-square rounded-lg grid place-items-center text-white font-semibold ${s >= 6 ? "bg-rose/40" : s >= 3 ? "bg-warn/30" : "bg-good/20"}`} aria-label={`${p} probability, ${i} impact: ${ids.join(", ") || "none"}`}>{ids.join(" ")}</div>; })])}
          </div>
          <p className="text-[11px] text-off mt-2">Rows: probability. Columns: impact.</p>
        </Card>
        <Card title="Register" right={<select aria-label="Filter by category" className="field" value={cat} onChange={(e) => setCat(e.target.value)}>{cats.map((c) => <option key={c}>{c}</option>)}</select>}>
          <div className="overflow-x-auto scroll-thin"><table className="table">
            <thead><tr><th>ID</th><th>Risk</th><th>Probability</th><th>Impact</th><th>Mitigation</th><th>Owner</th><th>Residual</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.id}><td className="font-mono">{r.id}</td><td className="text-white">{r.risk}<div className="text-[10px] text-off">{r.category}</div></td>
              <td><span className={`chip ${TONE[r.probability]}`}>{r.probability}</span></td><td><span className={`chip ${TONE[r.impact]}`}>{r.impact}</span></td><td>{r.mitigation}</td><td>{r.owner}</td><td><span className={`chip ${TONE[r.residual]}`}>{r.residual}</span></td></tr>)}</tbody>
          </table></div>
        </Card>
      </div>
    </div>
  );
}
