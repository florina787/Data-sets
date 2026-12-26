# Competitor intelligence

Based on public notebooks, discussions and participant datasets, read 2026-12-26. **What the leading teams actually run is not public.** Nothing here should be read as a claim about it.

## 1. The dominant public design

Nearly every public notebook between 0.32 and 0.43 is one lineage (nihilisticneuralnet, lightningv08, kozykappa, kindasomethin, ozertuu, with Daniel Franzen's serving stack):

- **Model:** Qwen3.8-Flash-Next (125B mixture of experts, about 6B active), 4-bit, on a patched SGLang, with a draft model for speculative decoding.
- **Actor:** one image, no reasoning, about 280–320 ms, writes a short command program.
- **Coach:** the same model reasoning in the background, every 15 s or so.
- **Controller:** Python written by the coach, run at 5 Hz over colour and motion blobs.
- **Extras:** opening-screen probing, crop to the game area, a turn-based mode.
- **Visible games:** [huikang's](https://www.kaggle.com/code/huikang/gga-public-solver) scripted solvers.

## 2. It is on a plateau

| Evidence | Finding | Quality |
|---|---|---|
| [goodpjw2008](https://www.kaggle.com/code/goodpjw2008/gga-many-versions-no-clear-gain-lb-0-414): 68 submissions, 19 versions, 5 code bases | Mean 0.362, SD 0.019, versions indistinguishable (p = 0.64). The 0.414 in the title is the best of 68 | D, detailed |
| [dariushafshar](https://www.kaggle.com/datasets/dariushafshar/gga-split-probe-results): the 0.415 notebook resubmitted 7 times | Mean 0.369, SD 0.019, range 0.337–0.394 | C, recomputed |
| Same data: tell the coach which play scored best | 4 paired blocks, mean change −0.0075 | C, recomputed |
| Same data: a stall guard published as a gain | Read 0.324 and 0.335, below the unmodified agent | C |
| [mansiaggarwal88](https://www.kaggle.com/datasets/mansiaggarwal88/gga-arena-186-plays): 186 local plays | No fix reached significance, e.g. +0.125 [−0.06, +0.31] on 24 pairs | C, recomputed |
| [asteriospanoras](https://www.kaggle.com/code/asteriospanoras/gga-best-public-agents-explained-in-pictures) resubmitting others' notebooks | 0.429 on the page, 0.361 when rerun | D |

**Published scores are mostly lucky maxima.** With SD 0.019, the best of 20 runs of an unchanged agent is expected to sit 0.036 above its mean.

**The plateau is about 0.14 on hidden games** (measured directly: 0.089 from live games, 0.015 from games flagged as turn-based).

## 3. Weaknesses in the public design, and what they suggest

| Weakness | Evidence | Opening |
|---|---|---|
| **Controllers cannot see.** The "which object is me?" helper did not identify the player in about 22 requests over 10 games; colour tracking was right in 56 of 158 checks | goodpjw2008 | Appearance tracking got 147 of 158 right in the same test. But the leaderboard read was 0.382 on two runs, so perception alone is not proven to be enough |
| **Large numeric errors in written code.** Speeds, delays and thresholds are guessed from screenshots | H, supported by *Code to Control* | Fit the numbers from recorded frames |
| **Zeros persist.** 15 of 45 open games stayed at the do-nothing score after 2 minutes; of 9 replayed for 10 minutes, 4 stayed there | mansiaggarwal88, recomputed | Diagnose by cause: start screen, wrong control, wrong goal, no perception |
| **The last two thirds are wasted.** In 10-minute plays, the median last improvement left 68% of the episode unused (15 plays) | same | Keep the best controller; use the rest for challengers |
| **Weak outcome signal.** Score reading was exact 54–62% of the time | ozertuu | A better score reader is reusable everywhere |
| **Turn-based games are nearly untouched** (0.015 of the score) | split probes, one run | Long, careful thinking costs little there |
| **One sample of each controller** | design | Several independent drafts, then selection (*Think Offline*) |

## 4. Designs that have not done well

- A trained 5 Hz game model (Lumine 2) alone: 0.092; with a coach 0.114; with CPU perception 0.123 [R, [#769714](https://www.kaggle.com/competitions/generalist-gaming-agent/discussion/769714)].
- CPU rules with no model: 0.004 on hidden games (C).
- Smaller and faster language models: Gemma 26B scored 0.036 against 0.091 for the 31B starter [R].
- Third-party "0.87" claims on self-made game sets do not predict the leaderboard.
- Replay-tested controllers, goodpjw's "lab" version: 0.371 over 7 runs, no visible gain. **This is the closest public test of part of our idea, and it was null.**

## 5. Leaderboard shape

Two teams are clear of the field (0.588, 0.574), then a group from 0.505 to 0.46 fills ranks 3 to 20. That spread is wider than run noise, so those teams have probably found something the public notebooks lack. One specialist reported raising local results from 64 to 82% with no leaderboard gain ([#765426](https://www.kaggle.com/competitions/generalist-gaming-agent/discussion/765426)).

## 6. How we can differ

1. Treat it as **measurement and control**, not prompting.
2. Work on **zeros** and on **perception and numbers inside controllers**.
3. Use **paired evaluation on held-out games** with enough repeats. Few public teams do.
4. Ignore the visible games.
