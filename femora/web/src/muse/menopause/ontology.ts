// The menopause symptom ontology. Versioned (types.ts ONTOLOGY_VERSION) and validated by validate.ts.
//
// Evidence rule: a symptom is "guideline" only if the NHS page "Symptoms of menopause and perimenopause"
// (nhs-meno-symptoms, last reviewed May 2026) or another cited national source lists it. Everything else is
// "insufficient": Muse's reviewed sources do not establish a specific link, which is NOT the same as saying
// the symptom is unrelated. Emotional symptoms describe feelings; they are never a mental-health diagnosis.
// Multilingual synonyms (Spanish, French) are everyday phrases for detection; they need native-speaker review.
import type { Domain, EscalationRule, EvidenceLevel, ImpactArea, Stage, Symptom } from "./types";
import { ONTOLOGY_REVIEWED } from "./types";

const NHS = "nhs-meno-symptoms";
const LISTED = "Listed by the NHS as a symptom of perimenopause and menopause.";
const NOT_LISTED = "Not specifically listed in Muse's reviewed menopause sources. It's still real and worth discussing, and other causes are common.";

interface Opts {
  es?: string[]; fr?: string[]; ev?: EvidenceLevel; note?: string; src?: string[]; alt?: string[]; assoc?: string[]; q?: string[];
  impacts?: ImpactArea[]; esc?: EscalationRule[]; stage?: Stage[]; ctx?: string;
}
const DEFAULT_Q: Record<Domain, string[]> = {
  vasomotor: ["frequency", "sleep-change", "triggers", "severity", "onset", "age"],
  emotional: ["onset", "sleep-change", "impact", "cycle-change", "severity", "age"],
  cognitive: ["sleep-change", "onset", "mood-concentration", "cycle-change", "progression", "age"],
  sleep: ["night-sweats", "onset", "frequency", "snoring", "mood-concentration", "age"],
  musculoskeletal: ["onset", "morning-stiffness", "joint-red-flags", "sleep-change", "impact", "age"],
  energy: ["onset", "sleep-change", "time-of-day", "other-physical", "cycle-change", "mood-concentration", "medicines", "recent-tests", "age"],
  "skin-hair-nails": ["onset", "other-physical", "cycle-change", "medicines", "recent-tests", "age"],
  genitourinary: ["onset", "urinary-burning", "severity", "impact", "age"],
  metabolic: ["onset", "weight-change", "sleep-change", "recent-tests", "age"],
  menstrual: ["onset", "heavy-check", "other-physical", "age", "medicines"],
};
const DEFAULT_IMPACT: Record<Domain, ImpactArea[]> = {
  vasomotor: ["sleep", "work", "daily-life"], emotional: ["mood", "relationships", "work", "daily-life"], cognitive: ["work", "daily-life"],
  sleep: ["sleep", "work", "mood"], musculoskeletal: ["exercise", "sleep", "daily-life"], energy: ["work", "exercise", "daily-life"],
  "skin-hair-nails": ["mood", "daily-life"], genitourinary: ["relationships", "sleep", "daily-life"], metabolic: ["mood", "daily-life"], menstrual: ["daily-life", "work"],
};

const sym = (id: string, name: string, domain: Domain, synonyms: string[], explanation: string, o: Opts = {}): Symptom => ({
  id, name, domain, synonyms, explanation,
  multilingual: { es: o.es ?? [], fr: o.fr ?? [] },
  stage: o.stage ?? ["perimenopause", "menopause", "postmenopause"],
  stageContext: o.ctx ?? ((o.ev ?? "guideline") === "guideline" ? "Can start in perimenopause and, for some women, continue after menopause." : "Can happen at any stage of life."),
  associated: o.assoc ?? [], alternatives: o.alt ?? [], questions: o.q ?? DEFAULT_Q[domain], impacts: o.impacts ?? DEFAULT_IMPACT[domain],
  evidence: o.ev ?? "guideline", evidenceNote: o.note ?? ((o.ev ?? "guideline") === "guideline" ? LISTED : NOT_LISTED),
  sources: o.src ?? [NHS], escalation: o.esc ?? [], notADiagnosis: domain === "emotional" || undefined, reviewed: ONTOLOGY_REVIEWED,
});
const ANY = "Can happen at any stage of life, including around menopause.";

