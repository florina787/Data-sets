// Every source Muse may cite. Each item is a real, public document. Content in knowledge/ refers to these ids,
// so sources can be updated without touching conversation logic. Reviewed = when this entry was last checked.
import { healthLibrary, MEDLINEPLUS_PREFIX } from "../library/healthLibrary";
export type SourceKind = "public-health" | "guideline" | "medical-org" | "peer-reviewed" | "research-study" | "support-service";
export interface Source { id: string; title: string; publisher: string; year: number; url: string; kind: SourceKind; reviewed: string }

const R = "2026-12-04";
export const SOURCES: Source[] = [
  // Ids S1-S3 kept for existing references in the app.
  { id: "S1", title: "Menopause: fact sheet", publisher: "World Health Organization", year: 2024, url: "https://www.who.int/news-room/fact-sheets/detail/menopause", kind: "public-health", reviewed: R },
  { id: "S2", title: "Executive summary of the Stages of Reproductive Aging Workshop +10 (STRAW+10)", publisher: "Harlow SD et al., J Clin Endocrinol Metab", year: 2012, url: "https://doi.org/10.1210/jc.2011-3362", kind: "peer-reviewed", reviewed: R },
  { id: "S3", title: "Menopause: identification and management (NG23)", publisher: "NICE", year: 2024, url: "https://www.nice.org.uk/guidance/ng23", kind: "guideline", reviewed: R },
  { id: "nhs-periods", title: "Periods", publisher: "NHS", year: 2023, url: "https://www.nhs.uk/conditions/periods/", kind: "public-health", reviewed: R },
  { id: "nhs-irregular", title: "Irregular periods", publisher: "NHS", year: 2026, url: "https://www.nhs.uk/conditions/irregular-periods/", kind: "public-health", reviewed: R },
  { id: "nhs-heavy", title: "Heavy periods", publisher: "NHS", year: 2024, url: "https://www.nhs.uk/conditions/heavy-periods/", kind: "public-health", reviewed: R },
  { id: "nhs-pain", title: "Period pain", publisher: "NHS", year: 2026, url: "https://www.nhs.uk/conditions/period-pain/", kind: "public-health", reviewed: R },
  { id: "nhs-pms", title: "PMS (premenstrual syndrome)", publisher: "NHS", year: 2024, url: "https://www.nhs.uk/conditions/pre-menstrual-syndrome/", kind: "public-health", reviewed: R },
  { id: "nhs-menopause", title: "Menopause", publisher: "NHS", year: 2024, url: "https://www.nhs.uk/conditions/menopause/", kind: "public-health", reviewed: R },
  { id: "nhs-pmb", title: "Postmenopausal bleeding", publisher: "NHS", year: 2026, url: "https://www.nhs.uk/conditions/post-menopausal-bleeding/", kind: "public-health", reviewed: R },
  { id: "nhs-pcos", title: "Polycystic ovary syndrome", publisher: "NHS", year: 2026, url: "https://www.nhs.uk/conditions/polycystic-ovary-syndrome-pcos/", kind: "public-health", reviewed: R },
  { id: "nhs-insomnia", title: "Insomnia", publisher: "NHS", year: 2024, url: "https://www.nhs.uk/conditions/insomnia/", kind: "public-health", reviewed: R },
  { id: "nhs-tired", title: "Tiredness and fatigue", publisher: "NHS", year: 2023, url: "https://www.nhs.uk/conditions/tiredness-and-fatigue/", kind: "public-health", reviewed: R },
  { id: "nhs-ida", title: "Iron deficiency anaemia", publisher: "NHS", year: 2024, url: "https://www.nhs.uk/conditions/iron-deficiency-anaemia/", kind: "public-health", reviewed: R },
  { id: "nhs-stroke", title: "Stroke: symptoms", publisher: "NHS", year: 2024, url: "https://www.nhs.uk/conditions/stroke/symptoms/", kind: "public-health", reviewed: R },
  { id: "nhs-ectopic", title: "Ectopic pregnancy", publisher: "NHS", year: 2022, url: "https://www.nhs.uk/conditions/ectopic-pregnancy/", kind: "public-health", reviewed: R },
  { id: "nhs-eating", title: "Eating disorders: overview", publisher: "NHS", year: 2024, url: "https://www.nhs.uk/mental-health/conditions/eating-disorders/overview/", kind: "public-health", reviewed: R },
  // Symptom ontology sources (menopause/), each URL checked on 2026-12-04.
  { id: "nhs-meno-symptoms", title: "Symptoms of menopause and perimenopause", publisher: "NHS", year: 2026, url: "https://www.nhs.uk/conditions/menopause/symptoms/", kind: "public-health", reviewed: R },
  { id: "nhs-early-menopause", title: "Early or premature menopause", publisher: "NHS", year: 2025, url: "https://www.nhs.uk/conditions/early-menopause/", kind: "public-health", reviewed: R },
  { id: "nhs-b12", title: "Vitamin B12 or folate deficiency anaemia", publisher: "NHS", year: 2023, url: "https://www.nhs.uk/conditions/vitamin-b12-or-folate-deficiency-anaemia/", kind: "public-health", reviewed: R },
  { id: "nhs-hypothyroid", title: "Underactive thyroid (hypothyroidism)", publisher: "NHS", year: 2025, url: "https://www.nhs.uk/conditions/underactive-thyroid-hypothyroidism/", kind: "public-health", reviewed: R },
  { id: "nhs-hyperthyroid", title: "Overactive thyroid (hyperthyroidism)", publisher: "NHS", year: 2023, url: "https://www.nhs.uk/conditions/overactive-thyroid-hyperthyroidism/", kind: "public-health", reviewed: R },
  { id: "nhs-vaginal-dryness", title: "Vaginal dryness", publisher: "NHS", year: 2025, url: "https://www.nhs.uk/conditions/vaginal-dryness/", kind: "public-health", reviewed: R },
  { id: "nhs-incontinence", title: "Urinary incontinence", publisher: "NHS", year: 2023, url: "https://www.nhs.uk/conditions/urinary-incontinence/", kind: "public-health", reviewed: R },
  { id: "nhs-uti", title: "Urinary tract infections (UTIs)", publisher: "NHS", year: 2025, url: "https://www.nhs.uk/conditions/urinary-tract-infections-utis/", kind: "public-health", reviewed: R },
  { id: "nhs-palpitations", title: "Heart palpitations", publisher: "NHS", year: 2026, url: "https://www.nhs.uk/conditions/heart-palpitations/", kind: "public-health", reviewed: R },
  { id: "nhs-hair-loss", title: "Hair loss", publisher: "NHS", year: 2024, url: "https://www.nhs.uk/conditions/hair-loss/", kind: "public-health", reviewed: R },
  { id: "nhs-joint-pain", title: "Joint pain", publisher: "NHS", year: 2026, url: "https://www.nhs.uk/symptoms/joint-pain/", kind: "public-health", reviewed: R },
  { id: "nhs-back-pain", title: "Back pain", publisher: "NHS", year: 2026, url: "https://www.nhs.uk/conditions/back-pain/", kind: "public-health", reviewed: R },
  { id: "nhs-night-sweats", title: "Night sweats", publisher: "NHS", year: 2023, url: "https://www.nhs.uk/symptoms/night-sweats/", kind: "public-health", reviewed: R },
  { id: "nhs-sleep-apnoea", title: "Sleep apnoea", publisher: "NHS", year: 2026, url: "https://www.nhs.uk/conditions/sleep-apnoea/", kind: "public-health", reviewed: R },
  { id: "nhs-gad", title: "Generalised anxiety disorder in adults", publisher: "NHS", year: 2024, url: "https://www.nhs.uk/mental-health/conditions/generalised-anxiety-disorder/overview/", kind: "public-health", reviewed: R },
  { id: "nhs-stress", title: "Stress", publisher: "NHS", year: 2026, url: "https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/stress/", kind: "public-health", reviewed: R },
  { id: "nhs-libido", title: "Low sex drive (loss of libido)", publisher: "NHS", year: 2026, url: "https://www.nhs.uk/conditions/loss-of-libido/", kind: "public-health", reviewed: R },
  { id: "nhs-dizziness", title: "Dizziness", publisher: "NHS", year: 2023, url: "https://www.nhs.uk/symptoms/dizziness/", kind: "public-health", reviewed: R },
  { id: "nhs-fainting", title: "Fainting", publisher: "NHS", year: 2026, url: "https://www.nhs.uk/symptoms/fainting/", kind: "public-health", reviewed: R },
  { id: "nhs-headaches", title: "Headaches", publisher: "NHS", year: 2024, url: "https://www.nhs.uk/conditions/headaches/", kind: "public-health", reviewed: R },
  { id: "nhs-t2d", title: "Type 2 diabetes", publisher: "NHS", year: 2023, url: "https://www.nhs.uk/conditions/type-2-diabetes/", kind: "public-health", reviewed: R },
  { id: "nhs-itchy-skin", title: "Itchy skin", publisher: "NHS", year: 2023, url: "https://www.nhs.uk/conditions/itchy-skin/", kind: "public-health", reviewed: R },
  { id: "nhs-nails", title: "Nail problems", publisher: "NHS", year: 2024, url: "https://www.nhs.uk/conditions/nail-problems/", kind: "public-health", reviewed: R },
  { id: "nhs-memory", title: "Memory loss (amnesia)", publisher: "NHS", year: 2023, url: "https://www.nhs.uk/conditions/memory-loss-amnesia/", kind: "public-health", reviewed: R },
  { id: "nhs-fibromyalgia", title: "Fibromyalgia", publisher: "NHS", year: 2022, url: "https://www.nhs.uk/conditions/fibromyalgia/", kind: "public-health", reviewed: R },
  { id: "nhs-pelvic-pain", title: "Pelvic pain", publisher: "NHS", year: 2025, url: "https://www.nhs.uk/conditions/pelvic-pain/", kind: "public-health", reviewed: R },
  { id: "nhs-osteoporosis", title: "Osteoporosis", publisher: "NHS", year: 2026, url: "https://www.nhs.uk/conditions/osteoporosis/", kind: "public-health", reviewed: R },
  { id: "nhs-cholesterol", title: "High cholesterol", publisher: "NHS", year: 2026, url: "https://www.nhs.uk/conditions/high-cholesterol/", kind: "public-health", reviewed: R },
  { id: "nhs-rls", title: "Restless legs syndrome", publisher: "NHS", year: 2025, url: "https://www.nhs.uk/conditions/restless-legs-syndrome/", kind: "public-health", reviewed: R },
  { id: "nhs-cough-blood", title: "Coughing up blood", publisher: "NHS", year: 2024, url: "https://www.nhs.uk/symptoms/coughing-up-blood/", kind: "public-health", reviewed: R },
  { id: "nhs-blood-urine", title: "Blood in urine", publisher: "NHS", year: 2026, url: "https://www.nhs.uk/conditions/blood-in-urine/", kind: "public-health", reviewed: R },
  { id: "nhs-rectal-bleeding", title: "Bleeding from the bottom (rectal bleeding)", publisher: "NHS", year: 2026, url: "https://www.nhs.uk/conditions/bleeding-from-the-bottom-rectal-bleeding/", kind: "public-health", reviewed: R },
  { id: "nhs-vitd", title: "Vitamin D", publisher: "NHS", year: 2020, url: "https://www.nhs.uk/conditions/vitamins-and-minerals/vitamin-d/", kind: "public-health", reviewed: R },
  { id: "owh-cycle", title: "Your menstrual cycle", publisher: "Office on Women's Health (US HHS)", year: 2021, url: "https://www.womenshealth.gov/menstrual-cycle/your-menstrual-cycle", kind: "public-health", reviewed: R },
  { id: "acog-hmb", title: "Heavy menstrual bleeding (FAQ)", publisher: "American College of Obstetricians and Gynecologists", year: 2022, url: "https://www.acog.org/womens-health/faqs/heavy-menstrual-bleeding", kind: "medical-org", reviewed: R },
  { id: "nams-ht-2022", title: "The 2022 hormone therapy position statement of The North American Menopause Society", publisher: "Menopause (journal)", year: 2022, url: "https://doi.org/10.1097/GME.0000000000002028", kind: "guideline", reviewed: R },
  { id: "nams-nonhormone-2023", title: "The 2023 nonhormone therapy position statement of The North American Menopause Society", publisher: "Menopause (journal)", year: 2023, url: "https://doi.org/10.1097/GME.0000000000002200", kind: "guideline", reviewed: R },
  { id: "who-activity", title: "WHO guidelines on physical activity and sedentary behaviour", publisher: "World Health Organization", year: 2020, url: "https://www.who.int/publications/i/item/9789240015128", kind: "guideline", reviewed: R },
  { id: "ods-calcium", title: "Calcium: fact sheet for health professionals", publisher: "NIH Office of Dietary Supplements", year: 2024, url: "https://ods.od.nih.gov/factsheets/Calcium-HealthProfessional/", kind: "public-health", reviewed: R },
  { id: "ods-vitd", title: "Vitamin D: fact sheet for health professionals", publisher: "NIH Office of Dietary Supplements", year: 2024, url: "https://ods.od.nih.gov/factsheets/VitaminD-HealthProfessional/", kind: "public-health", reviewed: R },
  { id: "cdc-sleep", title: "About sleep", publisher: "US Centers for Disease Control and Prevention", year: 2024, url: "https://www.cdc.gov/sleep/about/index.html", kind: "public-health", reviewed: R },
  { id: "who-endo", title: "Endometriosis: fact sheet", publisher: "World Health Organization", year: 2023, url: "https://www.who.int/news-room/fact-sheets/detail/endometriosis", kind: "public-health", reviewed: R },
  { id: "who-depression", title: "Depressive disorder (depression): fact sheet", publisher: "World Health Organization", year: 2023, url: "https://www.who.int/news-room/fact-sheets/detail/depression", kind: "public-health", reviewed: R },
  { id: "medline-fsh", title: "Follicle-stimulating hormone (FSH) levels test", publisher: "MedlinePlus (US National Library of Medicine)", year: 2023, url: "https://medlineplus.gov/lab-tests/follicle-stimulating-hormone-fsh-levels-test/", kind: "public-health", reviewed: R },
  { id: "swan", title: "Study of Women's Health Across the Nation (SWAN)", publisher: "SWAN study", year: 2024, url: "https://www.swanstudy.org/", kind: "research-study", reviewed: R },
  { id: "nhanes", title: "National Health and Nutrition Examination Survey", publisher: "US CDC, National Center for Health Statistics", year: 2018, url: "https://wwwn.cdc.gov/nchs/nhanes/", kind: "research-study", reviewed: R },
  { id: "findahelpline", title: "Find a Helpline: free, confidential support worldwide", publisher: "Find A Helpline", year: 2024, url: "https://findahelpline.com/", kind: "support-service", reviewed: R },
  { id: "988", title: "988 Suicide & Crisis Lifeline", publisher: "988 Lifeline (US)", year: 2024, url: "https://988lifeline.org/", kind: "support-service", reviewed: R },
  { id: "samaritans", title: "Samaritans", publisher: "Samaritans (UK & Ireland)", year: 2024, url: "https://www.samaritans.org/", kind: "support-service", reviewed: R },
];

const byId = new Map(SOURCES.map((s) => [s.id, s]));
/** Resolves registry ids, and "mplus:<id>" ids for MedlinePlus health topics once the general library has loaded. */
export const sourceById = (id: string): Source | undefined => {
  if (!id.startsWith(MEDLINEPLUS_PREFIX)) return byId.get(id);
  const lib = healthLibrary(); const t = lib?.byId.get(id.slice(MEDLINEPLUS_PREFIX.length));
  return t ? { id, title: t.t, publisher: "MedlinePlus, U.S. National Library of Medicine", year: Number(lib!.generated.slice(6, 10)) || 2026, url: t.u, kind: "public-health", reviewed: lib!.generated } : undefined;
};
