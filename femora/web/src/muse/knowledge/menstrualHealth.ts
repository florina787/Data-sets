import { REVIEWED, type KnowledgeEntry } from "./types";
import { ageOf, daysOf, humanDays } from "./helpers";

export const MENSTRUAL: KnowledgeEntry[] = [
  {
    id: "irregular-periods", title: "Irregular periods", category: "menstrual",
    patterns: ["irregular period", "irregular periods", "periods irregular", "irregular cycle", "periods are all over", "late period", "period late", "missed period", "missed a period", "missed my period", "could be pregnant", "skipped period", "skipping periods", "periods have changed", "periods changing", "unpredictable period", "irregular", "skipped"],
    short: "Periods that change in timing are common and can have several causes, from stress and weight change to thyroid issues, PCOS, hormonal contraception and, from the 40s onward, perimenopause.",
    detail: [
      "A cycle is usually counted from the first day of one period to the first day of the next. For most adults it falls somewhere between 21 and 35 days, and small month-to-month differences are normal.",
      "Common reasons for change include stress, significant weight loss or gain, intense exercise, breastfeeding, starting or stopping hormonal contraception, polycystic ovary syndrome and thyroid problems.",
      "In your 40s, cycles that get shorter, longer or more variable are one of the typical early signs of perimenopause.",
      "Pregnancy is worth ruling out first if there's any chance of it.",
    ],
    seeCare: ["periods stop for three months or more (and you're not pregnant or in menopause)", "bleeding between periods or after sex", "periods closer than 21 days or further apart than 35 days, repeatedly", "very heavy bleeding or severe pain", "any bleeding after 12 months without a period"],
    sources: ["nhs-irregular", "owh-cycle", "S2"], evidence: "established", reviewed: REVIEWED, safety: "see-clinician-if",
    related: ["perimenopause", "cycle-length", "pcos", "heavy-periods"],
    slots: { duration: 0.9, age: 0.8, pregnancyPossible: 0.6, hormonalContraception: 0.4, otherSymptoms: 0.5 },
    suggestions: ["Could this be perimenopause?", "What counts as a normal cycle length?", "When should I see a doctor about irregular periods?"],
    personalize: (f) => {
      const age = ageOf(f.age), d = daysOf(f.duration);
      const parts: string[] = [];
      if (age !== undefined && age >= 40) parts.push(`At ${age}, perimenopause is one of the more likely explanations, though not the only one, so it's still worth mentioning to a clinician.`);
      else if (age !== undefined && age < 40) parts.push(`At ${age}, perimenopause is less likely, so causes like stress, thyroid changes, PCOS or contraception are usually looked at first. Periods stopping before 40 is worth checking with a clinician.`);
      if (d !== undefined) parts.push(d >= 90 ? `Since this has been going on for about ${humanDays(d)}, it's reasonable to book a routine appointment rather than wait and see.` : `It's only been about ${humanDays(d)}, so tracking the next couple of cycles will show whether this is a one-off or a pattern.`);
      if (f.pregnancyPossible?.value === "yes") parts.push("Because pregnancy is possible, a pregnancy test is a sensible first step.");
      return parts.length ? parts.join(" ") : null;
    },
  },
  {
    id: "cycle-length", title: "Normal cycle length", category: "cycle",
    patterns: ["cycle length", "normal cycle", "how long is a cycle", "how long should my cycle", "days between periods", "28 days", "28 day cycle", "short cycle", "long cycle", "cycle every", "day cycle", "days cycle", "my cycle is"],
    short: "For most adults a cycle lasts between 21 and 35 days. 28 days is an average, not a target, and the length can vary a little from month to month.",
    detail: [
      "Count from the first day of bleeding to the day before the next period starts.",
      "Bleeding usually lasts between 2 and 7 days.",
      "Cycles often become more variable in the teenage years and again in the years before menopause.",
    ],
    seeCare: ["cycles repeatedly shorter than 21 or longer than 35 days", "a sudden change that persists for several months"],
    sources: ["nhs-periods", "owh-cycle"], evidence: "established", reviewed: REVIEWED, safety: "general",
    related: ["irregular-periods", "cycle-prediction", "perimenopause"],
    slots: { cycleLength: 0.6, age: 0.4 },
    suggestions: ["How does Muse predict my next period?", "Why do cycles change in your 40s?"],
    personalize: (f) => {
      const c = f.cycleLength ? Number(f.cycleLength.value) : undefined;
      if (c === undefined) return null;
      if (c < 21) return `A ${c}-day cycle is shorter than the usual range. If it happens repeatedly, it's worth discussing with a clinician.`;
      if (c > 35) return `A ${c}-day cycle is longer than the usual range. One long cycle can happen; if it keeps happening, mention it to a clinician.`;
      return `A ${c}-day cycle is within the usual 21 to 35 day range.`;
    },
  },
  {
    id: "heavy-periods", title: "Heavy periods", category: "menstrual",
    patterns: ["heavy period", "heavy periods", "heavy bleeding", "heavy flow", "flooding", "clots", "blood clots", "soaking", "bleeding through", "changing pad", "changing tampon", "menorrhagia", "blood loss", "losing a lot of blood", "bleeding a lot", "bleeding heavily", "lots of blood", "periods are heavy", "period is heavy", "really heavy", "very heavy", "heavy"],
    short: "Periods are generally considered heavy when they disrupt daily life: for example needing to change a pad or tampon every one to two hours, passing clots larger than about 2.5 cm, or bleeding for more than 7 days.",
    detail: [
      "Heavy bleeding is common and often has no serious cause, but it can come from fibroids, polyps, endometriosis or adenomyosis, hormonal changes (including perimenopause), some medicines or bleeding disorders.",
      "Over time it can lead to iron deficiency, which can cause tiredness, shortness of breath and feeling faint.",
      "Effective treatments exist, so it's worth raising with a clinician rather than putting up with it.",
    ],
    seeCare: ["soaking through a pad or tampon every hour for several hours", "feeling dizzy, faint or short of breath", "bleeding after 12 months without a period", "heavy bleeding that's new for you"],
    sources: ["nhs-heavy", "acog-hmb", "nhs-ida"], evidence: "established", reviewed: REVIEWED, safety: "see-clinician-if",
    related: ["fatigue", "irregular-periods", "perimenopause"],
    slots: { bleedingAmount: 0.9, duration: 0.6, otherSymptoms: 0.7, age: 0.4 },
    suggestions: ["Could heavy periods make me tired?", "What can a doctor do about heavy periods?", "Help me prepare for an appointment"],
    personalize: (f) => (f.otherSymptoms && /dizz|faint|breath|tired|exhaust/.test(f.otherSymptoms.value)
      ? "Feeling tired, dizzy or short of breath alongside heavy periods can be a sign of low iron, which a simple blood test can check." : null),
  },
  {
    id: "period-pain", title: "Period pain", category: "menstrual",
    patterns: ["period pain", "cramps", "cramping", "painful period", "painful periods", "menstrual cramps", "periods hurt", "period hurts", "painful", "hurts during my period", "dysmenorrhea", "dysmenorrhoea", "pelvic pain"],
    short: "Cramping pain in the lower tummy, sometimes spreading to the back or thighs, is common during periods and is usually caused by the womb muscle contracting.",
    detail: [
      "It's often worst in the first day or two of bleeding.",
      "Heat, gentle movement and over-the-counter pain relief help many people. A pharmacist or clinician can tell you which is suitable for you.",
      "Pain that's severe, getting worse, or happens outside periods can be a sign of conditions such as endometriosis, fibroids or infection, and should be checked.",
    ],
    seeCare: ["pain that stops you doing normal activities", "pain that's getting worse over time or is new after years of easy periods", "pain with fever or unusual discharge", "sudden severe pain, especially if pregnancy is possible"],
    sources: ["nhs-pain", "who-endo"], evidence: "established", reviewed: REVIEWED, safety: "see-clinician-if",
    related: ["endometriosis", "heavy-periods"],
    slots: { severity: 0.8, duration: 0.5, timing: 0.6 },
    suggestions: ["What is endometriosis?", "When is period pain not normal?"],
    personalize: (f) => (f.severity?.value === "severe" ? "Because you describe it as severe, it's worth seeing a clinician. Pain that disrupts daily life isn't something you have to just live with." : null),
  },
  {
    id: "pms", title: "PMS and PMDD", category: "pms",
    patterns: ["pms", "premenstrual", "before my period", "pmdd", "mood before period", "irritable before", "bloating before", "breast tenderness", "tender breasts", "week before my period"],
    short: "PMS is the set of physical and emotional symptoms some people get in the one to two weeks before a period, which ease once bleeding starts.",
    detail: [
      "Common symptoms include mood swings, irritability, low mood, anxiety, bloating, breast tenderness, headaches, tiredness and trouble sleeping.",
      "Tracking symptoms against your cycle for two or three months is the most useful way to see whether they follow this pattern.",
      "Regular exercise, sleep, and reducing stress help some people. Several treatments are available if symptoms affect daily life.",
      "PMDD (premenstrual dysphoric disorder) is a more severe form where mood symptoms seriously affect daily life or relationships. It's a recognised condition and is treatable.",
    ],
    seeCare: ["symptoms that seriously affect work, relationships or daily life", "thoughts of self-harm at any point in your cycle"],
    sources: ["nhs-pms"], evidence: "established", reviewed: REVIEWED, safety: "see-clinician-if",
    related: ["low-mood", "irregular-periods", "perimenopause"],
    slots: { timing: 0.8, severity: 0.6, duration: 0.3 },
    suggestions: ["How do I track PMS symptoms?", "Can perimenopause make PMS worse?"],
  },
  {
    id: "pcos", title: "Polycystic ovary syndrome (PCOS)", category: "terminology",
    patterns: ["pcos", "polycystic", "polycystic ovary", "polycystic ovaries"],
    short: "PCOS is a common hormonal condition that can cause irregular periods, higher levels of androgens (which may show as extra hair growth or acne), and ovaries with many small follicles on a scan.",
    detail: [
      "It's usually diagnosed when someone has at least two of those three features and other causes have been ruled out.",
      "It's linked with a higher risk of type 2 diabetes, so regular checks are recommended.",
      "Treatment depends on the symptoms that matter most to you, such as cycle regularity, skin and hair, or fertility.",
    ],
    sources: ["nhs-pcos"], evidence: "established", reviewed: REVIEWED, safety: "general",
    related: ["irregular-periods"], suggestions: ["What causes irregular periods?"],
  },
  {
    id: "endometriosis", title: "Endometriosis", category: "terminology",
    patterns: ["endometriosis", "endo"],
    short: "Endometriosis is a long-term condition where tissue similar to the lining of the womb grows elsewhere, usually in the pelvis. WHO estimates it affects about 10% of women and girls of reproductive age.",
    detail: [
      "It can cause painful periods, chronic pelvic pain, pain during or after sex, pain with bowel movements or urination, tiredness and difficulty getting pregnant. Some people have no symptoms.",
      "Diagnosis often takes years. Keeping a symptom record helps clinicians.",
      "Treatment aims to manage pain and symptoms. There's no single cure.",
    ],
    sources: ["who-endo"], evidence: "established", reviewed: REVIEWED, safety: "general",
    related: ["period-pain"], suggestions: ["When is period pain not normal?", "Help me prepare for an appointment"],
  },
];
