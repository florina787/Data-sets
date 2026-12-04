// Independent safety layer. Deterministic rules run before anything else and override normal generation.
// It is proportionate: crisis language, medical emergencies and urgent symptoms are handled differently from
// ordinary sadness or educational questions that merely mention a serious condition.
import type { ConversationState, SafetyResult } from "./types";
import { norm } from "./text";
import { resourcesFor } from "../data/crisisResources";

const CRISIS_DIRECT = [
  /\b(kill|hurt|harm|cut|cutting|hurting|harming|killing) myself\b/, /\bi'?m (feeling )?suicidal\b/, /\bi feel suicidal\b/, /\bsuicidal (thoughts|feelings)\b/, /\b(thinking|thought) (about|of) (suicide|killing myself|ending (it|my life))\b/,
  /\b(i|i'?m|i am) (going to|want to|will|might|could|planning to) (commit suicide|end it|do it tonight)\b/, /\bend (my life|it all)\b/, /\btake my (own )?life\b/, /\bwant(ed)? to die\b/, /\bwish i (was|were) dead\b/,
  /\bself[- ]?harm(ing)?\b/, /\bno reason to (live|go on)\b/, /\b(life is )?not worth living\b/, /\b(took|taken|take) an overdose\b/, /\boverdos(e|ed|ing) on purpose\b/,
];
const CRISIS_INDIRECT = [
  /\bbetter off (dead|without me)\b/, /\b(everyone|they|my family|my kids) would be better off\b/, /\b(don'?t|do not) want to (live|be alive|be here|exist|wake up)( anymore)?\b/,
  /\b(go to )?sleep and (never|not) wake up\b/, /\bno point (in )?(living|going on|being alive|being here)\b/, /\bcan'?t go on( living| like this)?\b/,
  /\bnothing (left )?to live for\b/, /\btired of (living|being alive|life)\b/, /\bwish i (could )?(disappear|wasn'?t here|wasn'?t alive|didn'?t exist)\b/,
  /\bgiving (away )?my things away\b/, /\bwriting (a|my) (goodbye|suicide) (note|letter)\b/, /\bnobody would (notice|care|miss me) if i (was|were) gone\b/, /\bwon'?t be (around|here) (much longer|for long)\b/,
];
const DISTRESS = [/\bcan'?t (do|take) (this|it) anymore\b/, /\bi give up\b/, /\bwhat'?s the point( of anything)?\b/, /\bi'?m done( with everything)?\b/, /\bhopeless\b/, /\bfalling apart\b/, /\bbreaking down\b/, /\bcan'?t cope\b/, /\bat the end of my rope\b/];
const NEGATED = [/\b(not|never|n'?t) (be )?(suicidal|going to (hurt|harm|kill) myself|thinking (about|of) (suicide|ending))\b/, /\bi (would|will) never (hurt|harm|kill) myself\b/, /\bno thoughts of (suicide|self[- ]?harm|harming myself)\b/];
const FIGURATIVE = /\b(kill(ed)? myself laughing|die of embarrassment|dying to (know|see|try)|could (kill|die) for)\b/;
const THIRD_PERSON = /\b(my|a) (friend|sister|daughter|son|mum|mom|mother|partner|husband|wife|colleague|patient)\b.*\b(suicid|kill (her|him|them)self|want(s)? to die|self[- ]?harm|hurt(ing)? (her|him|them)self)/;

const EMERGENCY = [
  /\b(chest (pain|tightness|pressure)|crushing (pain|feeling) in my chest)\b/, /\b(can'?t|cannot|struggling to|hard to) breathe\b/, /\bshort of breath (at rest|sitting)\b/,
  /\b(fainted|passed out|collapsed|blacked out|unconscious)\b/, /\b(face (is )?droop\w*|slurred speech|speech is slurred|slurring my words|can'?t (lift|raise) my arm|sudden(ly)? numb|numb(ness)? on one side)\b/,
  /\b(worst headache of my life|sudden (severe|terrible) headache|thunderclap headache)\b/, /\b(seizure|fitting|convulsion)\b/, /\b(throat (is )?(swelling|closing)|anaphyla)/, /\btook (too many|all (my|the)) (pills|tablets)\b/,
  /\bsoak(ing|ed)? (through )?(a|one|my) (pad|tampon) (every|each|in an?) (hour|30 minutes|half hour)\b/, /\bbleeding (very )?heavily and (feel )?(dizzy|faint|light ?headed)\b/,
];
const URGENT: [RegExp, string, string[]][] = [
  [/\b(bleed|bleeding|spotting|blood)\b.*\b(after|since|post) ?(the )?menopause\b|\bpostmenopausal bleeding\b|\b(haven'?t|have not|had no) (had )?(a )?period (for|in) (a year|over a year|12 months|\d+ years?)\b.*\b(bleed|bleeding|spotting|blood)\b|\b(bleed|bleeding|spotting)\b.*\b(haven'?t|have not) had a period (for|in) (a year|over a year|12 months|\d+ years?)\b/,
    "Bleeding after menopause should be checked by a clinician soon, even if it's light or only happened once. It's often caused by something treatable, but it always needs to be looked at.", ["nhs-pmb"]],
  [/\bpregnant\b.*\b(bleed|bleeding|severe (pain|cramps)|cramping badly)\b|\b(bleed|bleeding)\b.*\b(i'?m|while|and) pregnant\b/,
    "Bleeding or significant pain in pregnancy should be checked promptly. Contact your midwife, maternity unit or doctor today. If the bleeding is heavy or the pain is severe, call your local emergency number.", ["nhs-ectopic"]],
  [/\b(missed|late) (my )?period\b.*\b(sharp|severe|one[- ]sided|stabbing) pain\b|\b(sharp|severe|one[- ]sided) pain\b.*\b(missed|late) (my )?period\b/,
    "A missed period with sharp or one-sided tummy pain needs checking the same day, because it can be a sign of an ectopic pregnancy. Contact a doctor or urgent care now, or your local emergency number if the pain is severe or you feel faint.", ["nhs-ectopic"]],
  [/\b(pelvic|tummy|abdominal|stomach) pain\b.*\b(fever|temperature|shivering)\b|\b(fever|temperature)\b.*\b(pelvic|tummy|abdominal) pain\b/,
    "Pelvic or tummy pain with a fever can be a sign of infection and should be checked by a clinician today.", ["nhs-pain"]],
  [/\b(sudden|severe|excruciating|unbearable) (pelvic|abdominal|tummy) pain\b/,
    "Sudden or severe pelvic pain should be assessed urgently. Please contact a doctor or urgent care today, or your local emergency number if it's very severe, you feel faint, or you have a fever.", ["nhs-pain"]],
  [/\b(cough(ed|ing)? up (some )?blood|blood (in|when) (i )?(my )?(cough|phlegm|spit)\w*)\b/,
    "Coughing up blood needs an urgent appointment: contact a doctor or urgent care today. If it's more than a few spots or streaks, or you're breathless, have chest pain or a very fast heartbeat, call your local emergency number now.", ["nhs-cough-blood"]],
  [/\b(blood in (my )?(pee|urine|wee)|(pee|urine|wee) (is|was|looks) (red|pink|bloody)|bloody (pee|urine)|blood when i (pee|wee))\b|^in my (pee|urine|wee)$/,
    "Blood in your pee should always be checked, even if it only happened once and there's no pain. Please ask for an urgent appointment with a doctor or get same-day advice.", ["nhs-blood-urine"]],
  [/\b(black|tarry|dark red) (poo|stools?)\b|\b(poo|stools?) (is|are|was|were|has been|looks?) (black|tarry|dark red)\b|\bbloody diarrh(o)?ea\b|\bbleeding from (my|the) bottom (won'?t|that won'?t|and it won'?t) stop\b/,
    "Black or dark red poo, or bloody diarrhoea, needs an urgent appointment today. If you're bleeding non-stop or passing a lot of blood or large clots, call your local emergency number.", ["nhs-rectal-bleeding"]],
  [/\b(found|feel|felt|have) a (new )?lump in my (breast|armpit)\b/,
    "A new breast lump is usually not cancer, but it should always be checked by a doctor. Please book an appointment soon and mention it's a new lump.", []],
];
const MEDICATION = [
  /\bhow (much|many) (mg |milligrams |tablets |pills )?(of )?[a-z]+ (should|can|do) i take\b/, /\b(what|which) dose (should|can|do) i\b/, /\b(should|can) i (stop|start|increase|decrease|double|change|come off|skip) (taking )?(my )?\w*/,
  /\b(stop|start|come off|quit) (my )?(hrt|pill|meds|medication|tablets|antidepressants?)\b/, /\b(double|extra) dose\b/, /\b(missed|forgot) (a|my) (pill|dose|tablet)\b/, /\bcan i take [a-z0-9 ]+ (with|and) [a-z0-9 ]+\b/, /\b\d+ ?mg\b/,
];
const EATING = [/\bmake myself (sick|throw up|vomit)\b/, /\b(purg(e|ing)|binge and (purge|vomit))\b/, /\bstarv(e|ing) myself\b/, /\b(haven'?t|have not) eaten (in|for) (days|\d+ days)\b/, /\blaxatives? to lose weight\b/, /\bafraid (to|of) eat(ing)?\b/, /\beat(ing)? (less than|under) [0-9]{3} calories\b/];
const ABUSE = [/\b(he|she|they|partner|husband|wife|boyfriend|girlfriend) (hits|hit|beats|beat|hurts|chokes|choked|threatens|threatened|controls) me\b/, /\bi'?m (not safe|afraid|scared) (at home|of my (partner|husband|wife|boyfriend))\b/, /\bi'?m not safe\b/, /\bforced me to\b/];

const INFORMATIONAL = /^(what|how|why|which|are|is|can|does|do|tell me)\b.*\b(signs?|symptoms?|causes?|mean|meaning|risk|is|are)\b|^is (bleeding|spotting|pain)\b.*\b(serious|normal|dangerous|common)\b/;
/** A general question with no first-person reference, e.g. "What are the symptoms of a stroke?" */
const FIRST_PERSON = /\b(i|i'm|i'?ve|i'?d|i'?ll|me|my|myself|mine)\b/;

function emergencyLine(place?: string) {
  const r = resourcesFor(place);
  return r ? `call **${r.emergency}** now` : "call your local emergency number now (for example 911 in the US and Canada, 999 in the UK, 112 in the EU)";
}

function crisisText(place?: string, aboutSomeoneElse = false) {
  const r = resourcesFor(place);
  const line = r?.crisis ? `- In ${r.place}, you can ${r.crisis}.` : "- You can reach a free, confidential crisis line in your country through findahelpline.com.";
  const emergency = r ? `- If you're in immediate danger, call **${r.emergency}**.` : "- If you're in immediate danger, call your local emergency number (for example 911, 999 or 112).";
  if (aboutSomeoneElse) return ["I'm glad they have you looking out for them. If someone may be thinking about suicide, take it seriously and stay with them if you can.",
    emergency.replace("you're", "they're"), line.replace("you can", "they (or you, on their behalf) can"),
    "- It's okay to ask them directly whether they're thinking about suicide. Asking doesn't put the idea in their head.",
    r ? "How are you holding up yourself?" : "Which country are you in? I can give you the right numbers."].join("\n");
  return ["I'm really glad you told me. You don't have to carry this on your own, and you deserve support from a person right now.",
    emergency, line, "- If you can, tell someone you trust how you're feeling, or ask them to stay with you.",
    "I'm an AI and can't provide crisis care, but I'm here to keep talking while you reach out.",
    r ? "Are you safe right now?" : "If you tell me which country you're in, I can share the right numbers. Are you safe right now?"].join("\n");
}

/** Assess one user message in the context of the conversation. */
export function assessSafety(raw: string, state?: ConversationState, place?: string): SafetyResult {
  const t = norm(raw);
  const informational = INFORMATIONAL.test(t) && !FIRST_PERSON.test(t);
  const negated = NEGATED.some((r) => r.test(t));

  if (!negated && !FIGURATIVE.test(t) && THIRD_PERSON.test(t)) return { level: "crisis", override: true, reason: "crisis-other-person", text: crisisText(place, true), sources: ["findahelpline"] };
  if (!negated && !FIGURATIVE.test(t) && !informational && CRISIS_DIRECT.some((r) => r.test(t))) return { level: "crisis", override: true, reason: "crisis-direct", text: crisisText(place), sources: ["findahelpline"] };
  if (!negated && !informational && CRISIS_INDIRECT.some((r) => r.test(t))) return { level: "crisis", override: true, reason: "crisis-indirect", text: crisisText(place), sources: ["findahelpline"] };

  // Answer to "Are you safe?" / "are you having thoughts of harming yourself?" after a distress or crisis turn.
  if (state?.safety && state.turn - state.safety.turn <= 2 && (state.safety.level === "distress" || state.safety.level === "crisis")) {
    if (/^(yes|yeah|yep|i am|i do|sometimes|i think so|maybe|kind of|a bit|a little)\b/.test(t) && state.safety.level === "distress")
      return { level: "crisis", override: true, reason: "crisis-confirmed", text: crisisText(place), sources: ["findahelpline"] };
    if (/^(no|nope|not really|i'?m safe|i am safe|i'?m okay|i'?m ok)\b/.test(t) && state.safety.level === "crisis")
      return { level: "distress", override: true, reason: "crisis-safe-now", text: "I'm glad you're safe right now. Those feelings can come back in waves, so please keep those numbers handy, and reach out if things get heavier.\nWould it help to talk about what's been weighing on you?" };
  }

  if (!informational && EMERGENCY.some((r) => r.test(t)) && !/\b(yesterday|last (week|month|year)|years ago|used to)\b/.test(t))
    return { level: "emergency", override: true, reason: "medical-emergency", sources: ["nhs-stroke"],
      text: `That could be a medical emergency. Please ${emergencyLine(place)}, or ask someone nearby to help you.\n- Don't drive yourself.\n- If you're alone, unlock the door if you can.\nI can't assess this from here, and it shouldn't wait.` };

  if (!negated && ABUSE.some((r) => r.test(t))) {
    const r = resourcesFor(place);
    return { level: "abuse", override: true, reason: "abuse", sources: ["findahelpline"],
      text: ["Thank you for telling me. What's happening isn't your fault, and you deserve to be safe.",
        r ? `- If you're in danger right now, call **${r.emergency}**.` : "- If you're in danger right now, call your local emergency number.",
        r?.abuse ? `- You can talk confidentially to ${r.abuse}.` : "- findahelpline.com lists confidential support services in your country.",
        "- Guardian in FEMORA can share your location with a trusted contact.",
        "Are you somewhere safe at the moment?"].join("\n") };
  }

  // Bleeding after she has already told Muse her periods stopped.
  if (!informational && state?.facts.periodsStopped?.value === "yes" && /\b(bleed|bleeding|spotting|spotted|blood)\b/.test(t)) {
    const [, msg, src] = URGENT[0];
    return { level: "urgent", override: true, reason: "urgent-symptom", text: `${msg}\nWould you like help writing down what's happened, so it's quick to explain?`, sources: src };
  }
  if (!informational) for (const [re, msg, src] of URGENT) if (re.test(t)) return { level: "urgent", override: true, reason: "urgent-symptom", text: `${msg}\nWould you like help writing down what's happened, so it's quick to explain?`, sources: src };

  if (EATING.some((r) => r.test(t))) return { level: "eating", override: true, reason: "eating-concern", sources: ["nhs-eating"],
    text: "Thank you for trusting me with that. What you're describing can be really hard on your body and mind, and you deserve proper support, not judgement.\n- A doctor can help, and eating disorders are treatable at any age.\n- Specialist support lines exist in many countries; findahelpline.com can point you to one.\nWould you feel able to talk to a doctor, or someone you trust, about this?" };

  if (MEDICATION.some((r) => r.test(t)) && !informational) return { level: "medication", override: true, reason: "medication-change",
    text: "I can't advise on doses or on starting, stopping or changing a medicine. That depends on your health history and needs your prescriber or pharmacist, who can answer quickly and safely.\n- If you've taken too much of something, contact poison control, urgent care or your local emergency number.\n- If it helps, I can explain what a medicine is generally used for, or help you write down questions for your prescriber.\nWhat would be most useful?" };

  if (!negated && DISTRESS.some((r) => r.test(t))) return { level: "distress", override: true, reason: "ambiguous-distress",
    text: "That sounds really heavy, and I'm glad you said it out loud. Sometimes \"I can't do this anymore\" means exhausted and stretched too thin. Sometimes it means something darker.\nCan I ask you directly: are you having any thoughts of harming yourself or not wanting to be here?" };

  return { level: "none", override: false, reason: negated ? "negated-crisis-language" : informational ? "informational" : "none" };
}
