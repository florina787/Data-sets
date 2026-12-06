// User-growth simulation: what the architecture looks like at a given workload.
import { COMPONENTS, stageForUsers, stageIndex, type Platform } from "../data/components";
import { estimate, type CostInputs, type Provider } from "./cost";
import { profileInputs, storage } from "./storage";

export const GROWTH_STOPS = [1, 100, 1000, 10000, 100000, 1000000];

export function simulate(users: number, platform: Platform) {
  const stage = stageForUsers(users);
  const nodes = COMPONENTS.filter((c) => stageIndex(c.from) <= stageIndex(stage) && users >= Math.min(c.minUsers, users) && (platform !== "local" || c.impl.local !== "—"));
  const st = storage({ ...profileInputs("B", users), retentionMonths: 12 });
  const dau = 0.35, calls = 40;
  const reqPerDay = users * dau * calls;
  const inputs: CostInputs = { users, dauShare: dau, apiCallsPerDau: calls, payloadKb: 8, objectGb: st.objectGb + st.modelGb + st.researchGb, dbGb: st.billableDbGb, backupMultiplier: 2, modelRequestsPerDau: 3, tokensIn: 1500, tokensOut: 300, inference: "local", canadianRegion: true };
  const scenario = stage === "prototype" ? "zero" : stage === "early" || stage === "growth" ? "budget" : "production";
  const provider: Provider = platform === "aws" ? "aws" : "gcp";
  const cost = platform === "local" ? estimate("gcp", "zero", inputs) : estimate(provider, scenario, inputs);
  const routing = stage === "prototype" ? { A: 40, B: 15, C: 44, D: 0, E: 1 } : stage === "early" ? { A: 38, B: 20, C: 40, D: 1, E: 1 } : stage === "growth" ? { A: 36, B: 22, C: 37, D: 4, E: 1 } : { A: 35, B: 24, C: 34, D: 6, E: 1 };
  const warnings = [...cost.warnings];
  if (platform === "local" && users > 100) warnings.unshift("Local-only hosting cannot serve this many real users. Move to the early-launch architecture.");
  if (users >= 10000 && platform !== "local") warnings.push("At this scale, choose components from measured load (CPU, latency, connections), not from user count alone.");
  return { stage, nodes, storageGb: st.logicalGb, monthlyGrowthGb: st.monthlyGrowthGb, reqPerDay, cost, routing, warnings };
}
