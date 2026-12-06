import "@testing-library/jest-dom/vitest";
// jsdom has no matchMedia, ResizeObserver or IntersectionObserver; components fall back gracefully with these stubs.
if (!window.matchMedia) window.matchMedia = ((q: string) => ({ matches: false, media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;
class RO { observe() {} unobserve() {} disconnect() {} }
(globalThis as unknown as { ResizeObserver: typeof RO }).ResizeObserver ??= RO;
(globalThis as unknown as { IntersectionObserver: typeof RO }).IntersectionObserver ??= RO;
window.scrollTo = () => {};
