// Plain-language explanations of medical terms. Each definition is conservative and sourced via its entry category.
export interface Term { term: string; aliases: string[]; meaning: string; sources: string[] }
export const GLOSSARY: Term[] = [
  { term: "Oestrogen (estrogen)", aliases: ["oestrogen", "estrogen"], meaning: "The main group of female sex hormones, mostly made by the ovaries before menopause. It affects the menstrual cycle, bones, skin, mood, the vagina and bladder, and temperature control.", sources: ["S3"] },
  { term: "Progesterone", aliases: ["progesterone", "progestogen"], meaning: "A hormone made after ovulation that prepares the womb lining. In hormone therapy, a progestogen protects the womb lining for people who still have a womb.", sources: ["S3"] },
  { term: "Endometrium", aliases: ["endometrium", "womb lining", "uterine lining"], meaning: "The lining of the womb, which thickens each cycle and is shed as a period.", sources: ["owh-cycle"] },
  { term: "Fibroids", aliases: ["fibroid", "fibroids"], meaning: "Non-cancerous growths of muscle in or around the womb. They're common, often cause no symptoms, but can cause heavy or painful periods.", sources: ["nhs-heavy"] },
  { term: "Vasomotor symptoms", aliases: ["vasomotor"], meaning: "The medical name for hot flushes and night sweats.", sources: ["S3"] },
  { term: "Premature ovarian insufficiency (POI)", aliases: ["poi", "premature ovarian insufficiency", "premature menopause"], meaning: "When the ovaries stop working normally before age 40. It needs assessment by a clinician because it has specific health implications and treatments.", sources: ["S3"] },
  { term: "Genitourinary syndrome of menopause", aliases: ["gsm", "genitourinary syndrome", "vaginal atrophy", "vaginal dryness"], meaning: "Changes to the vagina, vulva and bladder caused by lower oestrogen, such as dryness, discomfort during sex and urinary symptoms. It's common and treatable.", sources: ["S3"] },
  { term: "Anovulatory cycle", aliases: ["anovulatory", "anovulation"], meaning: "A cycle in which no egg is released. They become more common in the teens and in perimenopause, and can cause irregular bleeding.", sources: ["owh-cycle"] },
  { term: "Amenorrhoea", aliases: ["amenorrhea", "amenorrhoea"], meaning: "The absence of periods. It's expected in pregnancy and after menopause, but otherwise periods stopping for three months or more is worth checking.", sources: ["nhs-irregular"] },
  { term: "Ferritin", aliases: ["ferritin"], meaning: "A protein that stores iron. A blood test for ferritin shows how much iron the body has stored, and low levels are common with heavy periods.", sources: ["nhs-ida"] },
  { term: "STRAW+10", aliases: ["straw", "straw+10", "straw 10"], meaning: "A research framework that describes stages of reproductive ageing, from regular cycles through the menopause transition to postmenopause, mainly using changes in cycle length.", sources: ["S2"] },
];
