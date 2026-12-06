import { Activity, BarChart3, Boxes, BrainCircuit, CalendarRange, FileText, Globe2, LayoutDashboard, Network, Presentation, Route, ShieldCheck, ShieldAlert, Sparkles, Watch, Workflow, Wallet, Server } from "lucide-react";

export interface Section { id: string; label: string; group: "Story" | "Architecture" | "Intelligence" | "Trust" | "Business"; icon: typeof Activity; blurb: string }

export const SECTIONS: Section[] = [
  { id: "overview", label: "Executive Overview", group: "Story", icon: LayoutDashboard, blurb: "Why FEMORA connects existing health data instead of rebuilding it" },
  { id: "ecosystem", label: "Ecosystem Landscape", group: "Story", icon: Globe2, blurb: "Verified integration availability and competitive landscape" },
  { id: "architecture", label: "3D Connectivity Architecture", group: "Architecture", icon: Boxes, blurb: "Interactive six-layer architecture with live data streams" },
  { id: "journey", label: "End-to-End Journey", group: "Architecture", icon: Route, blurb: "Sixteen clickable stages from Apple Watch to insight" },
  { id: "devices", label: "Wearable Integration Studio", group: "Architecture", icon: Watch, blurb: "Per-manufacturer implementation, code and limitations" },
  { id: "simulator", label: "Live Data Flow Simulator", group: "Architecture", icon: Workflow, blurb: "Watch synthetic records move through the pipeline" },
  { id: "normalization", label: "Clinical Data Normalization", group: "Architecture", icon: Network, blurb: "FHIR, LOINC, UCUM and provenance, resource by resource" },
  { id: "intelligence", label: "Women's Health Intelligence", group: "Intelligence", icon: Activity, blurb: "Baselines, cycle, hormonal, menopause, metabolic, thyroid, recovery" },
  { id: "patterns", label: "Patterns & Forecasting", group: "Intelligence", icon: BarChart3, blurb: "Associations, not causes: five interactive scenarios" },
  { id: "muse", label: "FEMORA Muse AI", group: "Intelligence", icon: BrainCircuit, blurb: "Evidence-grounded answers with a visible evidence graph" },
  { id: "experience", label: "Product Experience", group: "Intelligence", icon: Sparkles, blurb: "Dashboard, notifications, insights and monthly report" },
  { id: "security", label: "Security & Privacy", group: "Trust", icon: ShieldCheck, blurb: "Consent, OAuth, encryption, audit, revocation, Canadian privacy" },
  { id: "deployment", label: "Deployment Architecture", group: "Trust", icon: Server, blurb: "Static showcase, minimal MVP, cloud and hybrid options" },
  { id: "costs", label: "Cost & Financial Model", group: "Business", icon: Wallet, blurb: "CAD/USD scenarios, scale calculator, revenue and break-even" },
  { id: "roadmap", label: "Implementation Roadmap", group: "Business", icon: CalendarRange, blurb: "Editable six-month plan and 14-week phase view" },
  { id: "risks", label: "Risk Register", group: "Business", icon: ShieldAlert, blurb: "Probability, impact, mitigation, owner, residual risk" },
  { id: "summary", label: "Executive Summary", group: "Business", icon: FileText, blurb: "Investment options, recommendation and decisions" },
  { id: "present", label: "Leadership Presentation", group: "Business", icon: Presentation, blurb: "Fourteen-slide presentation mode" },
];
export const sectionById = (id: string) => SECTIONS.find((s) => s.id === id);
