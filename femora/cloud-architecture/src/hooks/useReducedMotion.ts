import { createContext, useContext, useEffect, useState } from "react";

const KEY = "femora-cloud:reduce-motion";
const systemPrefers = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function useMotionSetting() {
  const [reduce, setReduce] = useState<boolean>(() => { try { const v = localStorage.getItem(KEY); return v === null ? systemPrefers() : v === "1"; } catch { return systemPrefers(); } });
  useEffect(() => {
    document.documentElement.classList.toggle("reduce-motion", reduce);
    try { localStorage.setItem(KEY, reduce ? "1" : "0"); } catch { /* storage unavailable */ }
  }, [reduce]);
  return { reduce, setReduce };
}
export const MotionContext = createContext(false);
export const useReduced = () => useContext(MotionContext);
