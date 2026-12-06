// Monthly cost estimator. Uses verified unit prices where available and labelled estimates otherwise (see config).
import { AI, AWS, GCP, v } from "../data/config";

export type Provider = "gcp" | "aws";
export type Scenario = "zero" | "budget" | "production";
export interface CostInputs {
  users: number; dauShare: number; apiCallsPerDau: number; payloadKb: number; objectGb: number; dbGb: number; backupMultiplier: number;
  modelRequestsPerDau: number; tokensIn: number; tokensOut: number; inference: "local" | "hosted"; canadianRegion: boolean;
  /** Hosted price overrides (USD per million tokens). */
  hostedIn?: number; hostedOut?: number;
}
export interface CostLine { key: "compute" | "storage" | "database" | "networking" | "ai" | "monitoring" | "backups"; label: string; usd: number; freeApplied: boolean; note: string }
export interface CostResult { lines: CostLine[]; total: number; requests: number; warnings: string[]; exceedsFree: boolean }

const SEC_PER_REQ = 0.15, GIB_PER_INSTANCE = 0.5, MONTH_SEC = 2_628_000, LOG_KB_PER_REQ = 1;

export function monthlyRequests(i: CostInputs) { return i.users * i.dauShare * i.apiCallsPerDau * 30; }

export function estimate(provider: Provider, scenario: Scenario, i: CostInputs): CostResult {
  const req = monthlyRequests(i);
  const warnings: string[] = []; let exceedsFree = false;
  if (scenario === "zero") {
    const lines: CostLine[] = [
      { key: "compute", label: "Compute", usd: 0, freeApplied: true, note: "Local FastAPI in Docker on your own machine" },
      { key: "storage", label: "Object storage", usd: 0, freeApplied: true, note: "Local disk; public demo on GitHub Pages" },
      { key: "database", label: "Database", usd: 0, freeApplied: true, note: "Local PostgreSQL" },
      { key: "networking", label: "Networking", usd: 0, freeApplied: true, note: "No public backend" },
      { key: "ai", label: "AI inference", usd: 0, freeApplied: true, note: "Local quantised Qwen via llama.cpp" },
      { key: "monitoring", label: "Monitoring", usd: 0, freeApplied: true, note: "Local logs" },
      { key: "backups", label: "Backups", usd: 0, freeApplied: true, note: "Local dumps to a second disk" },
    ];
    if (i.users > 100) warnings.push("A local backend can't serve more than a small test group reliably. Plan the early-launch stage.");
    if (i.inference === "hosted") warnings.push("Hosted inference isn't free. The $0 scenario assumes local inference.");
    return { lines, total: 0, requests: req, warnings, exceedsFree: i.users > 100 };
  }

  const P = provider === "gcp" ? GCP : AWS; const regionMult = provider === "gcp" && i.canadianRegion ? v(GCP.tier2Multiplier) : 1;
  let compute = 0; let computeFree = false;
  if (provider === "gcp") {
    const cpu = req * SEC_PER_REQ, mem = cpu * GIB_PER_INSTANCE;
    const billable = Math.max(0, cpu - 180_000) * v(GCP.computeVcpuSecond) + Math.max(0, mem - 360_000) * v(GCP.computeGibSecond) + (Math.max(0, req - 2_000_000) / 1e6) * v(GCP.requestsPerMillion);
    computeFree = cpu <= 180_000 && mem <= 360_000 && req <= 2_000_000;
    compute = billable * regionMult;
    if (scenario === "production") compute += 2 * MONTH_SEC * (v(GCP.computeVcpuSecond) + GIB_PER_INSTANCE * v(GCP.computeGibSecond)) * regionMult; // two warm instances
  } else {
    const gbs = req * SEC_PER_REQ * GIB_PER_INSTANCE;
    compute = (Math.max(0, req - 1_000_000) / 1e6) * v(AWS.lambdaRequestsPerMillion) + Math.max(0, gbs - 400_000) * v(AWS.lambdaGbSecond) + (req / 1e6) * v(AWS.apiGatewayPerMillion);
    computeFree = req <= 1_000_000 && gbs <= 400_000;
    if (scenario === "production") compute += 2 * 730 * 0.05; // estimate: two small always-on containers (~USD 0.05/h each) for long-running workers
  }
  if (!computeFree) { exceedsFree = true; warnings.push("Compute exceeds the configured free allowance."); }

  const storage = i.objectGb * v(P.objectStorageGbMonth);
  if (provider === "gcp" && i.objectGb > 0 && i.canadianRegion) warnings.push("Cloud Storage's free 5 GB applies only to us-east1, us-west1 and us-central1, so a Canadian bucket is billed from the first GB.");
  const database = (scenario === "production" ? v(P.dbInstanceProdMonth) : v(P.dbInstanceSmallMonth)) + i.dbGb * v(P.dbStorageGbMonth) * (scenario === "production" ? 2 : 1);
  const egressGb = (req * i.payloadKb) / 1e6;
  const freeEgress = provider === "aws" ? 100 : 0;
  const networking = Math.max(0, egressGb - freeEgress) * v(P.egressGb);
  const logGib = (req * LOG_KB_PER_REQ) / 1e6; const freeLogs = provider === "gcp" ? 50 : 0; // GCP: verified 50 GiB. AWS: no allowance assumed.
  const monitoring = Math.max(0, logGib - freeLogs) * v(P.loggingGib);
  if (logGib > freeLogs) { exceedsFree = true; }
  const backups = i.dbGb * i.backupMultiplier * v(P.backupGbMonth);
  const modelReq = i.users * i.dauShare * i.modelRequestsPerDau * 30;
  const ai = i.inference === "hosted"
    ? (modelReq * (i.tokensIn * (i.hostedIn ?? v(AI.hostedInputPerMillionTokens)) + i.tokensOut * (i.hostedOut ?? v(AI.hostedOutputPerMillionTokens)))) / 1e6
    : scenario === "production" ? v(AI.gpuServerMonth) : v(AI.localServerMonth);
  if (database > 0) exceedsFree = true;

  const lines: CostLine[] = [
    { key: "compute", label: "Compute", usd: compute, freeApplied: computeFree, note: provider === "gcp" ? `Cloud Run, ${Math.round(req).toLocaleString("en-CA")} requests/month${i.canadianRegion ? ", Tier 2 Canadian region" : ""}` : `Lambda + API Gateway, ${Math.round(req).toLocaleString("en-CA")} requests/month` },
    { key: "storage", label: "Object storage", usd: storage, freeApplied: false, note: `${i.objectGb.toFixed(1)} GB ${provider === "gcp" ? "Cloud Storage" : "S3"}` },
    { key: "database", label: "Database", usd: database, freeApplied: false, note: `${scenario === "production" ? "High-availability" : "Smallest"} managed PostgreSQL, ${i.dbGb.toFixed(1)} GB` },
    { key: "networking", label: "Networking", usd: networking, freeApplied: egressGb <= freeEgress, note: `${egressGb.toFixed(1)} GB egress` },
    { key: "ai", label: "AI inference", usd: ai, freeApplied: ai === 0, note: i.inference === "hosted" ? `${Math.round(modelReq).toLocaleString("en-CA")} hosted model calls (placeholder token prices)` : scenario === "production" ? "Dedicated GPU server for local-model serving (estimate)" : "Local model on owned hardware" },
    { key: "monitoring", label: "Monitoring & logs", usd: monitoring, freeApplied: logGib <= freeLogs, note: `${logGib.toFixed(1)} GiB logs` },
    { key: "backups", label: "Backups", usd: backups, freeApplied: false, note: `${i.backupMultiplier}× database size` },
  ];
  if (i.inference === "hosted") warnings.push("Hosted inference sends data to a third party: only with consent and a privacy review.");
  const total = lines.reduce((a, l) => a + l.usd, 0);
  return { lines, total, requests: req, warnings: [...new Set(warnings)], exceedsFree };
}

export const FREE_ALERT = "Your projected workload exceeds the configured free allowance. Review the cost before deploying.";
