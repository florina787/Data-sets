import { useState } from "react";
import { Card, PageHeader } from "../components/shared/ui";
import { GLOSSARY } from "../data/content";
export default function Glossary() {
  const [q, setQ] = useState("");
  const items = GLOSSARY.filter(([t, d]) => (t + d).toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <PageHeader eyebrow="Glossary" title="Plain-language definitions" />
      <input className="input mb-4 max-w-md" placeholder="Search terms…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search glossary" />
      <div className="grid md:grid-cols-2 gap-4">{items.map(([t, d]) => <Card key={t} title={t}><p className="text-sm text-[#d7dbee]">{d}</p></Card>)}</div>
      {!items.length && <p className="text-mist text-sm">No matching terms.</p>}
    </div>
  );
}
