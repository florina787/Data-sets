import { REVIEWED, type KnowledgeEntry } from "./types";
import { daysOf, humanDays } from "./helpers";

export const WELLBEING: KnowledgeEntry[] = [
  {
    id: "sleep", title: "Sleep", category: "sleep",
    patterns: ["sleep", "sleeping", "insomnia", "can't sleep", "cant sleep", "wake up at night", "waking at night", "waking up at 3", "waking up at night", "waking up", "keep waking", "wake up in the night", "trouble sleeping", "poor sleep", "sleepless", "awake at night"],
    short: "Adults generally need at least 7 hours of sleep a night. Sleep problems are very common, especially in perimenopause, when night sweats, anxiety and hormonal changes can all disrupt it.",
    detail: [
      "Consistent sleep and wake times, a cool, dark bedroom, and limiting caffeine after midday and alcohol in the evening help many people.",
      "If you can't sleep after about 20 minutes, getting up and doing something calm until you feel sleepy is often more helpful than lying awake.",
      "CBT for insomnia (CBT-I) is the recommended first treatment for long-term insomnia, and it also has evidence in menopause.",
      "If night sweats are what wakes you, treating them often improves sleep.",
    ],
    seeCare: ["sleep problems lasting more than a few weeks that affect daytime life", "loud snoring with pauses in breathing or gasping", "feeling very sleepy during the day, such as nodding off while driving"],
    sources: ["cdc-sleep", "nhs-insomnia", "S3"], evidence: "established", reviewed: REVIEWED, safety: "general",
    related: ["hot-flushes", "fatigue", "stress"],
    slots: { duration: 0.7, sleepHours: 0.6, otherSymptoms: 0.6 },
    suggestions: ["Could night sweats be waking me?", "What is CBT for insomnia?", "Why do I wake up at 3am?"],
    personalize: (f) => {
      const parts: string[] = [];
      const d = daysOf(f.duration);
      if (d !== undefined) parts.push(d >= 90 ? `After about ${humanDays(d)}, this counts as long-term insomnia, and it's worth asking a clinician about CBT-I.` : `It's been about ${humanDays(d)}. Short spells often settle, but if it continues past a month, it's worth getting support.`);
      if (f.otherSymptoms && /sweat|flush|hot/.test(f.otherSymptoms.value)) parts.push("Since night sweats are part of the picture, treating them could be the most effective way to improve your sleep.");
      if (f.sleepHours && Number(f.sleepHours.value) < 6) parts.push(`Around ${f.sleepHours.value} hours a night is less than adults generally need.`);
      return parts.length ? parts.join(" ") : null;
    },
  },
  {
    id: "fatigue", title: "Tiredness and fatigue", category: "sleep",
    patterns: ["tired", "tired all the time", "exhausted", "fatigue", "no energy", "low energy", "drained", "worn out", "always tired", "exhaustion", "tiredness", "so tired", "fatigued"],
    short: "Feeling tired all the time is very common and usually has more than one cause. Sleep, stress, low mood, and medical causes such as low iron or thyroid problems are the usual ones to look at.",
    detail: [
      "Heavy periods can lead to iron deficiency, which is a common, easily tested cause of tiredness.",
      "In perimenopause, disrupted sleep and night sweats often play a big part.",
      "Stress, low mood and anxiety can be as draining as physical causes.",
      "A clinician can arrange simple blood tests, such as a blood count, iron and thyroid, if tiredness is persistent.",
    ],
    seeCare: ["tiredness lasting more than a few weeks without a clear reason", "unexplained weight loss, fever or night sweats", "breathlessness, a racing heart or feeling faint"],
    sources: ["nhs-tired", "nhs-ida"], evidence: "established", reviewed: REVIEWED, safety: "see-clinician-if",
    related: ["sleep", "heavy-periods", "low-mood", "stress"],
    slots: { duration: 0.9, sleepHours: 0.7, bleedingAmount: 0.5, otherSymptoms: 0.6 },
    suggestions: ["Could heavy periods make me tired?", "How can I sleep better?", "Help me prepare for an appointment"],
    personalize: (f) => {
      const parts: string[] = [];
      const d = daysOf(f.duration);
      if (d !== undefined) parts.push(d >= 28 ? `Since it's been going on for about ${humanDays(d)}, it's worth seeing a clinician for some simple blood tests.` : `It's been about ${humanDays(d)}, which is still fairly short. Watch whether it lifts with better rest.`);
      if (f.sleepHours && Number(f.sleepHours.value) < 7) parts.push(`With around ${f.sleepHours.value} hours of sleep, short sleep is likely to be part of it.`);
      if (f.sleepHours && Number(f.sleepHours.value) >= 7) parts.push("Since you're getting a reasonable amount of sleep, it's more worth checking other causes such as iron, thyroid or mood.");
      if (f.bleedingAmount?.value === "heavy") parts.push("Your heavy periods make low iron worth checking.");
      return parts.length ? parts.join(" ") : null;
    },
  },
  {
    id: "stress", title: "Stress and anxiety", category: "emotional",
    patterns: ["stress", "stressed", "anxious", "anxiety", "worried", "worry", "panic", "on edge", "nervous", "overwhelmed", "overwhelm", "can't cope"],
    short: "Stress and anxiety are common, and changing hormones in perimenopause can make some people feel more anxious than usual.",
    detail: [
      "Slow breathing, movement, time outdoors and talking things through with someone you trust help many people in the moment.",
      "Regular sleep and less caffeine and alcohol can lower the baseline.",
      "Talking therapies such as CBT are effective for ongoing anxiety.",
    ],
    seeCare: ["anxiety that's affecting daily life most days for a few weeks", "panic attacks", "any thoughts of harming yourself"],
    sources: ["S3", "who-depression"], evidence: "established", reviewed: REVIEWED, safety: "sensitive",
    related: ["low-mood", "sleep"],
    slots: { duration: 0.5 },
    suggestions: ["Can menopause cause anxiety?", "Try a 60-second breathing exercise with me"],
  },
  {
    id: "low-mood", title: "Low mood", category: "emotional",
    patterns: ["low mood", "feeling low", "feel low", "depressed", "depression", "sad all the time", "feel sad", "feeling down", "hopeless", "no motivation", "crying", "tearful", "empty"],
    short: "Low mood is common and can be affected by stress, life events, sleep and hormonal changes, including perimenopause.",
    detail: [
      "If low mood lasts more than two weeks, or you've lost interest in things you usually enjoy, it's worth talking to a clinician. Depression is common and treatable.",
      "Connection with people you trust, daylight, movement and routine can all help, alongside professional support when needed.",
      "In perimenopause, mood changes can come with other symptoms such as poor sleep and anxiety. CBT has evidence for helping.",
    ],
    seeCare: ["low mood most days for two weeks or more", "losing interest in things you usually enjoy", "any thoughts of harming yourself or that life isn't worth living: please reach out for help straight away"],
    sources: ["who-depression", "S3"], evidence: "established", reviewed: REVIEWED, safety: "sensitive",
    related: ["stress", "sleep", "pms"],
    slots: { duration: 0.7 },
    suggestions: ["Can perimenopause affect mood?", "What helps when I feel low?"],
    personalize: (f) => { const d = daysOf(f.duration); return d !== undefined && d >= 14 ? `Since it's been around ${humanDays(d)}, please consider talking to a clinician. You deserve proper support, and it helps.` : null; },
  },
  {
    id: "bone-health", title: "Bone health, calcium and vitamin D", category: "nutrition",
    patterns: ["bone", "bones", "osteoporosis", "bone density", "calcium", "vitamin d", "osteopenia"],
    short: "Bone density falls faster around and after menopause because of lower oestrogen. Calcium, vitamin D, and weight-bearing and strength exercise all help protect bones.",
    detail: [
      "The NIH recommends 1,000 mg of calcium a day for women aged 19-50 and 1,200 mg from 51. Food sources such as dairy or fortified alternatives, tofu made with calcium, tinned fish with bones and leafy greens count.",
      "The NIH recommends 600 IU (15 micrograms) of vitamin D a day up to age 70, and 800 IU from 71. Sunlight, oily fish and fortified foods are sources. Many people need a supplement in winter.",
      "Strength training and impact exercise (walking, stairs, dancing) help maintain bone.",
      "Hormone therapy also protects bone density while it's being taken.",
    ],
    caveats: ["Supplements can interact with medicines and aren't right for everyone. A pharmacist or clinician can advise."],
    sources: ["ods-calcium", "ods-vitd", "who-activity", "S3"], evidence: "established", reviewed: REVIEWED, safety: "general",
    related: ["exercise", "nutrition", "menopause"],
    slots: { age: 0.4 },
    suggestions: ["What exercise is best for bones?", "How much calcium did I eat today?"],
    personalize: (f) => { const a = f.age ? Number(f.age.value) : undefined; return a === undefined ? null : a >= 51 ? `At ${a}, the NIH calcium target is 1,200 mg a day.` : `At ${a}, the NIH calcium target is 1,000 mg a day.`; },
  },
  {
    id: "nutrition", title: "Nutrition in midlife", category: "nutrition",
    patterns: ["nutrition", "diet", "what should i eat", "healthy eating", "eat for menopause", "menopause diet", "protein", "food for perimenopause", "weight gain", "belly fat", "diet and menopause", "menopause and diet", "soy"],
    short: "There's no special menopause diet, but a pattern rich in vegetables, fruit, whole grains, legumes, nuts and enough protein supports energy, heart and bone health, which matter more after menopause.",
    detail: [
      "Getting enough protein across the day, and doing strength exercise, helps maintain muscle, which naturally declines with age.",
      "Weight distribution often shifts towards the middle around menopause. Activity, sleep and overall eating pattern matter more than any single food.",
      "Calcium and vitamin D are important for bones.",
      "Limiting alcohol can help with flushes, sleep and long-term health.",
    ],
    caveats: ["If you have a health condition or a history of disordered eating, personalised advice from a clinician or dietitian is better than general rules."],
    sources: ["S3", "ods-calcium", "who-activity"], evidence: "established", emerging: "The effect of specific foods, such as soy, on menopause symptoms (results so far are mixed).", reviewed: REVIEWED, safety: "general",
    related: ["bone-health", "exercise"],
    slots: { goal: 0.5 },
    suggestions: ["How much protein do I need?", "What does my food log say this week?"],
  },
  {
    id: "exercise", title: "Exercise and physical activity", category: "exercise",
    patterns: ["exercise", "workout", "physical activity", "strength training", "weights", "walking", "yoga", "how much exercise", "fitness", "active"],
    short: "WHO recommends adults do at least 150-300 minutes of moderate activity a week (or 75-150 minutes of vigorous activity), plus muscle-strengthening activities on two or more days.",
    detail: [
      "Older adults are advised to include balance and strength activities on three or more days a week to help prevent falls.",
      "Strength training is particularly useful in midlife for muscle and bone.",
      "Any activity is better than none. Short sessions count, and building up gradually is fine.",
      "Exercise can also help mood and sleep.",
    ],
    caveats: ["If you have a heart condition, chest pain on exertion or other health concerns, check with a clinician before starting something strenuous."],
    sources: ["who-activity"], evidence: "established", reviewed: REVIEWED, safety: "general",
    related: ["bone-health", "sleep", "nutrition"],
    slots: { goal: 0.5 },
    suggestions: ["Make me a simple weekly plan", "What exercise is best for bones?"],
  },
];
