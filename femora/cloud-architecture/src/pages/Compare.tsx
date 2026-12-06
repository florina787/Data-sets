import { Card, Notice, PageHeader } from "../components/shared/ui";
import { COMPARE } from "../data/content";
export default function Compare() {
  return (
    <div>
      <PageHeader eyebrow="GCP vs AWS" title="A fair comparison" lead="Both can run FEMORA well. The deciding factors are the team's skills, Canadian data residency, managed PostgreSQL and portability, not sign-up credits." />
      <Card className="mb-5"><div className="overflow-x-auto scroll-thin"><table className="table"><thead><tr><th>Area</th><th>Google Cloud</th><th>AWS</th><th>Note</th></tr></thead><tbody>
        {COMPARE.map((r) => <tr key={r.area}><td className="text-white">{r.area}</td><td>{r.gcp}</td><td>{r.aws}</td><td className="text-mist">{r.note ?? ""}</td></tr>)}</tbody></table></div></Card>
      <div className="grid lg:grid-cols-2 gap-5">
        <Card title="A. Cheapest practical prototype"><ol className="list-decimal pl-5 text-sm text-[#d7dbee] space-y-1.5"><li>GitHub Pages for the frontend with synthetic demo data ($0).</li><li>FastAPI + PostgreSQL + quantised Qwen3-4B on your own machine ($0 cloud).</li><li>Hugging Face for public, licensed artefacts only.</li><li>When a public test API is needed: Cloud Run request-based billing (generous free requests) or Lambda; keep the database local or use a short trial, and set a budget alert.</li></ol></Card>
        <Card title="B. Best long-term production"><ol className="list-decimal pl-5 text-sm text-[#d7dbee] space-y-1.5"><li>Containers (FastAPI) on Cloud Run or ECS Fargate in a Canadian region.</li><li>Managed PostgreSQL with high availability, PITR and encrypted backups.</li><li>Object storage with lifecycle rules; separate research storage.</li><li>Model gateway in front of self-hosted Qwen; hosted models only with consent and review.</li><li>Choose the provider your team can operate; both are defensible. Keep code portable.</li></ol></Card>
      </div>
      <Card title="Your preferred strategy" className="mt-5"><p className="text-sm text-[#d7dbee]">GitHub Pages frontend → local backend and PostgreSQL → local Qwen → Hugging Face for artefacts → synthetic demos → delay cloud until measured triggers say otherwise. This page's recommendation A matches it.</p></Card>
      <div className="mt-5"><Notice>Fairness note: Google's USD 300 credit and AWS's up-to-USD 200 credit are temporary. Don't pick GCP because of credits; pick the platform whose steady-state costs, regions and services fit.</Notice></div>
    </div>
  );
}
