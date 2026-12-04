// The follow-up question library for the symptom interview. Each question has selectable answers (shown as
// chips), accepts free text, says why it matters, and carries scores for usefulness, safety value and burden.
// The interview picks the single most useful unanswered question (interview.ts).
import type { Question, QuestionContext } from "./types";
import { ONSET_OPTIONS, FREQUENCY_SCALE, PROGRESSION_OPTIONS } from "./types";
import { durationDays } from "../engine/entities";

const YES = /^(yes|yeah|yep|yup|i do|i have|they are|it is|definitely|often|sometimes|a bit|a little)\b|\b(yes|yeah)\b/;
const NO = /^(no|nope|nah|not really|never|none|i don'?t|i haven'?t|not that i'?ve noticed|no change)\b/;
const UNSURE = /\b(not sure|don'?t know|no idea|unsure|maybe)\b/;
const yesNo = (t: string) => (UNSURE.test(t) ? "not sure" : NO.test(t) ? "no" : YES.test(t) ? "yes" : undefined);
const pick = (t: string, map: [RegExp, string][]) => map.find(([re]) => re.test(t))?.[1];
const many = (t: string, map: [RegExp, string][]) => { const v = map.filter(([re]) => re.test(t)).map(([, s]) => s); return v.length ? v.join(", ") : undefined; };
const has = (c: QuestionContext, ...ids: string[]) => ids.some((i) => c.present.has(i));

export const QUESTIONS: Question[] = [
  { id: "onset", text: "When did you first notice this?", why: "Knowing whether it's new or long-standing changes what's most useful to look at.",
    options: [...ONSET_OPTIONS], gain: 0.85, safety: 0.4, burden: 0.1,
    parse: (t) => {
      const d = durationDays(t);
      if (d) return d.days < 28 ? ONSET_OPTIONS[0] : d.days < 90 ? ONSET_OPTIONS[1] : d.days <= 365 ? ONSET_OPTIONS[2] : ONSET_OPTIONS[3];
      return pick(t, [[/last few weeks|recently|lately|this month/, ONSET_OPTIONS[0]], [/1 to 3 months|couple of months|few months/, ONSET_OPTIONS[1]], [/3 to 12|several months|most of (this|the) year|since (spring|summer|autumn|winter|january|february|march|april|may|june|july|august|september|october|november|december)/, ONSET_OPTIONS[2]], [/over a year|years|ages|as long as i can remember/, ONSET_OPTIONS[3]]]);
    } },
  { id: "frequency", text: "How often does it happen?", why: "How often something happens helps judge how much it's affecting you.",
    options: [...FREQUENCY_SCALE], gain: 0.6, safety: 0.2, burden: 0.1,
    parse: (t) => pick(t, [[/several times a day|many times a day|all day|constantly|all the time/, "several times a day"], [/every day|daily|every night|nightly/, "daily"], [/most days|most nights/, "most days"], [/week/, "weekly"], [/occasional|now and then|sometimes|once in a while|rarely/, "occasionally"]]) },
  { id: "severity", text: "How much is it affecting you?", why: "That helps decide whether it's worth seeing someone soon.",
    options: ["Mild", "Moderate", "Bad enough to stop me doing things"], gain: 0.7, safety: 0.6, burden: 0.1,
    parse: (t) => pick(t, [[/stop(s|ping)? me|can'?t function|severe|unbearable|really bad|awful|debilitating|terrible/, "severe"], [/moderate|quite (bad|a lot)|fairly/, "moderate"], [/mild|a bit|slight|manageable|not too bad|a little/, "mild"]]) },
  { id: "progression", text: "Is it getting worse, staying the same or easing?", why: "Something that's getting worse is more important to raise soon.",
    options: [...PROGRESSION_OPTIONS], gain: 0.5, safety: 0.5, burden: 0.1,
    parse: (t) => pick(t, [[/worse|increasing|more often/, "getting worse"], [/better|easing|improving/, "getting better"], [/comes and goes|on and off|varies/, "comes and goes"], [/same|steady|no change/, "about the same"]]) },
  { id: "time-of-day", text: "Is it worse at a particular time of day?", why: "Morning tiredness after a full night's sleep can point somewhere different from tiredness that builds through the day.",
    options: ["Worse in the morning", "Worse in the evening", "Worse at night", "No pattern"], gain: 0.5, safety: 0.1, burden: 0.1,
    parse: (t) => pick(t, [[/morning|wake up|waking up/, "morning"], [/evening|afternoon|end of the day/, "evening"], [/night/, "night"], [/no pattern|all day|any time|doesn'?t matter|not really/, "no pattern"]]) },
  { id: "sleep-change", text: "Has your sleep changed?", why: "Poor sleep can cause tiredness, low mood and brain fog on its own, so it's worth knowing first.",
    options: ["Hard to fall asleep", "Waking in the night", "Waking too early", "Sleep is about the same"], gain: 0.8, safety: 0.2, burden: 0.1,
    skipIf: (c) => has(c, "sleep-onset", "night-waking", "early-waking", "insomnia", "unrefreshing-sleep"),
    parse: (t) => many(t, [[/fall(ing)? asleep|drop off|get to sleep/, "hard to fall asleep"], [/wak(e|ing) (up )?(in|during) the night|wake up at night|wake at \d|keep waking|night waking|waking in the night/, "waking in the night"], [/too early|early waking|wake (up )?early|4 ?am|5 ?am/, "waking too early"], [/same|fine|no change|sleep (is )?(ok|okay|good|well)|sleeping (fine|well)/, "about the same"]]) ?? yesNo(t) },
  { id: "night-sweats", text: "Are night sweats or hot flushes waking you up?", why: "Night sweats are a common reason for broken sleep in perimenopause, and they're treatable.",
    options: ["Yes", "No", "Not sure"], gain: 0.7, safety: 0.2, burden: 0.15,
    skipIf: (c) => has(c, "night-sweats", "hot-flushes") || c.absent.has("night-sweats"),
    parse: yesNo },
  { id: "cycle-change", text: "Have you noticed any changes in your periods?", why: "Period changes are often the first sign of perimenopause, but they can have other causes too.",
    options: ["More irregular", "Heavier", "Lighter", "They've stopped", "No change", "I don't have periods"], gain: 0.75, safety: 0.5, burden: 0.25, sensitive: true,
    skipIf: (c) => has(c, "cycle-irregularity", "skipped-periods", "heavy-bleeding", "bleeding-change", "cycle-length-change"),
    parse: (t) => many(t, [[/irregular|all over the place|unpredictable|closer together|further apart/, "more irregular"], [/heav(y|ier)|flooding|clots/, "heavier"], [/light(er)?/, "lighter"], [/stopped|no periods? (for|since)|haven'?t had a period/, "stopped"], [/no change|same|regular|normal/, "no change"], [/don'?t have (a )?periods?|hysterectomy|coil|implant|on the pill/, "no periods or on contraception"]]) ?? yesNo(t) },
  { id: "heavy-check", text: "On your heaviest days, do you need to change a pad or tampon every one to two hours?", why: "Very heavy bleeding can lower iron levels, which can cause tiredness and dizziness.",
    options: ["Yes", "No", "I don't have periods"], gain: 0.7, safety: 0.8, burden: 0.3, sensitive: true,
    skipIf: (c) => !has(c, "heavy-bleeding", "bleeding-change") && !/heav/.test(c.answers["cycle-change"] ?? ""),
    parse: (t) => (/don'?t have|no periods|stopped/.test(t) ? "no periods" : /every (hour|1|one|2|two|half)/.test(t) ? "yes" : yesNo(t)) },
  { id: "other-physical", text: "Have you noticed hair thinning, dizziness, breathlessness or feeling unusually cold?", why: "Together with tiredness, these can point to things a simple blood test can check, such as iron or thyroid levels.",
    options: ["Hair thinning", "Dizziness", "Breathlessness", "Feeling cold", "None of these"], gain: 0.75, safety: 0.6, burden: 0.15,
    skipIf: (c) => ["hair-thinning", "hair-shedding", "dizziness", "breathlessness", "feeling-cold"].filter((i) => c.present.has(i)).length >= 2,
    parse: (t) => many(t, [[/hair/, "hair thinning"], [/dizz|light ?headed|faint/, "dizziness"], [/breath/, "breathlessness"], [/cold|chilly|freezing/, "feeling cold"], [/^(none|no|nope|neither|nothing)\b|none of (these|them)/, "none"]]) },
  { id: "mood-concentration", text: "Have you noticed changes in your mood, anxiety or concentration?", why: "Mood, anxiety and concentration often change alongside physical symptoms, and they matter just as much.",
    options: ["Low mood", "Anxiety", "Hard to concentrate", "Irritable", "No changes"], gain: 0.65, safety: 0.5, burden: 0.2, sensitive: true,
    skipIf: (c) => has(c, "low-mood", "anxiety", "concentration", "brain-fog", "irritability", "mood-swings"),
    parse: (t) => many(t, [[/low|down|sad|depress|flat/, "low mood"], [/anxi|worr|nervous|on edge|panic/, "anxiety"], [/concentrat|focus|foggy|fog|forget/, "hard to concentrate"], [/irritab|snappy|short[- ]tempered|angry/, "irritable"], [/^(no|nope|none|not really)\b|no changes?/, "no changes"]]) },
  { id: "medicines", text: "Are you taking any medicines or supplements, or has anything changed recently?", why: "Some medicines can cause tiredness, sweats, palpitations or dizziness. Please don't stop anything without advice.",
    options: ["Yes", "No", "Something changed recently", "Skip"], gain: 0.5, safety: 0.5, burden: 0.35, sensitive: true,
    parse: (t) => (/changed|started|new (medicine|tablet|pill)|switched|stopped/.test(t) ? "recent change" : /\b(taking|on)\b.+|tablets?|pills?|medicine|medication|supplement|vitamin|hrt|antidepress/.test(t) && !NO.test(t) ? "yes" : yesNo(t)) },
  { id: "recent-tests", text: "Have you had any blood tests recently?", why: "If you have results, I can help you understand them. Symptoms on their own can't show a deficiency.",
    options: ["Yes", "No", "Not sure"], gain: 0.55, safety: 0.3, burden: 0.15,
    parse: (t) => (/blood test|results?|bloods|ferritin|tsh|b12|vitamin d|haemoglobin|hemoglobin/.test(t) && !NO.test(t) ? "yes" : yesNo(t)) },
  { id: "impact", text: "Which part of life is it affecting most?", why: "That helps focus on what matters most to you, and it's useful to tell a clinician.",
    options: ["Sleep", "Work", "Relationships", "Day-to-day life", "Not much"], gain: 0.45, safety: 0.3, burden: 0.15,
    parse: (t) => many(t, [[/sleep/, "sleep"], [/work|job|career/, "work"], [/relationship|partner|husband|wife|family|friends/, "relationships"], [/day[- ]to[- ]day|daily life|everything|everyday/, "day-to-day life"], [/not much|not really|a little/, "not much"]]) },
  { id: "triggers", text: "Do they seem linked to anything, such as stress, hot drinks, alcohol or meals?", why: "Noticing triggers can give you some control, and it's useful to track.",
    options: ["Stress", "Hot drinks or caffeine", "Alcohol", "Meals", "Nothing obvious"], gain: 0.4, safety: 0.1, burden: 0.1,
    parse: (t) => many(t, [[/stress|worry|anxious/, "stress"], [/coffee|tea|hot drink|caffeine/, "hot drinks or caffeine"], [/alcohol|wine|drink/, "alcohol"], [/meal|food|eating|spicy/, "meals"], [/nothing|no idea|not really|random/, "nothing obvious"]]) },
  { id: "weight-change", text: "Has your weight changed recently without you trying?", why: "Unplanned weight change is worth mentioning to a clinician, whichever direction it goes.",
    options: ["Gained weight", "Lost weight", "No change"], gain: 0.5, safety: 0.5, burden: 0.3, sensitive: true,
    skipIf: (c) => has(c, "weight-change"),
    parse: (t) => pick(t, [[/gain|put on|heavier/, "gained"], [/lost|losing|lighter|dropped/, "lost"], [/no change|same|stable|^no\b/, "no change"]]) },
  { id: "morning-stiffness", text: "Are your joints stiff for more than 30 minutes after you wake up?", why: "Long morning stiffness is something the NHS suggests getting checked by a GP.",
    options: ["Yes", "No", "Not sure"], gain: 0.6, safety: 0.6, burden: 0.1, parse: yesNo },
  { id: "joint-red-flags", text: "Are any of the painful joints hot, red or swollen, or do you feel feverish?", why: "A hot, swollen joint with a temperature needs to be seen urgently.",
    options: ["Yes", "No"], gain: 0.4, safety: 0.9, burden: 0.1, parse: yesNo },
  { id: "snoring", text: "Has anyone told you that you snore loudly or seem to stop breathing in your sleep?", why: "Sleep apnoea can cause daytime tiredness, poor concentration and morning headaches, and it's treatable.",
    options: ["Yes", "No", "I don't know"], gain: 0.55, safety: 0.5, burden: 0.15, parse: yesNo },
  { id: "palp-red-flags", text: "Do the palpitations ever come with chest pain, shortness of breath or feeling faint?", why: "Palpitations with any of these need urgent medical help.",
    options: ["Yes", "No"], gain: 0.5, safety: 1, burden: 0.1, parse: yesNo },
  { id: "urinary-burning", text: "Is there any burning or pain when you pee?", why: "That can be a sign of a urine infection, which is easy to check.",
    options: ["Yes", "No"], gain: 0.55, safety: 0.6, burden: 0.25, sensitive: true, parse: yesNo },
  { id: "dizzy-when", text: "When does the dizziness happen?", why: "Dizziness on standing, spinning dizziness and dizziness during a hot flush have different causes.",
    options: ["When I stand up", "The room spins", "During a hot flush", "At random"], gain: 0.55, safety: 0.5, burden: 0.1,
    parse: (t) => pick(t, [[/stand|get up/, "on standing"], [/spin/, "spinning"], [/flush|flash|hot/, "with hot flushes"], [/random|any time|no pattern/, "at random"]]) },
  { id: "age", text: "Would you mind telling me your age?", why: "Age changes which explanations are most likely. You can skip this.",
    options: ["Under 40", "40 to 44", "45 to 49", "50 to 54", "55 or over", "Skip"], gain: 0.7, safety: 0.3, burden: 0.3, sensitive: true,
    skipIf: (c) => c.age !== undefined,
    parse: (t) => { const m = t.match(/\b(\d{2})\b/); if (m && +m[1] >= 18 && +m[1] <= 95) return m[1]; return pick(t, [[/under 40/, "under 40"], [/40 to 44/, "40-44"], [/45 to 49/, "45-49"], [/50 to 54/, "50-54"], [/55 or over/, "55+"]]); } },
];

export const questionById = (id: string) => QUESTIONS.find((q) => q.id === id);
