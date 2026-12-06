import { useState } from "react";
import { Check, X } from "lucide-react";
import { Bullets, Card, KV, Notice, PageHeader, Sources, Tabs } from "../components/shared/ui";

type Opt = "a" | "b" | "c";
const OPTS: { id: Opt; label: string }[] = [{ id: "a", label: "A · Minimal MVP" }, { id: "b", label: "B · Cloud-native" }, { id: "c", label: "C · Hybrid" }];

const DETAIL: Record<Opt, { title: string; summary: string; stack: [string, string][]; good: string[]; bad: string[]; when: string }> = {
  a: { title: "Minimal MVP: one API, one database", summary: "A single FastAPI service and a managed Postgres database in a Canadian region, with background jobs for ingestion. Enough for a pilot with hundreds of users.",
    stack: [["API", "FastAPI (Python) container"], ["Database", "Managed PostgreSQL with encryption at rest"], ["Jobs", "Worker process with a Postgres-backed queue"], ["Secrets", "Platform secrets manager"], ["Front end", "Static site + native iOS/Android apps"], ["Model calls", "Server-side only, through the API"]],
    good: ["Cheapest to run and simplest to operate", "Fast to build with a small team", "Easy to move to option B later"], bad: ["Limited scale and redundancy", "Fewer managed compliance controls"], when: "Pilot / first 1,000 users" },
  b: { title: "Cloud-native on AWS, Azure or Google Cloud", summary: "Managed containers, managed Postgres, object storage, queue, key management and centralised logging, all in a Canadian region (AWS ca-central-1, Azure Canada Central, Google Cloud northamerica-northeast1/2).",
    stack: [["Compute", "AWS ECS Fargate · Azure Container Apps · Google Cloud Run"], ["Database", "Amazon RDS · Azure Database for PostgreSQL · Cloud SQL"], ["Queue", "SQS · Service Bus · Pub/Sub"], ["Keys", "AWS KMS · Azure Key Vault · Cloud KMS"], ["Logs", "CloudWatch · Azure Monitor · Cloud Logging"], ["Identity", "Cognito · Entra External ID · Identity Platform"]],
    good: ["Scales with demand", "Managed encryption, backups and audit tooling", "Canadian regions available on all three"], bad: ["Higher, usage-based cost", "Needs cloud operations skills"], when: "Commercial launch" },
  c: { title: "Hybrid: cloud platform + partner aggregator", summary: "FEMORA's own platform for consent, normalization and intelligence, with a commercial aggregator or health-data network for hospital records where direct EHR connections aren't practical.",
    stack: [["Core", "Option B platform"], ["Clinical records", "Partner network or aggregator under contract"], ["Wearables", "Direct vendor integrations"], ["Data contracts", "Data processing agreements with each partner"]],
    good: ["Faster access to many hospitals", "Fewer one-off EHR integrations"], bad: ["Partner fees (quote required)", "Dependency on partner coverage, which is mostly US today"], when: "When hospital-record coverage matters more than cost" },
};

export default function Deployment() {
  const [o, setO] = useState<Opt>("a");
  const d = DETAIL[o];
  return (
    <div>
      <PageHeader eyebrow="Deployment architecture" title="From a static showcase to a real platform" lead="This site runs on GitHub Pages: a static host. It's right for a demonstration and wrong for health data. Here's where each part of FEMORA would actually run." />
      <div className="grid lg:grid-cols-2 gap-5 mb-8">
        <Card title="What GitHub Pages can do (this site)"><Bullets items={["Serve static HTML, JavaScript, CSS and images", "Host this demonstration with synthetic data", "Free for public repositories"]} /></Card>
        <Card title="What GitHub Pages must not do"><Bullets items={["Store or process real health records", "Hold API keys, OAuth client secrets or model keys", "Run server code, databases, schedulers or webhooks", "Serve as a commercial SaaS or handle sensitive transactions (GitHub's own usage limits)"]} />
          <div className="mt-3"><Sources items={[{ label: "GitHub Docs: GitHub Pages limits", url: "https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits" }]} /></div></Card>
      </div>

      <div className="mb-5"><Tabs value={o} onChange={setO} items={OPTS} label="Deployment options" /></div>
      <div className="grid xl:grid-cols-[1.4fr_1fr] gap-5">
        <Card title={d.title} right={<span className="chip">{d.when}</span>}>
          <p className="text-sm text-[#d7dbee] mb-4">{d.summary}</p>
          {d.stack.map(([k, v]) => <KV key={k} k={k}>{v}</KV>)}
        </Card>
        <div className="space-y-5">
          <Card title="Strengths"><ul className="space-y-1.5 text-sm">{d.good.map((g) => <li key={g} className="flex gap-2 text-[#d7dbee]"><Check size={15} className="text-good shrink-0 mt-0.5" />{g}</li>)}</ul></Card>
          <Card title="Trade-offs"><ul className="space-y-1.5 text-sm">{d.bad.map((g) => <li key={g} className="flex gap-2 text-[#d7dbee]"><X size={15} className="text-rose shrink-0 mt-0.5" />{g}</li>)}</ul></Card>
        </div>
      </div>

      <h2 className="font-display text-2xl text-white mt-10 mb-4">Request path in production</h2>
      <Card>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {["iOS / Android app", "TLS", "API gateway (auth, rate limits)", "FastAPI service", "Consent check", "Postgres (encrypted)", "Worker: ingestion & normalization", "Analytics", "Model provider (server-side)"].map((x, k, a) => <span key={x} className="flex items-center gap-2"><span className="chip !text-white">{x}</span>{k < a.length - 1 && <span className="text-off">→</span>}</span>)}
        </div>
      </Card>
      <div className="mt-5"><Notice>Kubernetes isn't recommended at this stage: managed containers give the same isolation with far less operational work. Recommendation: start with option A in a Canadian region, designed so it can move to option B without a rewrite.</Notice></div>
    </div>
  );
}
