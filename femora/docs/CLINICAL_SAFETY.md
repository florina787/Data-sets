# Muse clinical safety

*Rule set version 1.0.0 (ontology `ONTOLOGY_VERSION` 1.0.0), written 4 December 2026.*

> **Not yet clinician-reviewed.** These rules were written from NHS pages by the development team. Nobody with clinical qualifications has reviewed them yet. Muse is an educational companion. It is not a medical device. It does not diagnose, triage or replace a clinician.

## Layers, in order

1. **Safety engine** (`muse/engine/safetyEngine.ts`). This runs first, before anything else on every message. It handles crisis language (self-harm, suicide), emergencies (chest pain, stroke signs, heavy bleeding with collapse) and urgent situations. Its reply replaces the normal answer. Its rules and scenarios are described in [MUSE_ENGINE.md](MUSE_ENGINE.md).
2. **Symptom escalation rules** (`muse/menopause/ontology.ts`). These run inside the symptom interview. A rule fires only when two things are true:
   - the related symptom has been reported;
   - the user's words, or her answer to a red-flag question, match the warning sign.

   Each rule is shown once per conversation, above anything else in the reply.
3. **Red-flag questions** (`muse/menopause/questions.ts`). These are questions such as `palp-red-flags`, `joint-red-flags`, `heavy-check` and `urinary-burning`. They get a higher safety weight in the question score (`0.35·relevance + 0.3·information gain + 0.25·safety − 0.2·burden`). For a symptom with warning signs, they are asked early.

## Escalation rule catalogue

| Rule | Level | Fires on (summary of the pattern) | Symptoms it applies to | Source |
|---|---|---|---|---|
| PALP_EMERGENCY | Emergency | chest pain, shortness of breath, fainting, passing out | palpitations, panic episodes, breathlessness, fainting | NHS: Heart palpitations |
| STROKE_SIGNS | Emergency | face drooping or numb, arm weak or numb, slurred speech, double vision, one side weak | dizziness, pins and needles | NHS: Stroke |
| HEADACHE_EMERGENCY | Emergency | worst or sudden severe headache, thunderclap, stiff neck, confusion, after a head injury | headaches, migraine | NHS: Headaches |
| JOINT_URGENT | Urgent (same day) | hot, red or swollen joint; joint pain with a high temperature or shivers | joint pain, shoulder pain | NHS: Joint pain |
| HEAVY_URGENT | Urgent (today) | soaking through every hour; heavy bleeding with dizziness, faintness or breathlessness | heavy bleeding | NHS: Heavy periods |
| UTI_URGENT | Urgent | blood in pee, high temperature, shivering, back or side pain | recurrent UTI, urinary frequency, urgency | NHS: UTIs |
| PELVIC_URGENT | Urgent | sudden, severe or unbearable pain; pain with a high temperature | pelvic discomfort, painful sex | NHS: Pelvic pain |
| SWEATS_GP | See a GP | night sweats with weight loss, high temperature, cough or diarrhoea | night sweats, sweats disrupting sleep | NHS: Night sweats |
| BLEED_GP | See a GP | bleeding heavier or more than before, between periods, after sex | heavy bleeding, bleeding change, spotting | NHS: Menopause symptoms |
| MOOD_GP | See a GP | feeling this way most days for two weeks or more | low mood, anxiety, loss of interest, reduced enjoyment, tearfulness | WHO: Depression |
| MEMORY_GP | See a GP | getting worse, others have noticed, getting lost, confusion | brain fog, forgetfulness, word-finding | NHS: Memory loss |
| STIFF_GP | See a GP | stiffness for more than 30 minutes or all morning | joint pain, stiffness, morning stiffness | NHS: Joint pain |
| FAINT_GP | See a GP (urgently in some cases) | fainted, passed out, collapsed | dizziness, fainting | NHS: Fainting |

The exact regular expressions are in `ontology.ts`. The source links and the dates they were checked are in `muse/data/sourceRegistry.ts`.

## Blood without a location

When a message mentions blood or bleeding without saying where ("I saw blood stains"), Muse doesn't guess. It gives the emergency signs and asks where the blood was. Each answer chip leads to the right advice:

| Where | What Muse does | Source |
|---|---|---|
| Underwear, between periods | Vaginal bleeding information; the interview's bleeding rules apply | MedlinePlus, NHS |
| In pee | Urgent: ask for an urgent appointment, even if it happened once | NHS: Blood in urine |
| Coughing up | Urgent; emergency number if it's more than a few spots, or with breathlessness or chest pain | NHS: Coughing up blood |
| Black or dark red poo, bloody diarrhoea | Urgent; emergency number if bleeding won't stop or there are large clots | NHS: Bleeding from the bottom |
| After menopause | Should be checked by a clinician soon | NHS: Postmenopausal bleeding |

## Content rules the code enforces

- **No diagnosis.**
  - Patterns say things like "a recognised pattern of an underactive thyroid" and "what a conversation can't tell". They never say "you have".
  - Emotional symptoms carry a `notADiagnosis` note, and validation fails without one.
- **No invented numbers.**
  - Muse gives no probabilities, risk scores, sensitivity, specificity or confidence values. None has been validated, so none is shown.
  - `validate.ts` rejects `%` and "probability" in the knowledge base.
  - The tests check patterns and alternatives.
- **No deficiency conclusions.** When someone asks "Could it be a deficiency?", Muse says symptoms alone can't show one. It explains which blood tests a clinician may consider, and asks whether she has had any recently.
- **No supplement or medication changes.** Muse never recommends starting a supplement, taking high doses or stopping a medicine. When someone asks "Should I take iron?", Muse says not to start because of symptoms alone.
- **Not everything is menopause.**
  - Every symptom stores alternative explanations and an evidence level. The levels are:
    - listed in national guidance;
    - observational;
    - preliminary;
    - insufficient;
    - not applicable.
  - Two kinds of entry don't need alternative explanations: bone density, which is found by a scan, and induced menopause, which is itself the cause.
  - "Listed in national guidance" is used only when the NHS menopause symptoms page lists the symptom.
- **Only what she said.** The summary for a doctor lists only:
  - the symptoms she reported;
  - the symptoms she said she doesn't have;
  - her answers;
  - the questions she chose to skip.

  Muse never fills in a missing value.

## Verification

- `src/__tests__/menopause-intelligence.test.ts`: knowledge validation, detection and negation, question ordering, escalations, and checks that there is no diagnosis, probability or supplement advice.
- `src/muse/eval/scenarios.ts`: 230 scenarios (318 turns), including interview safety cases. One example: palpitations, then "yes, with chest pain", gives an emergency reply. A crisis message in the middle of the interview still goes to crisis support.

These tests check that the rules behave as written. They do **not** show that the rules are clinically complete or correct. That needs review by a qualified clinician, which has not happened.

## Before any real-world use

- Review by a clinician of every rule, every evidence level and the wording.
- A process to re-check the sources (each entry records when it was reviewed).
- Testing with real users under appropriate ethics and privacy arrangements.
