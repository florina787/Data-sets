import { Activity, BookOpen, Boxes, BrainCircuit, Cloud, Cpu, Database, FlaskConical, GitCompare, HardDrive, Layers, LayoutDashboard, Route, ShieldCheck, TrendingUp, Wallet, Watch } from "lucide-react";

export interface Section { id: string; label: string; group: "Overview" | "Data & AI" | "Cloud" | "Governance"; icon: typeof Activity; blurb: string }

export const SECTIONS: Section[] = [
  { id: "overview", label: "Executive Overview", group: "Overview", icon: LayoutDashboard, blurb: "From a $0 prototype to 100,000+ users without a redesign" },
  { id: "system", label: "System Architecture", group: "Overview", icon: Boxes, blurb: "Animated device → cloud → AI architecture with clickable components" },
  { id: "stages", label: "Five Scaling Stages", group: "Overview", icon: Layers, blurb: "Stage selector and user-growth simulator from 1 to 1,000,000" },
  { id: "ingestion", label: "Data Ingestion Pipeline", group: "Data & AI", icon: Database, blurb: "Twelve-step pipeline, five data classes, interactive lineage" },
  { id: "survey", label: "Survey Intelligence", group: "Data & AI", icon: FlaskConical, blurb: "Inspect, govern, prepare and analyse a synthetic research file" },
  { id: "llm", label: "LLM Selection & Training", group: "Data & AI", icon: Cpu, blurb: "Model comparison, memory estimator, training gate, Hugging Face" },
  { id: "context", label: "Context Engineering", group: "Data & AI", icon: BrainCircuit, blurb: "Four separate inputs, one controlled context for Muse" },
  { id: "wearables", label: "Wearable Integrations", group: "Data & AI", icon: Watch, blurb: "Device chain, compatibility matrix and mock connector" },
  { id: "routing", label: "Dynamic AI Routing", group: "Data & AI", icon: Route, blurb: "Five routes with a live decision tree and cost controls" },
  { id: "gcp", label: "GCP Architecture", group: "Cloud", icon: Cloud, blurb: "Interactive Google Cloud reference architecture" },
  { id: "aws", label: "AWS Architecture", group: "Cloud", icon: Cloud, blurb: "Interactive AWS reference architecture" },
  { id: "compare", label: "GCP vs AWS", group: "Cloud", icon: GitCompare, blurb: "Side-by-side comparison and two recommendations" },
  { id: "storage", label: "Storage Calculator", group: "Cloud", icon: HardDrive, blurb: "Three data profiles; logical vs billable storage" },
  { id: "cost", label: "Cloud Cost Calculator", group: "Cloud", icon: Wallet, blurb: "Monthly GCP and AWS estimates for three scenarios" },
  { id: "security", label: "Security & Governance", group: "Governance", icon: ShieldCheck, blurb: "Fifteen controls and Canadian privacy considerations" },
  { id: "migration", label: "Migration Roadmap", group: "Governance", icon: TrendingUp, blurb: "Measured triggers and checklists per stage" },
  { id: "glossary", label: "Technical Glossary", group: "Governance", icon: BookOpen, blurb: "Terms used across the site" },
];
export const sectionById = (id: string) => SECTIONS.find((s) => s.id === id);