// Escalation rules shared by several symptoms (each from its cited page).
const PALP_EMERGENCY: EscalationRule = { when: /\b(chest pain|short(ness)? of breath|can'?t breathe|breathless|faint(ed|ing)?|passed out|blacked out)\b/, level: "emergency", source: "nhs-palpitations",
  advice: "Palpitations that don't go away, or that come with chest pain, shortness of breath or fainting, need emergency help now: call your local emergency number." };
const STROKE_SIGNS: EscalationRule = { when: /\b(face (is )?(droop|drooping|numb)|arm (is )?(weak|numb)|slurred|can'?t speak|double vision|one side (of my body )?(is )?(weak|numb))\b/, level: "emergency", source: "nhs-stroke",
  advice: "Dizziness with numbness or weakness in the face, arm or leg, slurred speech or vision changes can be a stroke: call your local emergency number now." };
const JOINT_URGENT: EscalationRule = { when: /\b(hot|red|swollen)\b.*\b(joint|knee|ankle|wrist|toe)\b|\b(joint|knee|ankle|wrist|toe)\b.*\b(hot|red|swollen)\b|\b(high temperature|fever(ish)?|shivery)\b/, level: "urgent", source: "nhs-joint-pain",
  advice: "A joint that is hot and swollen, or joint pain with a high temperature or feeling shivery, needs an urgent same-day appointment." };
const STIFF_GP: EscalationRule = { when: /\b(more than (30|thirty) minutes|over half an hour|for (an )?hours?|all morning)\b/, level: "see-gp", source: "nhs-joint-pain",
  advice: "Joints that stay stiff for more than 30 minutes after waking are worth getting checked by a GP." };
const SWEATS_GP: EscalationRule = { when: /\b(losing weight|lost weight|weight loss|high temperature|fever|cough|diarrhoea|diarrhea)\b/, level: "see-gp", source: "nhs-night-sweats",
  advice: "Night sweats with weight loss you can't explain, a high temperature, a cough or diarrhoea should be checked by a GP." };
const HEAVY_URGENT: EscalationRule = { when: /\b(every hour|soaking through|dizzy|faint|short of breath|breathless)\b/, level: "urgent", source: "nhs-heavy",
  advice: "Soaking through a pad or tampon every hour, or heavy bleeding with dizziness, faintness or breathlessness, needs urgent medical advice today." };
const BLEED_GP: EscalationRule = { when: /\b(heavier|more than (before|usual)|bleeding more|between periods|after sex)\b/, level: "see-gp", source: NHS,
  advice: "The NHS advises contacting a GP if your bleeding pattern has changed and you're bleeding more than before." };
const MOOD_GP: EscalationRule = { when: /\b(every day|most days|all the time)\b.*\b(weeks?|months?)\b|\b(two|2|several|few) weeks\b/, level: "see-gp", source: "who-depression",
  advice: "Feeling this way most of the day, nearly every day, for two weeks or more is worth talking to a GP about. Help works, and you don't have to wait until it's worse." };
const UTI_URGENT: EscalationRule = { when: /\b(blood in (my )?(pee|urine|wee)|high temperature|fever|shiver(y|ing)|pain in (my )?(back|side))\b/, level: "urgent", source: "nhs-uti",
  advice: "Urinary symptoms with a high temperature, shivering, pain in your back or side, or blood in your pee need an urgent appointment." };
const MEMORY_GP: EscalationRule = { when: /\b(getting worse|others (have )?noticed|got lost|lost my way|confus(ed|ion)|family (has|have) noticed)\b/, level: "see-gp", source: "nhs-memory",
  advice: "Memory problems that are getting worse, or that other people have noticed, are worth discussing with a GP; it helps to bring someone who knows you well." };
const HEADACHE_EMERGENCY: EscalationRule = { when: /\b(worst headache|sudden (and )?severe|thunderclap|stiff neck|confus(ed|ion)|after (a )?(fall|hitting my head|head injury))\b/, level: "emergency", source: "nhs-headaches",
  advice: "A sudden, very severe headache, or a headache with a stiff neck, confusion or after a head injury, needs emergency help now." };
const PELVIC_URGENT: EscalationRule = { when: /\b(sudden|severe|unbearable|fever|high temperature)\b/, level: "urgent", source: "nhs-pelvic-pain",
  advice: "Sudden or severe pelvic pain, or pelvic pain with a high temperature, needs urgent medical advice." };
const FAINT_GP: EscalationRule = { when: /\b(faint(ed)?|passed out|blacked out|collaps(ed|ing))\b/, level: "see-gp", source: "nhs-fainting",
  advice: "Fainting should be checked by a GP, and urgently if it happened during exercise, with chest pain or palpitations, or without warning." };

export const SYMPTOMS: Symptom[] = [
  // A. Vasomotor
  sym("hot-flushes", "Hot flushes", "vasomotor", ["hot flush", "hot flushes", "hot flash", "hot flashes", "flushing", "flushes", "flashes", "sudden heat", "burning up", "power surge"],
    "A sudden feeling of heat in the face, neck and chest, sometimes with sweating, a fast heartbeat or feeling anxious. It usually lasts a few minutes.",
    { es: ["sofocos", "bochornos"], fr: ["bouffées de chaleur"], assoc: ["night-sweats", "palpitations", "anxiety", "dizziness", "sleep-onset"], alt: ["overactive-thyroid", "medicines", "alcohol-caffeine"] }),
  sym("night-sweats", "Night sweats", "vasomotor", ["night sweats", "night sweat", "sweating at night", "wake up soaked", "wake up drenched", "soaked sheets", "sweaty at night", "drenched in sweat"],
    "Hot flushes that happen at night, often with heavy sweating that can wake you.",
    { es: ["sudores nocturnos"], fr: ["sueurs nocturnes"], src: [NHS, "nhs-night-sweats"], assoc: ["hot-flushes", "night-waking", "fatigue"], alt: ["medicines", "low-blood-sugar", "alcohol-caffeine", "infection", "depression-anxiety"], esc: [SWEATS_GP], q: ["frequency", "sleep-change", "triggers", "severity", "onset", "age"] }),
  sym("sudden-warmth", "Sudden feelings of warmth", "vasomotor", ["suddenly feel hot", "sudden warmth", "waves of heat", "heat rushes", "feel hot out of nowhere"],
    "Short waves of warmth that come on suddenly. This is how many hot flushes start.", { es: ["oleadas de calor"], fr: ["vagues de chaleur"], assoc: ["hot-flushes"], alt: ["overactive-thyroid", "medicines", "alcohol-caffeine"] }),
  sym("chills-after-flush", "Chills after a hot flush", "vasomotor", ["chills after", "cold after a flush", "shivery after", "freezing after the heat"],
    "Feeling cold or shivery as a hot flush passes. The NHS describes hot flushes as feeling suddenly very hot or cold.", { es: ["escalofríos después del sofoco"], fr: ["frissons après une bouffée"], assoc: ["hot-flushes"], alt: ["infection", "medicines"] }),
  sym("heat-intolerance", "Temperature sensitivity", "vasomotor", ["can't stand the heat", "always too hot", "overheating", "temperature sensitive", "can't regulate my temperature"],
    "Finding it harder to feel comfortable as the temperature changes.", { ev: "insufficient", alt: ["overactive-thyroid", "medicines"], es: ["intolerancia al calor"], fr: ["intolérance à la chaleur"], ctx: ANY }),
  sym("sleep-flushes", "Hot flushes during sleep", "vasomotor", ["flushes at night", "hot at night", "too hot to sleep", "waking up hot"],
    "Hot flushes that happen during sleep; the NHS calls these night sweats.", { es: ["calor por la noche"], fr: ["chaleur la nuit"], assoc: ["night-sweats", "night-waking"], alt: ["infection", "medicines", "alcohol-caffeine", "low-blood-sugar"] }),
  sym("triggered-flushes", "Flushes linked to stress or meals", "vasomotor", ["flushes when stressed", "flushes after eating", "flushes after coffee", "flushes after wine", "hot after spicy food"],
    "Hot flushes that seem to follow stress, hot drinks, alcohol or meals.", { ev: "insufficient", note: "Common triggers are widely reported, but Muse's reviewed sources don't grade this evidence. Tracking your own triggers is the best guide.", es: ["sofocos por estrés"], fr: ["bouffées après les repas"], assoc: ["hot-flushes"], alt: ["alcohol-caffeine"] }),

  // B. Emotional and psychological (descriptions, never diagnoses)
  sym("anxiety", "Anxiety", "emotional", ["anxious", "anxiety", "on edge", "nervous all the time", "worrying all the time", "can't stop worrying", "jittery", "uneasy"],
    "Feeling worried, tense or on edge more than usual.", { es: ["ansiedad", "ansiosa"], fr: ["anxiété", "anxieuse"], src: [NHS, "nhs-gad"], assoc: ["night-waking", "palpitations", "hot-flushes", "irritability"], alt: ["depression-anxiety", "overactive-thyroid", "alcohol-caffeine", "stress-life-load"], esc: [MOOD_GP] }),
  sym("irritability", "Irritability", "emotional", ["irritable", "irritability", "snappy", "short tempered", "short-tempered", "snap at everyone", "lose my temper", "everything annoys me"],
    "Getting annoyed or frustrated more easily than usual.", { es: ["irritable", "irritabilidad"], fr: ["irritable", "irritabilité"], note: "The NHS lists mood swings and notes that poor sleep can make you irritable.", assoc: ["mood-swings", "sleep-onset", "night-waking"], alt: ["stress-life-load", "overactive-thyroid", "depression-anxiety"] }),
  sym("mood-swings", "Mood fluctuations", "emotional", ["mood swings", "moody", "up and down", "emotional rollercoaster", "my moods are all over the place"],
    "Moods that change more quickly or more strongly than usual.", { es: ["cambios de humor"], fr: ["sautes d'humeur"], assoc: ["irritability", "low-mood", "anxiety"], alt: ["depression-anxiety", "stress-life-load", "sleep-apnoea"] }),
  sym("low-mood", "Low mood", "emotional", ["low mood", "feeling low", "feel low", "mood is low", "mood has been low", "mood is so low", "feeling down", "feel down", "depressed", "sad all the time", "feel flat", "feeling flat", "blue"],
    "Feeling sad, flat or down for much of the time.", { es: ["ánimo bajo", "deprimida", "triste"], fr: ["moral bas", "déprimée", "triste"], src: [NHS, "who-depression"], assoc: ["loss-of-interest", "fatigue", "sleep-onset", "anxiety"], alt: ["depression-anxiety", "underactive-thyroid", "b12-folate", "stress-life-load"], esc: [MOOD_GP] }),
  sym("emotional-sensitivity", "Emotional sensitivity", "emotional", ["over sensitive", "oversensitive", "take things to heart", "easily hurt", "feelings get hurt easily", "very emotional"],
    "Reacting more strongly to things that wouldn't usually bother you.", { ev: "insufficient", es: ["sensibilidad emocional"], fr: ["hypersensibilité émotionnelle"], assoc: ["mood-swings", "tearfulness"], alt: ["stress-life-load", "depression-anxiety"] }),
  sym("tearfulness", "Unexpected crying", "emotional", ["crying for no reason", "tearful", "cry all the time", "burst into tears", "can't stop crying", "crying a lot"],
    "Crying more easily or more often, sometimes without a clear reason.", { ev: "insufficient", note: "The NHS lists mood changes, but not crying specifically. It's worth mentioning to a GP, especially with low mood.", es: ["llorar sin motivo"], fr: ["pleurer sans raison"], assoc: ["low-mood", "mood-swings"], alt: ["depression-anxiety", "stress-life-load"], esc: [MOOD_GP] }),
  sym("reduced-motivation", "Reduced motivation", "emotional", ["no motivation", "can't be bothered", "unmotivated", "lost my drive", "lost my get up and go"],
    "Finding it hard to start or care about things you'd normally do.", { ev: "insufficient", es: ["sin motivación"], fr: ["manque de motivation"], assoc: ["low-mood", "fatigue"], alt: ["depression-anxiety", "underactive-thyroid", "iron-deficiency"] }),
  sym("loss-of-confidence", "Loss of confidence", "emotional", ["lost my confidence", "no confidence", "doubt myself", "don't feel like myself", "feel useless"],
    "Feeling less sure of yourself than you used to.", { ev: "insufficient", es: ["pérdida de confianza"], fr: ["perte de confiance"], assoc: ["brain-fog", "low-mood", "decision-confidence"], alt: ["stress-life-load", "depression-anxiety"] }),
  sym("overwhelmed", "Feeling overwhelmed", "emotional", ["overwhelmed", "too much to cope with", "everything feels too much", "drowning", "at the end of my tether", "burnt out", "burned out"],
    "Feeling that ordinary demands have become too much.", { ev: "insufficient", es: ["agobiada", "abrumada"], fr: ["dépassée", "submergée"], src: [NHS, "nhs-stress"], assoc: ["anxiety", "fatigue", "coping-difficulty"], alt: ["stress-life-load", "depression-anxiety"] }),
  sym("stress-sensitivity", "Increased sensitivity to stress", "emotional", ["stress gets to me more", "can't handle stress", "little things stress me", "more stressed than usual"],
    "Small pressures feeling bigger than they used to.", { ev: "insufficient", es: ["más sensible al estrés"], fr: ["plus sensible au stress"], src: [NHS, "nhs-stress"], assoc: ["anxiety", "irritability"], alt: ["stress-life-load", "overactive-thyroid"] }),
  sym("panic-episodes", "Panic-like episodes", "emotional", ["panic attack", "panic attacks", "sudden panic", "feel like i'm going to die", "sudden fear"],
    "Sudden waves of intense fear, often with a racing heart or breathlessness.", { ev: "insufficient", note: "The NHS notes hot flushes can cause anxiety and palpitations. Panic attacks also happen for many other reasons.", es: ["ataques de pánico"], fr: ["crises de panique"], src: [NHS, "nhs-gad"], assoc: ["palpitations", "anxiety", "hot-flushes"], alt: ["depression-anxiety", "heart-rhythm", "overactive-thyroid"], esc: [PALP_EMERGENCY] }),
  sym("loneliness", "Loneliness", "emotional", ["lonely", "loneliness", "isolated", "on my own", "no one to talk to", "nobody understands"],
    "Feeling alone or disconnected, even when people are around.", { ev: "insufficient", note: "Not a menopause symptom in the reviewed sources, but common and important. Talking helps.", es: ["soledad", "sola"], fr: ["solitude", "seule"], src: [NHS], assoc: ["low-mood"], alt: ["stress-life-load", "depression-anxiety"], ctx: ANY }),
  sym("resilience-change", "Changes in emotional resilience", "emotional", ["can't bounce back", "less resilient", "can't cope like i used to", "things knock me more"],
    "Finding it harder to recover from setbacks than you used to.", { ev: "insufficient", es: ["menos resiliencia"], fr: ["moins de résilience"], assoc: ["overwhelmed", "low-mood"], alt: ["stress-life-load", "depression-anxiety"] }),
  sym("loss-of-interest", "Loss of interest", "emotional", ["lost interest", "no interest in anything", "don't care about anything", "nothing interests me"],
    "No longer feeling interested in things that used to matter to you.", { ev: "insufficient", note: "Loss of interest is a key sign to discuss with a GP, as it can be part of depression.", es: ["pérdida de interés"], fr: ["perte d'intérêt"], src: [NHS, "who-depression"], assoc: ["low-mood", "reduced-enjoyment"], alt: ["depression-anxiety"], esc: [MOOD_GP] }),
  sym("reduced-enjoyment", "Reduced enjoyment", "emotional", ["don't enjoy anything", "nothing makes me happy", "no joy", "can't enjoy things"],
    "Things that used to bring pleasure don't any more.", { ev: "insufficient", es: ["no disfruto nada"], fr: ["plus de plaisir"], src: [NHS, "who-depression"], assoc: ["loss-of-interest", "low-mood"], alt: ["depression-anxiety"], esc: [MOOD_GP] }),
  sym("coping-difficulty", "Difficulty coping with ordinary demands", "emotional", ["can't cope", "struggling to cope", "can't keep up", "everyday things feel hard"],
    "Day-to-day tasks feeling harder to manage than usual.", { ev: "insufficient", es: ["no puedo con todo"], fr: ["du mal à faire face"], assoc: ["overwhelmed", "fatigue", "brain-fog"], alt: ["stress-life-load", "depression-anxiety"] }),

  // C. Cognitive
  sym("brain-fog", "Brain fog", "cognitive", ["brain fog", "foggy brain", "foggy", "fuzzy headed", "muddled", "can't think straight", "cloudy thinking", "head feels fuzzy"],
    "Thinking feels slower or less clear, as if through fog.", { es: ["niebla mental"], fr: ["brouillard cérébral"], note: "The NHS lists problems with memory or concentration (brain fog), which may feel worse with poor sleep.", assoc: ["forgetfulness", "concentration", "night-waking", "fatigue"], alt: ["memory-causes", "underactive-thyroid", "b12-folate", "sleep-apnoea", "depression-anxiety"], esc: [MEMORY_GP] }),
  sym("word-finding", "Word-finding difficulty", "cognitive", ["can't find the right word", "lose my words", "forgetting words", "word on the tip of my tongue", "mixing up words"],
    "Struggling to find a familiar word in the middle of a sentence.", { es: ["no encuentro las palabras"], fr: ["chercher ses mots"], note: "The NHS lists problems with memory; word-finding is a commonly described form of this.", assoc: ["brain-fog", "forgetfulness"], alt: ["memory-causes", "b12-folate"], esc: [MEMORY_GP] }),
  sym("forgetfulness", "Forgetfulness", "cognitive", ["forgetful", "forgetting things", "memory is terrible", "can't remember", "memory problems", "poor memory", "losing my keys"],
    "Forgetting things like names, appointments or why you walked into a room.", { es: ["olvidos", "mala memoria"], fr: ["oublis", "trous de mémoire"], src: [NHS, "nhs-memory"], assoc: ["brain-fog", "concentration"], alt: ["memory-causes", "b12-folate", "underactive-thyroid", "depression-anxiety"], esc: [MEMORY_GP] }),
  sym("concentration", "Reduced concentration", "cognitive", ["can't concentrate", "can't focus", "poor concentration", "hard to focus", "lose focus", "concentration is bad"],
    "Finding it harder to keep your attention on one thing.", { es: ["falta de concentración"], fr: ["difficultés de concentration"], assoc: ["brain-fog", "fatigue", "night-waking"], alt: ["sleep-apnoea", "underactive-thyroid", "depression-anxiety", "memory-causes"] }),
  sym("multitasking", "Difficulty multitasking", "cognitive", ["can't multitask", "juggling things is hard", "can't do two things at once"],
    "Finding it harder to juggle several things at once.", { ev: "insufficient", es: ["no puedo hacer varias cosas a la vez"], fr: ["difficile de faire plusieurs choses"], assoc: ["concentration", "brain-fog"], alt: ["stress-life-load", "memory-causes"] }),
  sym("mental-fatigue", "Mental fatigue", "cognitive", ["mentally exhausted", "mentally drained", "brain is tired", "mentally tired"],
    "Feeling mentally drained, even without much physical effort.", { ev: "insufficient", es: ["agotamiento mental"], fr: ["fatigue mentale"], assoc: ["fatigue", "brain-fog"], alt: ["stress-life-load", "sleep-apnoea", "depression-anxiety"] }),
  sym("slow-processing", "Slower thinking", "cognitive", ["thinking is slow", "slow thinking", "take longer to understand", "slow to process"],
    "Taking longer to take in or respond to information.", { ev: "insufficient", es: ["pensamiento lento"], fr: ["pensée ralentie"], assoc: ["brain-fog"], alt: ["underactive-thyroid", "b12-folate", "memory-causes"] }),
  sym("decision-confidence", "Less confidence in decisions", "cognitive", ["can't make decisions", "second guess myself", "indecisive"],
    "Doubting decisions you'd normally make easily.", { ev: "insufficient", es: ["indecisa"], fr: ["indécise"], assoc: ["loss-of-confidence", "brain-fog"], alt: ["depression-anxiety", "stress-life-load"] }),
  sym("sleep-related-cognition", "Thinking affected by poor sleep", "cognitive", ["foggy after bad nights", "can't think after a bad night", "tired and foggy"],
    "Concentration and memory that are worse after poor nights.", { es: ["niebla tras dormir mal"], fr: ["brouillard après une mauvaise nuit"], note: "The NHS notes memory and concentration problems may feel worse with sleep problems.", assoc: ["brain-fog", "night-waking"], alt: ["sleep-apnoea"] }),

  // D. Sleep
  sym("sleep-onset", "Difficulty falling asleep", "sleep", ["can't fall asleep", "can't get to sleep", "hard to fall asleep", "lie awake", "can't drop off", "takes hours to fall asleep"],
    "Lying awake for a long time before you fall asleep.", { es: ["no puedo dormirme"], fr: ["du mal à m'endormir"], src: [NHS, "nhs-insomnia"], assoc: ["anxiety", "night-waking"], alt: ["depression-anxiety", "alcohol-caffeine", "restless-legs", "overactive-thyroid"] }),
  sym("night-waking", "Waking during the night", "sleep", ["wake up at night", "waking up at night", "waking at night", "wake in the night", "keep waking up", "wake up several times", "broken sleep", "waking in the night", "wake up in the night", "waking up in the night", "wake during the night", "wake at night", "up in the night"],
    "Waking up during the night and sometimes struggling to get back to sleep.", { es: ["me despierto por la noche"], fr: ["je me réveille la nuit"], src: [NHS, "nhs-insomnia"], assoc: ["night-sweats", "anxiety", "urinary-frequency"], alt: ["sleep-apnoea", "alcohol-caffeine", "depression-anxiety", "restless-legs"] }),
  sym("early-waking", "Waking too early", "sleep", ["wake too early", "wake up early", "waking at 4", "wake at 4am", "wake at 5am", "awake at dawn", "early morning waking"],
    "Waking much earlier than you need to and not getting back to sleep.", { es: ["me despierto muy temprano"], fr: ["réveil trop tôt"], src: [NHS, "nhs-insomnia"], assoc: ["low-mood", "night-waking"], alt: ["depression-anxiety", "alcohol-caffeine"] }),
  sym("unrefreshing-sleep", "Unrefreshing sleep", "sleep", ["wake up tired", "never feel rested", "sleep doesn't refresh me", "tired even after sleeping", "unrefreshed"],
    "Waking up still tired, even after enough hours in bed.", { ev: "insufficient", es: ["sueño no reparador"], fr: ["sommeil non réparateur"], assoc: ["fatigue", "snoring"], alt: ["sleep-apnoea", "fibromyalgia", "underactive-thyroid", "depression-anxiety"] }),
  sym("sweats-disrupting-sleep", "Night sweats disrupting sleep", "sleep", ["sweats wake me", "night sweats wake me", "woken by sweats", "can't sleep because of sweats"],
    "Night sweats that wake you or stop you sleeping.", { es: ["los sudores me despiertan"], fr: ["les sueurs me réveillent"], note: "The NHS notes sleep problems may be worse if you also have night sweats.", assoc: ["night-sweats", "night-waking", "fatigue"], alt: ["medicines", "infection"], esc: [SWEATS_GP] }),
  sym("insomnia", "Insomnia", "sleep", ["insomnia", "can't sleep", "trouble sleeping", "not sleeping", "sleeping badly", "poor sleep", "bad sleep", "sleep is terrible"],
    "Regular trouble getting to sleep, staying asleep or sleeping well enough.", { es: ["insomnio", "no duermo"], fr: ["insomnie", "je dors mal"], src: [NHS, "nhs-insomnia"], assoc: ["fatigue", "brain-fog", "irritability"], alt: ["depression-anxiety", "sleep-apnoea", "alcohol-caffeine", "restless-legs"] }),
  sym("daytime-sleepiness", "Daytime sleepiness", "sleep", ["sleepy during the day", "falling asleep during the day", "nodding off", "need a nap every day", "dozing off"],
    "Struggling to stay awake during the day.", { ev: "insufficient", es: ["somnolencia durante el día"], fr: ["somnolence dans la journée"], src: ["nhs-sleep-apnoea", "nhs-tired"], assoc: ["fatigue", "snoring"], alt: ["sleep-apnoea", "underactive-thyroid", "iron-deficiency"], ctx: ANY }),
  sym("snoring", "Snoring or pauses in breathing", "sleep", ["snore", "snoring", "stop breathing in my sleep", "gasping in my sleep", "choking in my sleep"],
    "Loud snoring, gasping or pauses in breathing during sleep can be signs of sleep apnoea.", { ev: "insufficient", note: "These are signs of possible sleep apnoea rather than of menopause; worth raising with a GP.", es: ["ronquidos"], fr: ["ronflements"], src: ["nhs-sleep-apnoea"], assoc: ["daytime-sleepiness", "morning-headache"], alt: ["sleep-apnoea"], ctx: ANY }),

  // E. Musculoskeletal
  sym("joint-pain", "Joint pain", "musculoskeletal", ["joint pain", "joints ache", "aching joints", "achy joints", "sore joints", "joints hurt", "painful joints", "my knees hurt", "my hips ache"],
    "Aching or painful joints, such as knees, hips, hands or shoulders.", { es: ["dolor de articulaciones"], fr: ["douleurs articulaires"], src: [NHS, "nhs-joint-pain"], note: "The NHS lists muscle aches and joint pains, and notes lower oestrogen in perimenopause can cause aching joints.", assoc: ["stiffness", "muscle-pain", "night-waking"], alt: ["arthritis", "fibromyalgia", "underactive-thyroid"], esc: [JOINT_URGENT, STIFF_GP] }),
  sym("muscle-pain", "Muscle pain", "musculoskeletal", ["muscle pain", "aching muscles", "muscles ache", "sore muscles", "body aches"],
    "Aching muscles without an obvious injury.", { es: ["dolor muscular"], fr: ["douleurs musculaires"], assoc: ["joint-pain", "fatigue"], alt: ["fibromyalgia", "underactive-thyroid", "medicines"] }),
  sym("stiffness", "Stiffness", "musculoskeletal", ["stiff", "stiffness", "feel stiff", "seized up"],
    "Joints or muscles feeling tight and hard to move.", { ev: "insufficient", es: ["rigidez"], fr: ["raideur"], src: ["nhs-joint-pain"], assoc: ["joint-pain", "morning-stiffness"], alt: ["arthritis"], esc: [STIFF_GP] }),
  sym("morning-stiffness", "Morning stiffness", "musculoskeletal", ["stiff in the morning", "morning stiffness", "stiff when i wake up", "stiff first thing"],
    "Stiffness that is worst when you first get up.", { ev: "insufficient", note: "The NHS advises seeing a GP if joints are stiff for more than 30 minutes after waking.", es: ["rigidez por la mañana"], fr: ["raideur matinale"], src: ["nhs-joint-pain"], assoc: ["joint-pain", "stiffness"], alt: ["arthritis"], esc: [STIFF_GP], q: ["morning-stiffness", "onset", "joint-red-flags", "impact", "age"] }),
  sym("muscle-weakness", "Reduced strength", "musculoskeletal", ["weaker", "lost strength", "muscle weakness", "weak muscles", "not as strong"],
    "Feeling physically weaker than you used to.", { ev: "insufficient", es: ["menos fuerza"], fr: ["perte de force"], assoc: ["muscle-mass-change", "fatigue"], alt: ["overactive-thyroid", "b12-folate", "underactive-thyroid"] }),
  sym("recovery-change", "Slower recovery after exercise", "musculoskeletal", ["take longer to recover", "slow recovery", "sore for days after exercise"],
    "Taking longer than usual to recover after activity.", { ev: "insufficient", es: ["me recupero más lento"], fr: ["récupération plus lente"], assoc: ["muscle-pain", "fatigue"], alt: ["iron-deficiency", "underactive-thyroid"] }),
  sym("back-pain", "Back pain", "musculoskeletal", ["back pain", "my back hurts", "backache", "back ache", "lower back pain", "sore back"],
    "Pain anywhere in the back, often the lower back.", { ev: "insufficient", es: ["dolor de espalda"], fr: ["mal de dos"], src: ["nhs-back-pain"], assoc: ["joint-pain", "stiffness"], alt: ["arthritis"], ctx: ANY }),
  sym("shoulder-pain", "Shoulder pain", "musculoskeletal", ["shoulder pain", "frozen shoulder", "sore shoulder", "can't lift my arm"],
    "Pain or stiffness in one or both shoulders.", { ev: "insufficient", es: ["dolor de hombro"], fr: ["douleur à l'épaule"], src: ["nhs-joint-pain"], assoc: ["joint-pain", "stiffness"], alt: ["arthritis"], esc: [JOINT_URGENT] }),
  sym("exercise-tolerance", "Reduced exercise tolerance", "musculoskeletal", ["can't exercise like i used to", "exercise is harder", "out of breath exercising", "struggle with exercise"],
    "Finding exercise harder or more tiring than before.", { ev: "insufficient", es: ["me cuesta más hacer ejercicio"], fr: ["moins d'endurance"], assoc: ["low-stamina", "fatigue", "breathlessness"], alt: ["iron-deficiency", "heart-rhythm", "underactive-thyroid"] }),

  // F. Energy and systemic
  sym("fatigue", "Fatigue", "energy", ["tired", "tired all the time", "exhausted", "exhaustion", "no energy", "fatigue", "fatigued", "worn out", "shattered", "knackered", "drained", "wiped out", "running on empty"],
    "Feeling tired or lacking energy most of the time, not just after a busy day.", { es: ["cansancio", "agotada", "sin energía"], fr: ["fatigue", "épuisée", "sans énergie"], src: ["nhs-tired", NHS], note: "The NHS lists hormonal changes such as menopause among causes of tiredness. Poor sleep and many other conditions also cause it.", assoc: ["night-waking", "low-mood", "brain-fog", "heavy-bleeding"], alt: ["iron-deficiency", "underactive-thyroid", "b12-folate", "sleep-apnoea", "diabetes", "depression-anxiety", "stress-life-load"], ctx: ANY }),
  sym("low-stamina", "Reduced stamina", "energy", ["no stamina", "get tired quickly", "can't keep going", "run out of steam"],
    "Running out of energy sooner than you used to.", { ev: "insufficient", es: ["poca resistencia"], fr: ["manque d'endurance"], assoc: ["fatigue", "breathlessness"], alt: ["iron-deficiency", "heart-rhythm", "underactive-thyroid"] }),
  sym("dizziness", "Dizziness", "energy", ["dizzy", "dizziness", "lightheaded", "light headed", "woozy", "giddy", "room spinning", "off balance"],
    "Feeling light-headed, off-balance or as if things are spinning.", { es: ["mareo", "mareada"], fr: ["vertiges", "étourdissements"], src: [NHS, "nhs-dizziness"], note: "The NHS notes hot flushes can make you feel dizzy. Dizziness has many other causes.", assoc: ["hot-flushes", "palpitations", "fatigue", "heavy-bleeding"], alt: ["inner-ear-bp", "iron-deficiency", "low-blood-sugar", "medicines", "depression-anxiety"], esc: [STROKE_SIGNS, FAINT_GP], q: ["dizzy-when", "onset", "frequency", "other-physical", "medicines", "age"] }),
  sym("palpitations", "Palpitations", "energy", ["palpitations", "heart racing", "racing heart", "heart pounding", "pounding heart", "heart fluttering", "fluttering in my chest", "heart skipping", "skipped beats", "heart is beating fast"],
    "Suddenly noticing your heartbeat: racing, pounding, fluttering or skipping.", { es: ["palpitaciones"], fr: ["palpitations"], src: [NHS, "nhs-palpitations"], note: "The NHS lists palpitations as a menopause symptom and advises contacting a GP about them.", assoc: ["hot-flushes", "anxiety", "dizziness"], alt: ["alcohol-caffeine", "depression-anxiety", "iron-deficiency", "overactive-thyroid", "heart-rhythm", "medicines"], esc: [PALP_EMERGENCY], q: ["palp-red-flags", "onset", "frequency", "triggers", "medicines", "age"] }),
  sym("headaches", "Headaches", "energy", ["headache", "headaches", "head hurts", "pounding head", "tension headache"],
    "Headaches that are new for you or worse than usual.", { es: ["dolor de cabeza"], fr: ["maux de tête"], src: [NHS, "nhs-headaches"], note: "The NHS lists headaches and migraines that are worse than usual.", assoc: ["migraine", "night-waking"], alt: ["stress-life-load", "sleep-apnoea", "alcohol-caffeine", "medicines"], esc: [HEADACHE_EMERGENCY] }),
  sym("migraine", "Migraines", "energy", ["migraine", "migraines", "headache with aura", "headache and sickness"],
    "Throbbing headaches, often one-sided, sometimes with sickness, light sensitivity or visual disturbance.", { es: ["migraña", "jaqueca"], fr: ["migraine"], src: [NHS, "nhs-headaches"], assoc: ["headaches", "cycle-irregularity"], alt: ["medicines", "stress-life-load"], esc: [HEADACHE_EMERGENCY] }),
  sym("morning-headache", "Headaches on waking", "energy", ["headache when i wake", "wake up with a headache", "morning headaches"],
    "Headaches present when you wake up.", { ev: "insufficient", note: "Morning headaches can be a sign of sleep apnoea.", es: ["dolor de cabeza al despertar"], fr: ["maux de tête au réveil"], src: ["nhs-sleep-apnoea"], assoc: ["snoring", "unrefreshing-sleep"], alt: ["sleep-apnoea", "alcohol-caffeine"], ctx: ANY }),
  sym("feeling-cold", "Feeling unusually cold", "energy", ["always cold", "feel cold", "feeling cold", "freezing all the time", "can't get warm", "cold all the time"],
    "Feeling cold when others are comfortable.", { ev: "insufficient", es: ["siempre tengo frío"], fr: ["toujours froid"], src: ["nhs-hypothyroid"], assoc: ["fatigue", "weight-change", "dry-skin"], alt: ["underactive-thyroid", "iron-deficiency"], ctx: ANY }),
  sym("breathlessness", "Breathlessness", "energy", ["breathless", "short of breath", "out of breath", "puffed out", "can't catch my breath"],
    "Getting out of breath more easily than usual.", { ev: "insufficient", es: ["falta de aire"], fr: ["essoufflement"], src: ["nhs-ida"], assoc: ["fatigue", "palpitations", "low-stamina"], alt: ["iron-deficiency", "heart-rhythm"], esc: [PALP_EMERGENCY], ctx: ANY }),
  sym("pins-and-needles", "Pins and needles or numbness", "energy", ["pins and needles", "tingling", "numbness", "numb hands", "numb feet", "tingly"],
    "Tingling, prickling or numb feelings in the hands, feet or elsewhere.", { ev: "insufficient", es: ["hormigueo"], fr: ["fourmillements"], src: ["nhs-b12"], assoc: ["fatigue"], alt: ["b12-folate", "diabetes"], esc: [STROKE_SIGNS], ctx: ANY }),
  sym("fainting", "Fainting", "energy", ["fainted", "passed out", "blacked out", "nearly fainted", "almost passed out"],
    "Briefly losing consciousness, or nearly doing so.", { ev: "insufficient", note: "Fainting should always be checked; it isn't something to put down to menopause.", es: ["desmayo"], fr: ["évanouissement"], src: ["nhs-fainting"], assoc: ["dizziness", "palpitations", "heavy-bleeding"], alt: ["heart-rhythm", "inner-ear-bp", "iron-deficiency"], esc: [PALP_EMERGENCY, FAINT_GP], ctx: ANY }),

  // G. Skin, hair and nails
  sym("hair-thinning", "Hair thinning", "skin-hair-nails", ["hair thinning", "thinning hair", "hair is thinner", "hair is thinning", "hair has thinned", "hair getting thinner", "losing hair", "losing my hair", "hair loss", "hair is falling out", "hair falling out", "bald patches", "can see my scalp"],
    "Hair becoming finer or less dense, or more scalp showing.", { es: ["caída del cabello", "pelo más fino"], fr: ["perte de cheveux", "cheveux plus fins"], src: [NHS, "nhs-hair-loss"], assoc: ["dry-skin", "fatigue", "brittle-nails"], alt: ["hair-causes", "iron-deficiency", "underactive-thyroid", "medicines"] }),
  sym("hair-shedding", "Increased hair shedding", "skin-hair-nails", ["shedding hair", "hair in the plughole", "hair on my pillow", "hair coming out in the brush", "hair coming out in clumps"],
    "More hair than usual coming out when brushing or washing.", { es: ["se me cae el pelo"], fr: ["chute de cheveux"], src: [NHS, "nhs-hair-loss"], assoc: ["hair-thinning"], alt: ["hair-causes", "iron-deficiency", "underactive-thyroid"] }),
  sym("dry-skin", "Dry skin", "skin-hair-nails", ["dry skin", "skin is dry", "flaky skin", "skin feels tight"],
    "Skin that feels dry, tight or flaky.", { es: ["piel seca"], fr: ["peau sèche"], src: [NHS, "nhs-itchy-skin"], assoc: ["itching", "hair-thinning"], alt: ["skin-condition", "underactive-thyroid"] }),
  sym("itching", "Itchy skin", "skin-hair-nails", ["itchy skin", "itching", "itchy", "skin itches", "crawling skin"],
    "Itching without an obvious rash, or with dry skin.", { es: ["picor", "comezón"], fr: ["démangeaisons"], src: [NHS, "nhs-itchy-skin"], assoc: ["dry-skin"], alt: ["skin-condition"], esc: [{ when: /\b(all over|everywhere|severe|rash|lump|swelling)\b/, level: "see-gp", source: "nhs-itchy-skin", advice: "Itching that is all over, severe, or comes with a new rash, lump or swelling is worth showing to a GP." }] }),
  sym("skin-sensitivity", "Skin sensitivity", "skin-hair-nails", ["sensitive skin", "skin reacts to everything", "skin stings"],
    "Skin reacting more easily to products or touch.", { ev: "insufficient", es: ["piel sensible"], fr: ["peau sensible"], src: ["nhs-itchy-skin"], assoc: ["dry-skin", "itching"], alt: ["skin-condition"] }),
  sym("skin-texture", "Changes in skin texture", "skin-hair-nails", ["skin changes", "skin is thinner", "skin looks different", "more wrinkles", "skin texture"],
    "Skin looking or feeling different, for example thinner or less elastic.", { note: "The NHS lists skin changes, including dry and itchy skin.", es: ["cambios en la piel"], fr: ["changements de la peau"], assoc: ["dry-skin"], alt: ["skin-condition"] }),
  sym("brittle-nails", "Brittle nails", "skin-hair-nails", ["brittle nails", "nails break", "nails splitting", "weak nails", "nails keep breaking"],
    "Nails that split, peel or break easily.", { ev: "insufficient", es: ["uñas frágiles"], fr: ["ongles cassants"], src: ["nhs-nails"], assoc: ["hair-thinning", "dry-skin"], alt: ["nail-causes", "iron-deficiency", "underactive-thyroid"], ctx: ANY }),
  sym("nail-changes", "Nail changes", "skin-hair-nails", ["nails changed", "ridges on my nails", "nail colour", "spoon shaped nails"],
    "Changes in the shape, colour or surface of the nails.", { ev: "insufficient", es: ["cambios en las uñas"], fr: ["changements des ongles"], src: ["nhs-nails"], assoc: ["brittle-nails"], alt: ["nail-causes", "iron-deficiency"], esc: [{ when: /\b(changed shape|changed colou?r|fell off|spoon)\b/, level: "see-gp", source: "nhs-nails", advice: "A nail that changes shape or colour, or falls off, without a clear reason is worth showing to a GP." }], ctx: ANY }),
  sym("mouth-changes", "Mouth, teeth and gum changes", "skin-hair-nails", ["sensitive teeth", "painful gums", "sore gums", "dry mouth", "burning mouth"],
    "Sensitive teeth, sore gums or other mouth discomfort.", { es: ["encías doloridas", "boca seca"], fr: ["gencives douloureuses", "bouche sèche"], note: "The NHS lists sensitive teeth, painful gums or other mouth problems.", assoc: ["dry-skin"], alt: ["medicines", "diabetes"] }),

  // H. Genitourinary and sexual health
  sym("vaginal-dryness", "Vaginal dryness", "genitourinary", ["vaginal dryness", "dry vagina", "dryness down there", "dry down there", "burning down there", "itchy down there", "vaginal itching", "vaginal irritation"],
    "Dryness, burning, irritation or itching in and around the vagina.", { es: ["sequedad vaginal"], fr: ["sécheresse vaginale"], src: [NHS, "nhs-vaginal-dryness"], assoc: ["painful-sex", "recurrent-uti", "low-libido"], alt: ["skin-condition", "infection"], ctx: "Often continues after menopause, and is treatable at any stage." }),
  sym("painful-sex", "Painful intercourse", "genitourinary", ["painful sex", "sex hurts", "sex is painful", "painful intercourse", "uncomfortable sex"],
    "Pain or discomfort during or after sex.", { es: ["dolor en las relaciones"], fr: ["rapports douloureux"], src: [NHS, "nhs-vaginal-dryness"], assoc: ["vaginal-dryness", "low-libido"], alt: ["pelvic-causes", "infection"], esc: [PELVIC_URGENT] }),
  sym("urinary-urgency", "Urinary urgency", "genitourinary", ["sudden urge to pee", "can't hold it", "rush to the toilet", "urgent need to pee", "desperate to pee"],
    "A sudden, strong need to pee that's hard to put off.", { es: ["urgencia para orinar"], fr: ["envies pressantes"], src: [NHS, "nhs-incontinence"], assoc: ["urinary-frequency", "incontinence"], alt: ["infection", "diabetes"], esc: [UTI_URGENT] }),
  sym("urinary-frequency", "Needing to pee more often", "genitourinary", ["peeing more", "pee all the time", "need to pee a lot", "up at night to pee", "go to the toilet a lot", "frequent urination"],
    "Needing to pee more often than usual, including at night.", { es: ["orinar con frecuencia"], fr: ["uriner souvent"], src: [NHS, "nhs-uti"], assoc: ["urinary-urgency", "night-waking"], alt: ["infection", "diabetes"], esc: [UTI_URGENT] }),
  sym("recurrent-uti", "Recurrent urinary symptoms", "genitourinary", ["keep getting utis", "recurrent uti", "water infections", "burning when i pee", "stings when i pee", "uti again", "cystitis"],
    "Repeated urine infections, or symptoms that feel like one.", { es: ["infecciones de orina"], fr: ["infections urinaires"], src: [NHS, "nhs-uti"], assoc: ["vaginal-dryness", "urinary-frequency"], alt: ["infection", "diabetes"], esc: [UTI_URGENT] }),
  sym("incontinence", "Bladder leaks", "genitourinary", ["leak when i sneeze", "leaking urine", "bladder leaks", "wet myself", "leak when i laugh", "can't control my bladder"],
    "Leaking urine, for example when coughing, sneezing or rushing to the toilet.", { es: ["pérdidas de orina"], fr: ["fuites urinaires"], src: [NHS, "nhs-incontinence"], assoc: ["urinary-urgency"], alt: ["infection"] }),
  sym("low-libido", "Reduced sex drive", "genitourinary", ["low libido", "no sex drive", "low sex drive", "lost interest in sex", "don't want sex", "no desire"],
    "Less interest in sex than you used to have.", { es: ["deseo sexual bajo"], fr: ["baisse de libido"], src: [NHS, "nhs-libido"], assoc: ["vaginal-dryness", "painful-sex", "fatigue", "low-mood"], alt: ["stress-life-load", "depression-anxiety", "medicines", "hormonal-contraception", "underactive-thyroid"] }),
  sym("pelvic-discomfort", "Pelvic discomfort", "genitourinary", ["pelvic pain", "pain in my pelvis", "pelvic discomfort", "dragging feeling", "pressure down below"],
    "Pain, pressure or a dragging feeling low in the tummy or pelvis.", { ev: "insufficient", es: ["dolor pélvico"], fr: ["douleur pelvienne"], src: ["nhs-pelvic-pain"], assoc: ["painful-sex"], alt: ["pelvic-causes", "gynae-causes", "infection"], esc: [PELVIC_URGENT], ctx: ANY }),
  sym("sexual-function-change", "Changes in sexual function", "genitourinary", ["sex feels different", "can't orgasm", "harder to get aroused", "less sensation"],
    "Changes in arousal, sensation or orgasm.", { note: "The NHS lists vaginal symptoms that make sex painful, and reduced sex drive.", es: ["cambios en la respuesta sexual"], fr: ["changements de la sexualité"], src: [NHS, "nhs-libido"], assoc: ["low-libido", "vaginal-dryness"], alt: ["medicines", "depression-anxiety", "stress-life-load"] }),

  // I. Metabolic and body composition
  sym("weight-change", "Weight changes", "metabolic", ["weight gain", "gained weight", "putting on weight", "put on weight", "can't lose weight", "weight creeping up", "lost weight without trying"],
    "Gaining or losing weight without changing what you eat or do.", { es: ["aumento de peso"], fr: ["prise de poids"], note: "The NHS lists weight gain, often around the stomach and upper body. Unplanned weight loss is different and worth checking.", assoc: ["abdominal-fat", "fatigue"], alt: ["underactive-thyroid", "diabetes", "medicines", "overactive-thyroid"] }),
  sym("abdominal-fat", "More weight around the middle", "metabolic", ["belly fat", "weight around my middle", "middle age spread", "tummy is bigger", "thicker waist"],
    "Weight settling more around the stomach and upper body.", { es: ["grasa abdominal"], fr: ["graisse abdominale"], note: "The NHS notes menopause weight gain often happens around the stomach and upper body.", assoc: ["weight-change"], alt: ["underactive-thyroid"] }),
  sym("appetite-change", "Appetite changes", "metabolic", ["appetite has changed", "always hungry", "no appetite", "lost my appetite", "eating more"],
    "Feeling hungrier, or less hungry, than usual.", { ev: "insufficient", es: ["cambios de apetito"], fr: ["changement d'appétit"], src: ["nhs-b12"], assoc: ["weight-change", "low-mood"], alt: ["depression-anxiety", "b12-folate", "diabetes", "overactive-thyroid"], ctx: ANY }),
  sym("muscle-mass-change", "Changes in muscle mass", "metabolic", ["losing muscle", "less muscle", "muscles getting smaller"],
    "Noticing less muscle than before.", { ev: "insufficient", es: ["pérdida de masa muscular"], fr: ["perte de masse musculaire"], assoc: ["muscle-weakness"], alt: ["overactive-thyroid"] }),
  sym("blood-glucose", "Blood glucose changes", "metabolic", ["blood sugar is high", "high blood sugar", "sugar levels", "prediabetic", "borderline diabetic", "hba1c"],
    "A change in blood sugar results. This is a test result, not something you feel, so it needs a clinician's interpretation.", { ev: "not-applicable", note: "A laboratory finding rather than a symptom. Muse can explain a result you share, but can't interpret it without the unit and the lab's range.", es: ["azúcar alta"], fr: ["glycémie élevée"], src: ["nhs-t2d"], alt: ["diabetes"], ctx: ANY, q: ["recent-tests", "weight-change", "age"] }),
  sym("lipid-changes", "Cholesterol changes", "metabolic", ["high cholesterol", "cholesterol went up", "cholesterol is high", "lipids"],
    "A change in cholesterol results. This is a test result, not something you feel.", { ev: "not-applicable", note: "A laboratory finding rather than a symptom; a clinician interprets it alongside other risk factors.", es: ["colesterol alto"], fr: ["cholestérol élevé"], src: ["nhs-cholesterol"], ctx: ANY, q: ["recent-tests", "age"] }),
  sym("bone-density", "Weakening bones", "metabolic", ["bone density", "osteopenia", "osteoporosis", "weak bones", "brittle bones", "bone loss"],
    "Loss of bone density, which can lead to osteoporosis. It has no symptoms until a bone breaks, so it's found by a scan.", { es: ["pérdida de densidad ósea"], fr: ["perte de densité osseuse"], src: [NHS, "nhs-osteoporosis"], note: "The NHS lists weakening bones (loss of bone density) as an effect of menopause.", q: ["age", "recent-tests"] }),

  // J. Menstrual and reproductive
  sym("cycle-irregularity", "Irregular periods", "menstrual", ["irregular periods", "periods are irregular", "periods all over the place", "unpredictable periods", "periods have changed", "period is late", "periods have become irregular"],
    "Periods arriving earlier, later or less predictably than before.", { es: ["reglas irregulares"], fr: ["règles irrégulières"], src: [NHS, "nhs-irregular"], note: "The NHS says a change to your periods is usually one of the first signs of perimenopause.", stage: ["perimenopause"], ctx: "Typical of perimenopause, the years before the final period.", assoc: ["heavy-bleeding", "hot-flushes", "night-sweats"], alt: ["pregnancy", "hormonal-contraception", "underactive-thyroid", "stress-life-load"] }),
  sym("cycle-length-change", "Changes in cycle length", "menstrual", ["cycle is shorter", "cycle is longer", "periods closer together", "periods further apart", "shorter cycles", "longer cycles"],
    "The number of days between periods changing.", { es: ["ciclos más cortos"], fr: ["cycles plus courts"], src: [NHS, "nhs-irregular"], stage: ["perimenopause"], ctx: "Typical of perimenopause.", assoc: ["cycle-irregularity"], alt: ["pregnancy", "hormonal-contraception", "underactive-thyroid"] }),
  sym("skipped-periods", "Skipped periods", "menstrual", ["missed a period", "skipped a period", "missed periods", "no period for", "haven't had a period"],
    "Going longer than usual without a period.", { es: ["falta de regla"], fr: ["règles absentes"], src: [NHS, "nhs-irregular"], stage: ["perimenopause"], ctx: "Common in later perimenopause. Menopause is confirmed after 12 months without a period.", assoc: ["cycle-irregularity", "hot-flushes"], alt: ["pregnancy", "hormonal-contraception", "underactive-thyroid"] }),
  sym("bleeding-change", "Changes in bleeding pattern", "menstrual", ["bleeding has changed", "bleeding is different", "periods are lighter", "periods are heavier", "longer periods"],
    "Periods becoming heavier, lighter, longer or shorter.", { es: ["cambios en el sangrado"], fr: ["changement des saignements"], src: [NHS, "nhs-irregular"], stage: ["perimenopause"], assoc: ["heavy-bleeding", "cycle-irregularity"], alt: ["gynae-causes", "hormonal-contraception", "underactive-thyroid"], esc: [BLEED_GP] }),
  sym("heavy-bleeding", "Heavy bleeding", "menstrual", ["heavy periods", "heavy bleeding", "flooding", "clots", "bleeding through", "soaking pads", "bleeding a lot", "losing a lot of blood"],
    "Bleeding heavy enough to disrupt daily life, such as changing protection every one to two hours or passing large clots.", { es: ["reglas abundantes", "sangrado abundante"], fr: ["règles abondantes"], src: [NHS, "nhs-heavy"], stage: ["perimenopause"], assoc: ["fatigue", "dizziness", "breathlessness"], alt: ["gynae-causes", "underactive-thyroid", "iron-deficiency"], esc: [HEAVY_URGENT, BLEED_GP], q: ["heavy-check", "onset", "other-physical", "age"] }),
  sym("spotting", "Spotting", "menstrual", ["spotting", "spotting between periods", "bleeding between periods", "bleeding after sex", "brown discharge"],
    "Light bleeding outside a normal period.", { ev: "insufficient", note: "Bleeding between periods or after sex should be checked by a GP rather than assumed to be perimenopause.", es: ["manchado"], fr: ["saignements entre les règles"], src: ["nhs-irregular", NHS], assoc: ["cycle-irregularity"], alt: ["gynae-causes", "hormonal-contraception", "pregnancy", "infection"], esc: [BLEED_GP], ctx: ANY }),
  sym("early-menopause-concern", "Concern about early menopause", "menstrual", ["early menopause", "premature menopause", "menopause at 40", "menopause in my 30s", "periods stopped at"],
    "Menopause symptoms or periods stopping before 45. The NHS says a GP may do blood tests if you're under 45.", { es: ["menopausia precoz"], fr: ["ménopause précoce"], src: ["nhs-early-menopause"], stage: ["early-or-induced"], ctx: "Before 45 is called early menopause, and before 40 premature menopause. Replacing hormones matters for bone and heart health.", alt: ["pregnancy", "underactive-thyroid", "hormonal-contraception"], q: ["age", "onset", "cycle-change"] }),
  sym("induced-menopause", "Surgical or treatment-induced menopause", "menstrual", ["ovaries removed", "after my hysterectomy", "after chemo", "after chemotherapy", "after radiotherapy", "surgical menopause", "medical menopause"],
    "Menopause caused by surgery to remove the ovaries, or by cancer treatments or certain hormone medicines.", { es: ["menopausia quirúrgica"], fr: ["ménopause chirurgicale"], src: ["nhs-early-menopause"], stage: ["early-or-induced"], ctx: "Symptoms can start suddenly. Your treatment team is the best place to discuss options.", q: ["onset", "severity", "age"] }),
];

export const symptomById = (id: string) => SYMPTOMS.find((s) => s.id === id);
