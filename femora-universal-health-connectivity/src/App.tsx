import { lazy, Suspense, type ComponentType } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Shell } from "./components/Navigation/Shell";
import { useHashRoute } from "./hooks/useHashRoute";
import { MotionContext, useMotionSetting } from "./hooks/useReducedMotion";
import { ErrorBoundary } from "./components/shared/ErrorBoundary";

const P = (f: () => Promise<{ default: ComponentType }>) => lazy(f);
export const PAGES: Record<string, ComponentType> = {
  overview: P(() => import("./pages/ExecutiveOverview")),
  ecosystem: P(() => import("./pages/Ecosystem")),
  architecture: P(() => import("./pages/Architecture")),
  journey: P(() => import("./pages/Journey")),
  devices: P(() => import("./pages/WearableIntegrations")),
  simulator: P(() => import("./pages/DataFlow")),
  normalization: P(() => import("./pages/Normalization")),
  intelligence: P(() => import("./pages/ClinicalIntelligence")),
  patterns: P(() => import("./pages/Patterns")),
  muse: P(() => import("./pages/MuseAI")),
  experience: P(() => import("./pages/Experience")),
  security: P(() => import("./pages/Security")),
  deployment: P(() => import("./pages/Deployment")),
  costs: P(() => import("./pages/CostModel")),
  roadmap: P(() => import("./pages/Roadmap")),
  risks: P(() => import("./pages/Risks")),
  summary: P(() => import("./pages/ExecutiveSummary")),
  present: P(() => import("./pages/Leadership")),
};

export function Loading() {
  return <div role="status" aria-live="polite" className="space-y-4"><span className="sr-only">Loading section…</span><div className="skeleton h-10 w-2/3 rounded-xl" /><div className="skeleton h-5 w-1/2 rounded-lg" /><div className="grid md:grid-cols-3 gap-4 mt-8">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-40 rounded-2xl" />)}</div></div>;
}

export default function App() {
  const route = useHashRoute();
  const { reduce, setReduce } = useMotionSetting();
  const Page = PAGES[route] ?? PAGES.overview;
  return (
    <MotionContext.Provider value={reduce}>
      <Shell route={route} reduce={reduce} setReduce={setReduce}>
        <ErrorBoundary key={route}>
          <Suspense fallback={<Loading />}>
            <AnimatePresence mode="wait">
              <motion.div key={route} initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? undefined : { opacity: 0 }} transition={{ duration: 0.35 }}>
                <Page />
              </motion.div>
            </AnimatePresence>
          </Suspense>
        </ErrorBoundary>
      </Shell>
    </MotionContext.Provider>
  );
}
