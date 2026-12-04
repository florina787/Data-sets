// Entity and symptom extraction. Pulls only what the user explicitly says; never infers health facts.
import type { SlotKey } from "./types";
import { norm } from "./text";
import { countryFrom } from "../data/crisisResources";

const NUM: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, couple: 2, "a couple of": 2, "couple of": 2, few: 3, "a few": 3, several: 4 };
const UNIT: Record<string, number> = { day: 1, week: 7, month: 30, year: 365 };
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

export const SYMPTOM_TERMS: [RegExp, string][] = [
  [/\bnight sweats?\b|\bsweating at night\b/, "night sweats"], [/\bhot (flush|flash)(es)?\b/, "hot flushes"], [/\b(dizzy|dizziness|light ?headed|faint)\b/, "dizziness"],
  [/\b(short of breath|breathless)\b/, "breathlessness"], [/\b(anxious|anxiety)\b/, "anxiety"], [/\b(low mood|depressed|feeling low|sad)\b/, "low mood"],
  [/\b(headaches?|migraines?)\b/, "headaches"], [/\b(joint (pain|aches?)|aching joints)\b/, "joint pain"], [/\b(brain fog|forgetful|can'?t concentrate)\b/, "brain fog"],
  [/\bbloat(ed|ing)\b/, "bloating"], [/\b(tired|exhausted|fatigue|no energy)\b/, "tiredness"], [/\b(insomnia|can'?t sleep|sleeping badly|poor sleep|waking (up )?at night)\b/, "poor sleep"],
  [/\b(irregular|unpredictable) (periods?|cycles?)\b/, "irregular periods"], [/\bheavy (periods?|bleeding|flow)\b/, "heavy bleeding"], [/\b(cramps|period pain|pelvic pain)\b/, "period pain"],
  [/\b(palpitations|racing heart)\b/, "palpitations"], [/\bvaginal dryness\b/, "vaginal dryness"], [/\b(irritable|irritability|mood swings)\b/, "mood swings"], [/\bweight gain|gained weight\b/, "weight gain"],
];

export interface Extraction {
  facts: Partial<Record<SlotKey, { value: string; raw: string }>>;
  hypotheticalAge?: number;   // "what about at 45?": used for this answer only, never stored
  symptoms: string[];
  yes: boolean; no: boolean;
  correction: boolean;
  brief: boolean; detailed: boolean;
}

function toNumber(w: string) { return /^\d+$/.test(w) ? Number(w) : NUM[w]; }

export function durationDays(t: string, now = new Date()): { days: number; raw: string } | undefined {
  const m = t.match(/\b(?:for|since|over|past|last|about|around|nearly|almost|been|it'?s been|for the past|for about)?\s*(\d+|a couple of|couple of|a few|few|several|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(day|week|month|year)s?\b(?!\s*(ago|old))/);
  if (m && !/\b(every|each|per|a)\s*$/.test(t.slice(0, m.index ?? 0).trim().split(" ").slice(-1)[0] ?? "")) {
    const before = t.slice(Math.max(0, (m.index ?? 0) - 7), m.index);
    if (!/(every|each|once|twice|times)\s*$/.test(before)) { const n = toNumber(m[1]); if (n) return { days: n * UNIT[m[2]], raw: m[0].trim() }; }
  }
  const since = t.match(/\bsince (last (year|month|week|summer|winter|spring|autumn|fall)|(january|february|march|april|may|june|july|august|september|october|november|december)|christmas|the summer)\b/);
  if (since) {
    const s = since[1];
    if (s === "last year") return { days: 365, raw: since[0] }; if (s === "last month") return { days: 30, raw: since[0] }; if (s === "last week") return { days: 7, raw: since[0] };
    const mi = MONTHS.indexOf(s);
    if (mi >= 0) { let diff = now.getMonth() - mi; if (diff <= 0) diff += 12; return { days: diff * 30, raw: since[0] }; }
    return { days: 180, raw: since[0] };
  }
  return undefined;
}

export function extract(raw: string): Extraction {
  const t = norm(raw);
  const facts: Extraction["facts"] = {};
  let hypotheticalAge: number | undefined;

  const firstAge = t.match(/\b(?:i'?m|i am|i turned|i'?ll be|aged?)\s+(\d{2})\b(?!\s*(day|week|month|kg|lb|mg|%|hours?|minutes?))|\b(\d{2})\s*(?:years? old|yo|y\/o)\b/);
  const age = firstAge ? Number(firstAge[1] ?? firstAge[3]) : undefined;
  const selfAt = !firstAge ? t.match(/\b(?:am i|could i be|i might be|would i be)\b.*\bat (\d{2})\b(?!\s*(day|week|month|kg|lb|mg|%|hours?))/) : null;
  if (selfAt) { const n = Number(selfAt[1]); if (n >= 12 && n <= 95) facts.age = { value: String(n), raw: selfAt[0] }; }
  if (age && age >= 12 && age <= 95) facts.age = { value: String(age), raw: firstAge![0] };
  const hyp = t.match(/\b(?:what about|how about|and|what if|what if i'?m|if i'?m|at age|by)\s+(?:at\s+|age\s+)?(\d{2})\b(?!\s*(day|week|month|kg|lb|mg|%|hours?))/);
  if (!facts.age && hyp) { const n = Number(hyp[1]); if (n >= 12 && n <= 95) hypotheticalAge = n; }

  const d = durationDays(t);
  if (d) facts.duration = { value: String(d.days), raw: d.raw };

  const f = t.match(/\b(every (single )?(day|night|morning|evening|week|month|cycle|period)|daily|nightly|weekly|monthly|(once|twice|\d+ times) (a|per) (day|night|week|month)|all the time|constantly|most (days|nights)|(a few|several|many|multiple|lots of) times (a|per|each) (day|night|week|month))\b/);
  if (f) {
    const v = /night|nightly/.test(f[0]) ? "nightly" : /day|daily|morning|evening|all the time|constantly/.test(f[0]) ? (/times (a|per|each) day|twice a day/.test(f[0]) ? "several-daily" : "daily") : /week/.test(f[0]) ? "weekly" : "monthly";
    facts.frequency = { value: v, raw: f[0] };
  }

  const sev = t.match(/\b(severe|unbearable|excruciating|agonising|agonizing|terrible|really bad|so bad|awful|debilitating|can'?t function|stops me|mild|slight|a bit|manageable|moderate|not too bad)\b/);
  if (sev) facts.severity = { value: /mild|slight|a bit|manageable|not too bad/.test(sev[0]) ? "mild" : /moderate/.test(sev[0]) ? "moderate" : "severe", raw: sev[0] };

  const bleed = t.match(/\b(heavy|soaking|flooding|clots|bleeding through|light|spotting|very light|normal flow)\b/);
  if (bleed && /\b(period|bleed|flow|pad|tampon|spotting|clots|flooding|soaking)\b/.test(t)) facts.bleedingAmount = { value: /light|spotting/.test(bleed[0]) ? "light" : /normal/.test(bleed[0]) ? "normal" : "heavy", raw: bleed[0] };

  const cadence = t.match(/\bevery (half (an )?hour|hour|30 minutes|hour or two|1-2 hours|one to two hours|two hours|2 hours)\b/);
  if (!facts.bleedingAmount && cadence) facts.bleedingAmount = { value: "heavy", raw: cadence[0] };

  const cyc = t.match(/\b(\d{2})[- ]day cycles?\b|\bevery (\d{2}) days\b|\bcycles? (?:is|are|of) (?:about |around |roughly )?(\d{2}) days\b/);
  if (cyc) facts.cycleLength = { value: cyc[1] ?? cyc[2] ?? cyc[3], raw: cyc[0] };

  const sl = t.match(/\b(\d{1,2}(?:\.\d)?)\s*(?:hours?|hrs?)\s*(?:of sleep|a night|sleep|per night|each night)\b|\bsleep(?:ing)?\s*(?:only\s*)?(?:about|around|maybe)?\s*(\d{1,2}(?:\.\d)?)\s*(?:hours?|hrs?)\b/);
  const sl2 = !sl ? t.match(/\b(?:i )?(?:get|getting|manage|only get)\s*(?:about|around|maybe|only|roughly)?\s*(\d{1,2}(?:\.\d)?)\s*(?:hours?|hrs?)\b(?!\s*(of|a|per) (week|day|exercise|work))/) : null;
  if (sl2 && Number(sl2[1]) <= 14) facts.sleepHours = { value: sl2[1], raw: sl2[0] };
  if (sl) facts.sleepHours = { value: sl[1] ?? sl[2], raw: sl[0] };

  if (/\b(could|might|may) be pregnant\b|\btrying (to get pregnant|to conceive|for a baby)\b|\bpositive (pregnancy )?test\b/.test(t)) facts.pregnancyPossible = { value: "yes", raw: "pregnancy possible" };
  if (/\b(can'?t|cannot|couldn'?t) be pregnant\b|\bnot pregnant\b|\bno (chance|way) (of being|i'?m) pregnant\b|\bnegative (pregnancy )?test\b|\bhysterectomy\b|\bnot sexually active\b/.test(t)) facts.pregnancyPossible = { value: "no", raw: "pregnancy not possible" };

  if (/\b(on the pill|contraceptive pill|mirena|hormonal (iud|coil)|(the )?implant|depo|the patch|nuvaring|mini ?pill)\b/.test(t)) facts.hormonalContraception = { value: "yes", raw: "hormonal contraception" };
  if (/\b(not on|no|don'?t use|off) (any )?(birth control|contraception|the pill|hormonal contraception)\b/.test(t)) facts.hormonalContraception = { value: "no", raw: "no hormonal contraception" };

  const stopped = t.match(/\b(haven'?t|have not|no) (had )?(a )?periods? (for|in) (a year|over a year|12 months|\d+ (months|years))\b|\bperiods? (have )?stopped\b/);
  if (stopped) facts.periodsStopped = { value: "yes", raw: stopped[0] };

  const tim = t.match(/\b(before my period|week before|during my period|after my period|mid[- ]?cycle|after sex|between periods)\b/);
  if (tim) facts.timing = { value: tim[1], raw: tim[0] };

  const goal = t.match(/\b(?:want to|i'?d like to|trying to|goal is to) (lose weight|get stronger|build strength|sleep better|have more energy|feel calmer|get fitter|protect my bones)\b/);
  if (goal) facts.goal = { value: goal[1], raw: goal[0] };

  const country = countryFrom(t);
  if (country) facts.country = { value: country, raw: country };

  const symptoms = SYMPTOM_TERMS.filter(([re]) => re.test(t)).map(([, n]) => n);
  if (symptoms.length) facts.otherSymptoms = { value: symptoms.join(", "), raw: symptoms.join(", ") };

  return {
    facts, hypotheticalAge, symptoms,
    yes: /^(yes|yeah|yep|yup|correct|right|i think so|probably|possibly|maybe|sometimes)\b/.test(t),
    no: /^(no|nope|nah|not really|never|i don'?t think so|definitely not)\b/.test(t),
    correction: /^(actually|sorry,? i meant|no,? i meant|correction|i meant|wait,|oops|let me correct)\b|\bi (said|meant) \w+,? not\b|\bnot \d+,? (i'?m|it'?s) \d+/.test(t),
    brief: /\b(brief(ly)?|short answer|keep it short|quick(ly)? answer|tl;?dr|in short|in a sentence|one line)\b/.test(t),
    detailed: /\b(in detail|tell me more|explain more|more detail|go deeper|elaborate|everything about|full explanation)\b/.test(t),
  };
}
