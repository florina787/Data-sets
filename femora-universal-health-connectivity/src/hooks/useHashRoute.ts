import { useEffect, useState } from "react";
import { SECTIONS } from "../data/sections";

// Hash routes (#/costs) work under any GitHub Pages subpath with no server rewrites and no 404 tricks.
const parse = () => { const id = window.location.hash.replace(/^#\/?/, "").split(/[?/]/)[0]; return SECTIONS.some((s) => s.id === id) ? id : "overview"; };

export function useHashRoute() {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const on = () => { setRoute(parse()); window.scrollTo({ top: 0 }); };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
}
export const go = (id: string) => { window.location.hash = `/${id}`; };
