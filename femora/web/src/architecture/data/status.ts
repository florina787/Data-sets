// Status vocabulary used across the architecture showcase. Every claim on these pages carries one.
export type Status = "implemented" | "demonstration" | "backend" | "native" | "approval" | "research";
export const STATUS: Record<Status, { label: string; short: string; color: string; description: string }> = {
  implemented: { label: "Implemented", short: "Built", color: "#2f6a4a", description: "Running in the public FEMORA web app today and covered by tests." },
  demonstration: { label: "Demonstration", short: "Demo", color: "#7c5f2b", description: "Works on this page with synthetic data only. Not connected to real records." },
  backend: { label: "Backend required", short: "Backend", color: "#3b5b8c", description: "Needs a secure, authenticated server. GitHub Pages cannot host this." },
  native: { label: "Native app required", short: "Native", color: "#6b4c8a", description: "Only reachable from an iOS or Android app on the user's phone." },
  approval: { label: "External approval required", short: "Approval", color: "#a3542c", description: "Needs a vendor, network or regulator to approve FEMORA first." },
  research: { label: "Research required", short: "Research", color: "#6a6a6a", description: "Not yet verified or designed. Needs investigation before any commitment." },
};

// Integration access statuses for the vendor registry (wearables page).
export type Access = "implemented" | "designed" | "platform" | "native" | "vendor-approval" | "paid" | "backend" | "not-verified";
export const ACCESS: Record<Access, string> = {
  implemented: "Implemented and tested",
  designed: "Designed but not implemented",
  platform: "Available through a platform",
  native: "Requires native application",
  "vendor-approval": "Requires vendor approval",
  paid: "Requires paid agreement",
  backend: "Requires backend",
  "not-verified": "Not verified",
};
export const VERIFIED_ON = "2026-12-04";
