// Single import point for the editable configuration in femora/config. Edit the JSON, not the UI.
import pricing from "../../../config/cloud-pricing.json";
import scaling from "../../../config/scaling-assumptions.json";

export type Status = "verified" | "estimate";
export interface Unit { value: number; status: Status; note?: string; source?: string }
export const PRICING = pricing;
export const SCALING = scaling;
export type ProfileId = keyof typeof scaling.profiles;
export const GCP = pricing.providers.gcp.units as Record<string, Unit>;
export const AWS = pricing.providers.aws.units as Record<string, Unit>;
export const AI = pricing.ai as Record<string, Unit>;
export const v = (u: Unit | undefined) => u?.value ?? 0;
