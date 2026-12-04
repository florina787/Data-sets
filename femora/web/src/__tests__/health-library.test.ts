// The general health library: 1,000+ MedlinePlus topics and the trained topic classifier.
import { loadHealthLibrary, features } from "../muse/library/healthLibrary";
import { SYMPTOM_LEXICON } from "../muse/library/symptomLexicon";
import { DEV_QUERIES } from "../muse/eval/devQueries";
import { TEST_QUERIES } from "../muse/eval/testQueries";
import { sourceById } from "../muse/data/sourceRegistry";

const score = async (set: [string, string[]][]) => {
  const lib = await loadHealthLibrary();
  let top1 = 0, top3 = 0;
  for (const [q, ok] of set) { const r = lib.classify(q, 3); if (r[0] && ok.includes(r[0].topic.t)) top1++; if (r.some((x) => ok.includes(x.topic.t))) top3++; }
  return { top1: top1 / set.length, top3: top3 / set.length };
};

describe("general health library", () => {
  it("has 1,000+ MedlinePlus topics with a summary and a MedlinePlus URL", async () => {
    const lib = await loadHealthLibrary();
    expect(lib.topics.length).toBeGreaterThanOrEqual(1000);
    for (const t of lib.topics) { expect(t.u).toMatch(/^https:\/\/medlineplus\.gov\//); expect(t.s.length).toBeGreaterThan(40); expect(t.s).not.toMatch(/<[a-z]/); }
  });
  it("lexicon titles all exist, and no evaluation query is in the training lexicon", async () => {
    const lib = await loadHealthLibrary();
    for (const [title] of SYMPTOM_LEXICON) expect(lib.byTitle.has(title), title).toBe(true);
    const train = new Set(SYMPTOM_LEXICON.flatMap(([, p]) => p.map((x) => x.toLowerCase())));
    for (const [q] of [...DEV_QUERIES, ...TEST_QUERIES]) expect(train.has(q.toLowerCase()), q).toBe(false);
    const dev = new Set(DEV_QUERIES.map(([q]) => q)); for (const [q] of TEST_QUERIES) expect(dev.has(q)).toBe(false);
    for (const [, ok] of [...DEV_QUERIES, ...TEST_QUERIES]) for (const t of ok) expect(lib.byTitle.has(t), t).toBe(true);
  });
  it("classifies the untouched test set (regression floor; measured 81% top-1, 89% top-3)", async () => {
    const r = await score(TEST_QUERIES);
    expect(r.top1).toBeGreaterThanOrEqual(0.8);
    expect(r.top3).toBeGreaterThanOrEqual(0.87);
  });
  it("classifies the development set (tuned on, so optimistic)", async () => {
    const r = await score(DEV_QUERIES);
    expect(r.top1).toBeGreaterThanOrEqual(0.92);
  });
  it("is fast and resolves MedlinePlus sources", async () => {
    const lib = await loadHealthLibrary();
    const t0 = performance.now(); for (const [q] of TEST_QUERIES) lib.classify(q); expect((performance.now() - t0) / TEST_QUERIES.length).toBeLessThan(5);
    const s = sourceById("mplus:" + lib.byTitle.get("Menopause")!.id);
    expect(s?.url).toBe("https://medlineplus.gov/menopause.html");
    expect(features("I'm 45 and can't sleep")).not.toContain("45");
  });
});
