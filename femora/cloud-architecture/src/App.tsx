import { lazy, Suspense, type ComponentType } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Shell } from "./components/Navigation/Shell";
import { useHashRoute } from "./hooks/useHashRoute";
import { MotionContext, useMotionSetting } from "./hooks/useReducedMotion";
import { ErrorBoundary } from "./components/shared/ErrorBoundary";

const P = (f: () => Promise<{ default: ComponentType }>) => lazy(f);
export const PAGES: Record<string, ComponentType> = {
  overview: P(() => import("./pages/Overview")), system: P(() => import("./pages/System")), stages: P(() => import("./pages/Stages")),
  ingestion: P(() => import("./pages/Ingestion")), survey: P(() => import("./pages/Survey")), llm: P(() => import("./pages/Llm")),
  context: P(() => import("./pages/Context")), wearables: P(() => import("./pages/Wearables")), routing: P(() => import("./pages/Routing")),
  gcp: P(() => import("./pages/Gcp")), aws: P(() => import("./pages/Aws")), compare: P(() => import("./pages/Compare")),
  storage: P(() => import("./pages/Storage")), cost: P(() => import("./pages/Cost")), security: P(() => import("./pages/Security")),
  migration: P(() => import("./pages/Migration")), glossary: P(() => import("./pages/Glossary")),
};

function Loading() {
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
              <motion.div key={route} initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}><Page /></motion.div>
            </AnimatePresence>
          </Suspense>
        </ErrorBoundary>
      </Shell>
    </MotionContext.Provider>
  );
}
