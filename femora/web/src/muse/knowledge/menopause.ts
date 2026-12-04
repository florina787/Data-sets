import { REVIEWED, type KnowledgeEntry } from "./types";
import { ageOf } from "./helpers";
import { populationContext } from "../../modules/forecast/forecast";

const pct = (x: number) => `${Math.round(x * 100)}%`;

export const MENOPAUSE: KnowledgeEntry[] = [
  {
    id: "perimenopause", title: "Perimenopause", category: "perimenopause",
    patterns: ["perimenopause", "peri menopause", "peri-menopause", "perimenopausal", "menopausal transition", "the change", "going through the change", "starting menopause", "early menopause signs", "signs of menopause", "am i in menopause", "could this be menopause", "is this menopause"],
    short: "Perimenopause is the transition before menopause, when hormone levels fluctuate and periods start to change. It usually begins in the 40s and can last several years.",
    detail: [
      "Typical early signs are changes in cycle length or flow. Hot flushes, night sweats, sleep problems, mood changes, brain fog and joint aches are also common.",
      "Symptoms vary a lot between people. Some notice very little, others find them disruptive.",
      "For people over 45 with typical symptoms, NICE advises that perimenopause can usually be recognised from symptoms alone, without blood tests.",
      "Contraception is still needed during perimenopause if you don't want to become pregnant.",
    ],
    caveats: ["Only a clinician can confirm where someone is in the transition, and other conditions such as thyroid problems can cause similar symptoms."],
    seeCare: ["symptoms that affect daily life, work or relationships", "periods stopping before age 40", "very heavy bleeding or bleeding between periods"],
    sources: ["S3", "S2", "nhs-menopause"], evidence: "established", reviewed: REVIEWED, safety: "see-clinician-if",
    related: ["menopause", "hot-flushes", "irregular-periods", "fsh-test", "menopause-treatment"],
    slots: { age: 0.9, otherSymptoms: 0.6, duration: 0.4 },
    suggestions: ["What's the difference between perimenopause and menopause?", "Do I need a blood test?", "What helps with symptoms?"],
    personalize: (f) => {
      const age = ageOf(f.age);
      if (age === undefined) return null;
      if (age < 40) return `At ${age}, perimenopause would be early. Periods stopping or changing a lot before 40 should be checked by a clinician, because it can be premature ovarian insufficiency or another cause.`;
      if (age < 45) return `At ${age}, it's possible. Perimenopause often starts in the mid-40s, and some people notice changes earlier. A clinician may suggest a blood test at this age to rule out other causes.`;
      const p = populationContext(age);
      return `At ${age}, it's very common. For context, in US survey data about ${pct(p.reached)} of women had already reached menopause by ${age}. That's a population figure, not a prediction for you.`;
    },
  },
  {
    id: "menopause", title: "Menopause", category: "menopause",
    patterns: ["menopause", "menopausal", "postmenopausal", "post menopause", "post-menopause", "no period for a year", "periods stopped", "stopped having periods", "final period", "last period ever"],
    short: "Menopause is the point when periods have stopped for 12 months in a row, not caused by something else such as pregnancy or medication. The average age is around 51.",
    detail: [
      "The years leading up to it are perimenopause; the time after is postmenopause.",
      "Menopause before 40 is called premature (premature ovarian insufficiency), and between 40 and 45 it's called early menopause. Both should be discussed with a clinician.",
      "After menopause, lower oestrogen affects bone density, so bone health, strength training and calcium and vitamin D become more important.",
      "Any vaginal bleeding after menopause should be checked by a clinician.",
    ],
    sources: ["S1", "S3", "nhs-menopause"], evidence: "established", reviewed: REVIEWED, safety: "see-clinician-if",
    related: ["perimenopause", "menopause-age-research", "postmenopausal-bleeding", "bone-health"],
    slots: { age: 0.6, periodsStopped: 0.6 },
    suggestions: ["What's the difference between perimenopause and menopause?", "What happens to bones after menopause?", "What does the research say about menopause age?"],
    personalize: (f) => {
      const age = ageOf(f.age);
      if (age === undefined) return null;
      if (age < 40) return `At ${age}, menopause would be considered premature. That's worth discussing with a clinician, because there are specific tests and treatments for it.`;
      if (age < 45) return `At ${age}, menopause would be considered early. It's worth discussing with a clinician.`;
      const p = populationContext(age);
      if (f.periodsStopped?.value === "yes") return `At ${age}, with your periods stopped, a clinician can tell you whether this counts as menopause: it's confirmed after 12 months without a period. For context, in US survey data about ${pct(p.reached)} of women had reached menopause by ${age}. That's a population figure, not a prediction for you.`;
      return `If you still have periods, even irregular ones, you haven't reached menopause yet: it's only confirmed after 12 months without a period. At ${age}, changing periods more often point to perimenopause, which a clinician can usually assess from your symptoms. For context, in US survey data about ${pct(p.reached)} of women had reached menopause by ${age}. That's a population figure, not a prediction for you.`;
    },
  },
  {
    id: "hot-flushes", title: "Hot flushes and night sweats", category: "perimenopause",
    patterns: ["hot flush", "hot flushes", "hot flash", "hot flashes", "night sweats", "sweating at night", "flushing", "vasomotor", "overheating", "feel hot", "heat", "so hot", "too hot", "flushes", "flushing", "flashes"],
    short: "Hot flushes and night sweats (vasomotor symptoms) are among the most common menopause symptoms. They're linked to changing oestrogen levels affecting the brain's temperature control.",
    detail: [
      "A flush typically brings sudden heat in the face, neck and chest, sometimes with sweating and a racing heart, and lasts a few minutes.",
      "They often continue for several years. For some people they last longer.",
      "Layered clothing, a cooler bedroom and noticing personal triggers (for some, alcohol, caffeine or spicy food) can help.",
      "Hormone therapy is the most effective treatment for flushes. Non-hormonal prescription options and cognitive behavioural therapy (CBT) also have evidence. Which suits you is a decision to make with a clinician.",
    ],
    seeCare: ["night sweats with fever, weight loss or swollen glands", "flushes that seriously disrupt sleep or work"],
    sources: ["S3", "nams-ht-2022", "nams-nonhormone-2023", "nhs-menopause"], evidence: "established", reviewed: REVIEWED, safety: "general",
    related: ["menopause-treatment", "sleep", "perimenopause"],
    slots: { frequency: 0.8, age: 0.5, duration: 0.4 },
    suggestions: ["What treatments are available?", "Why do night sweats wake me up?", "How can I sleep better?"],
    personalize: (f) => (f.frequency && /night|daily|day/.test(f.frequency.value) ? "When flushes happen every day or night, they're worth raising with a clinician, especially if they're disrupting sleep. Effective treatments exist." : null),
  },
  {
    id: "menopause-treatment", title: "Menopause treatment options", category: "menopause",
    patterns: ["hrt", "hormone therapy", "hormone replacement", "mht", "menopause treatment", "treatment for menopause", "what helps menopause", "menopause medication", "non hormonal", "non-hormonal", "cbt for menopause", "estrogen therapy", "oestrogen therapy", "treatment options", "treatments", "treatment for the flushes", "treatments for hot flushes"],
    short: "The main options are hormone therapy (HRT or MHT), non-hormonal prescription medicines, and cognitive behavioural therapy (CBT), alongside lifestyle measures. The right choice depends on your symptoms, health history and preferences.",
    detail: [
      "Hormone therapy is the most effective treatment for hot flushes and night sweats, and also helps protect bone. Its benefits and risks depend on age, timing and personal health history.",
      "For people who can't or prefer not to use hormones, several non-hormonal prescription options have good evidence for flushes.",
      "CBT has evidence for helping with flushes, sleep and low mood related to menopause.",
      "Vaginal dryness and urinary symptoms can be treated with low-dose vaginal oestrogen or moisturisers.",
    ],
    caveats: ["I can explain options, but I can't recommend starting, stopping or changing any medicine. That needs a conversation with a clinician who knows your history."],
    sources: ["S3", "nams-ht-2022", "nams-nonhormone-2023"], evidence: "established", reviewed: REVIEWED, safety: "sensitive",
    related: ["hot-flushes", "appointment-prep"],
    suggestions: ["Help me prepare for an appointment", "What questions should I ask about HRT?"],
  },
  {
    id: "postmenopausal-bleeding", title: "Bleeding after menopause", category: "menopause",
    patterns: ["postmenopausal bleeding", "post menopausal bleeding", "bleeding after menopause", "spotting after menopause", "period came back", "bleeding after a year", "bleeding after my periods stopped", "bleeding after my periods had stopped", "bleeding since my periods stopped"],
    short: "Any bleeding or spotting after 12 months without a period should be checked by a clinician, even if it's light or only happened once.",
    detail: [
      "It's often caused by something treatable, such as thinning of the vaginal or womb lining, or polyps. But it needs to be checked because it can occasionally be a sign of cancer of the womb lining, which is more treatable when found early.",
      "If you're on hormone therapy, some bleeding patterns are expected, but unexpected bleeding should still be reported.",
    ],
    sources: ["nhs-pmb", "S3"], evidence: "established", reviewed: REVIEWED, safety: "see-clinician-if",
    related: ["menopause"], suggestions: ["Help me prepare for an appointment"],
  },
  {
    id: "menopause-age-research", title: "What research says about the age of menopause", category: "research",
    patterns: ["average age of menopause", "age of menopause", "age at menopause", "when do women reach menopause", "when will i reach menopause", "when will i go through menopause", "menopause age research", "nhanes", "what does the research say", "research on menopause", "studies on menopause", "swan study"],
    short: "In FEMORA's analysis of US national survey data (NHANES 2013-2018), the median age at natural menopause was 51, which matches large international studies.",
    detail: [
      "FEMORA trained its population model on 4,640 women aged 20-64 from the CDC's National Health and Nutrition Examination Survey, including 1,221 who had reached natural menopause.",
      "These are population figures: they describe how many women of a given age had reached menopause. They can't predict when an individual will.",
      "Long-running studies such as SWAN (Study of Women's Health Across the Nation) show that symptoms and timing vary between individuals and groups.",
      "Factors such as smoking are associated with slightly earlier menopause in research, but the effect for any one person is small and uncertain.",
    ],
    caveats: ["The survey relies on self-reported answers, and women who had surgery affecting the ovaries were excluded."],
    emerging: "The relative contributions of genetics, lifestyle and ethnicity to menopause timing.",
    sources: ["nhanes", "swan", "S1"], evidence: "established", reviewed: REVIEWED, safety: "general",
    related: ["menopause", "perimenopause"],
    slots: { age: 0.5 },
    suggestions: ["What happens in perimenopause?", "How does the research model work?"],
    personalize: (f) => {
      const age = ageOf(f.age);
      if (age === undefined || age < 35 || age > 64) return null;
      const p = populationContext(age);
      return `At age ${age}, about ${pct(p.reached)} of women in the survey had reached natural menopause (95% interval ${pct(p.lo)}-${pct(p.hi)}). That describes the population, not your own timing.`;
    },
  },
  {
    id: "fsh-test", title: "FSH and hormone blood tests", category: "terminology",
    patterns: ["fsh", "fsh result", "fsh level", "my fsh", "one fsh", "blood report", "follicle stimulating", "hormone test", "blood test for menopause", "hormone levels", "test my hormones", "amh", "estradiol", "oestradiol"],
    short: "FSH (follicle-stimulating hormone) is a hormone that helps control the menstrual cycle. Its level rises as the ovaries wind down, but in perimenopause it goes up and down a lot.",
    detail: [
      "Because levels fluctuate, a single FSH test can't reliably confirm perimenopause. NICE advises against using it to diagnose menopause in women over 45 with typical symptoms.",
      "Clinicians may use it in people under 45, or under 40, where earlier menopause or other causes need to be ruled out.",
      "Hormonal contraception can affect the result.",
    ],
    sources: ["S3", "medline-fsh"], evidence: "established", reviewed: REVIEWED, safety: "general",
    related: ["perimenopause"], suggestions: ["Could this be perimenopause?"],
  },
];
