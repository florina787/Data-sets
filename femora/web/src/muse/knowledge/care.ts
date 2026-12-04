import { REVIEWED, type KnowledgeEntry } from "./types";

export const CARE: KnowledgeEntry[] = [
  {
    id: "appointment-prep", title: "Preparing for an appointment", category: "care",
    patterns: ["prepare for appointment", "prepare for my appointment", "doctor's appointment", "doctors appointment", "gp appointment", "what should i ask", "questions to ask", "questions for my doctor", "talk to my doctor", "see a doctor", "gynaecologist", "gynecologist"],
    short: "A little preparation helps you get much more from a short appointment.",
    detail: [
      "Write down your main concern in one sentence, and when it started.",
      "Note your symptoms, how often they happen, and how they affect sleep, work and relationships.",
      "Bring dates of your last few periods, any medicines and supplements, and relevant family history.",
      "Write down two or three questions, such as: what could be causing this? What tests would help? What are my options, including non-medical ones?",
      "It's fine to ask for a longer appointment, a chaperone, or a clinician with menopause experience.",
    ],
    sources: ["S3"], evidence: "established", reviewed: REVIEWED, safety: "general",
    related: ["menopause-treatment"],
    suggestions: ["Summarise what I've told you so far", "What questions should I ask about HRT?"],
  },
  {
    id: "cycle-prediction", title: "How Muse predicts periods", category: "cycle",
    patterns: ["predict my period", "next period", "when is my period due", "when will my period", "period prediction", "how accurate is the prediction", "fertile window", "ovulation", "ovulate", "when do i ovulate", "safe days"],
    short: "Muse predicts your next period only from the period dates you log yourself, using a weighted average of your recent cycles with a range around it. With fewer than three cycles, or very variable cycles, it doesn't make a prediction.",
    detail: [
      "The range is based on how much your own cycles have varied, and the prediction is checked against your past cycles to show its typical error.",
      "Period dates alone can't tell you when you ovulate or which days are fertile. Ovulation timing varies, so Muse doesn't predict it.",
      "Period tracking is not a reliable method of contraception.",
    ],
    sources: ["owh-cycle"], evidence: "established", reviewed: REVIEWED, safety: "general",
    related: ["cycle-length", "irregular-periods"],
    suggestions: ["When is my next period due?", "What counts as a normal cycle length?"],
  },
];
