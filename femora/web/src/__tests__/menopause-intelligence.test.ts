import { describe, expect, it } from "vitest";
import { validateKnowledge } from "../muse/menopause/validate";
import { SYMPTOMS } from "../muse/menopause/ontology";
import { PATTERNS } from "../muse/menopause/patterns";
import { ALTERNATIVES } from "../muse/menopause/alternatives";
import { DOMAIN_LABEL } from "../muse/menopause/types";
import { detectSymptoms } from "../muse/menopause/detect";
import { addSymptoms, alternativesText, clinicianSummary, deficiencyText, escalationsFor, evidenceText, newInterview, newPatterns, nextQuestion, patternText } from "../muse/menopause/interview";
import { sourceById } from "../muse/data/sourceRegistry";

const NO_SCORES = /\d+ ?%|probability|likelihood of|sensitivity of|specificity|confidence score/i;
const SUPPLEMENT_ADVICE = /(?<!don'?t |not )\b(take|start|try) (an? )?(iron|b12|vitamin \w+|folate|magnesium|zinc)?\s?(supplements?|tablets)\b/i;
const iv = (...ids: string[]) => { const s = newInterview(0); addSymptoms(s, ids, []); return s; };

describe("menopause knowledge base", () => {
  it("passes its own validation", () => expect(validateKnowledge()).toEqual([]));
  it("covers at least 90 symptoms across every domain", () => {
    expect(SYMPTOMS.length).toBeGreaterThanOrEqual(90);
    expect(new Set(SYMPTOMS.map((s) => s.domain))).toEqual(new Set(Object.keys(DOMAIN_LABEL)));
  });
  it("gives every symptom alternative explanations, an evidence level and resolvable sources", () => {
    for (const s of SYMPTOMS) {
      expect(s.evidence, s.id).toBeTruthy();
      expect(s.sources.length, s.id).toBeGreaterThan(0);
      for (const src of s.sources) expect(sourceById(src), `${s.id} → ${src}`).toBeTruthy();
      // Bone density is a scan finding and induced menopause is itself a known cause, so neither needs other explanations.
      if (s.evidence !== "not-applicable" && !["bone-density", "induced-menopause"].includes(s.id)) expect(s.alternatives.length, s.id).toBeGreaterThan(0);
    }
  });
  it("never states probabilities or validated scores", () => {
    for (const p of PATTERNS) expect(JSON.stringify(p)).not.toMatch(NO_SCORES);
    for (const a of ALTERNATIVES) expect(JSON.stringify(a)).not.toMatch(NO_SCORES);
  });
});

describe("symptom detection", () => {
  it("finds several symptoms in plain language", () => {
    expect(detectSymptoms("I'm exhausted, my hair is thinning and I'm always cold").present).toEqual(expect.arrayContaining(["fatigue", "hair-thinning", "feeling-cold"]));
  });
  it("records negated symptoms as absent", () => {
    const d = detectSymptoms("I don't have night sweats but I'm anxious");
    expect(d.absent).toContain("night-sweats");
    expect(d.present).toContain("anxiety");
    expect(d.present).not.toContain("night-sweats");
  });
  it("doesn't treat figures of speech as symptoms", () => expect(detectSymptoms("I'm tired of my boss").present).not.toContain("fatigue"));
  it("understands Spanish and French", () => {
    expect(detectSymptoms("tengo sofocos").present).toContain("hot-flushes");
    expect(detectSymptoms("j'ai des bouffées de chaleur").present).toContain("hot-flushes");
  });
});

describe("adaptive questions", () => {
  it("never repeats a question and stops when nothing useful is left", () => {
    const s = iv("fatigue", "joint-pain", "palpitations");
    const seen = new Set<string>();
    for (let q = nextQuestion(s); q; q = nextQuestion(s)) { expect(seen.has(q.id)).toBe(false); seen.add(q.id); s.asked.push(q.id); }
    expect(seen.size).toBeGreaterThan(2);
  });
  it("doesn't ask about other physical symptoms she has already reported", () => {
    const s = iv("fatigue", "hair-thinning", "feeling-cold", "dizziness");
    for (let q = nextQuestion(s); q; q = nextQuestion(s)) { expect(q.id).not.toBe("other-physical"); s.asked.push(q.id); }
  });
  it("asks one question at a time", () => {
    const s = iv("palpitations");
    expect((nextQuestion(s)!.text.match(/\?/g) ?? []).length).toBe(1);
  });
});

describe("safety", () => {
  it("escalates palpitations with chest pain as an emergency", () => {
    expect(escalationsFor(iv("palpitations"), "palpitations with chest pain").some((e) => e.level === "emergency")).toBe(true);
  });
  it("escalates a hot swollen joint as urgent", () => {
    expect(escalationsFor(iv("joint-pain"), "my knee is hot and swollen").some((e) => e.level === "urgent")).toBe(true);
  });
  it("shows each escalation once", () => {
    const s = iv("palpitations");
    escalationsFor(s, "chest pain");
    expect(escalationsFor(s, "chest pain")).toEqual([]);
  });
});

describe("explanations and summary", () => {
  it("prefers the pattern that matches most symptoms", () => {
    expect(newPatterns(iv("dry-skin", "hair-thinning", "brittle-nails"))[0].id).toBe("skin-hair-nails");
  });
  it("describes patterns without diagnosing", () => {
    const s = iv("fatigue", "hair-thinning", "feeling-cold");
    const t = patternText(s, newPatterns(s)[0].id).text;
    expect(t).toMatch(/can only be shown by blood tests/);
    expect(t).not.toMatch(/you have|\d+ ?%/i);
  });
  it("never concludes a deficiency or recommends supplements", () => {
    const t = deficiencyText(iv("fatigue", "hair-thinning")).text;
    expect(t).toMatch(/symptoms alone can'?t show a deficiency/i);
    expect(t).not.toMatch(SUPPLEMENT_ADVICE);
    expect(t).not.toMatch(/you (are|have) (a )?(deficien|low)/i);
  });
  it("lists alternatives as possibilities and evidence by level", () => {
    const s = iv("fatigue", "brittle-nails");
    expect(alternativesText(s).text).toMatch(/not diagnoses/i);
    expect(evidenceText(s).text).toMatch(/Insufficient evidence/);
  });
  it("summarises only what she reported and says it isn't a diagnosis", () => {
    const s = newInterview(0); addSymptoms(s, ["hot-flushes", "insomnia"], ["night-sweats"]);
    const t = clinicianSummary(s, []).text;
    expect(t).toMatch(/hot flushes/i);
    expect(t).toMatch(/isn'?t a diagnosis|not a diagnosis/i);
    expect(t).not.toMatch(/palpitations|hair thinning|joint pain/i);
    expect(t).not.toMatch(/\?/);
  });
});
