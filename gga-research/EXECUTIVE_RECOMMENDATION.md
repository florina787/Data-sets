# Executive recommendation

**Date:** 2026-12-26. **Status:** research only. No code, no model runs, no submission, rules not accepted.

## The decision

Build a **hierarchical agent in which a large open model writes and repairs small controllers, and a 5 Hz CPU loop plays**. Add one original component: **single-life system identification**, which fits how the game responds to our inputs and uses that to choose and tune controllers while play continues.

Go ahead only if a top-five finish is a stretch goal. **The realistic chance is about 3%.** The project is still worthwhile for a publishable method, a strong ranking and reusable agent technology.

## Five facts that drive it

1. **The visible games are worth nothing privately.** Public scores around 0.37–0.43 mean only about **0.14–0.17 per hidden game**. One participant measured 0.139 directly.
2. **The field is on a plateau.** 68 submissions of 19 variants of the common design could not be told apart.
3. **Speed is quantised.** Replies between 160 and 330 ms all land at 400 ms. Only CPU code reaches the full 5 Hz.
4. **Programs beat per-action calls** in several recent papers, for open models too. Training on games gave little or no transfer.
5. **Noise is large.** One leaderboard run cannot resolve a gain below about 0.05.

## The nine questions

**1. Strongest architecture we can realistically build?**
A 5 Hz CPU perception-and-control loop; one open model (Qwen3.8-Flash-Next first) used for event-triggered fast calls and for background coaching; a CPU lab that tests and tunes several controller drafts; and a keeper that only promotes a controller on real score.

**2. What makes it better than the official starters?**
They act about 0.7 times a second on a view 1.4 s old, with no plan, almost no memory and no idea whether they are winning. Ours acts 5 times a second on a view 0.2 s old, thinks in the background, reads the score and keeps what works.

**3. How will it generalise to 28 unseen games?**
It carries procedures, not game knowledge: find the player, measure the effect of a key, read the score, test a controller. There is no per-game code. If a module fails, the agent falls back to something simpler.

**4. Most promising original innovation?**
Value-gated probing plus a delay-aware fitted model that **judges** controller drafts instead of playing, all inside one live scored episode. We found no system that combines these, in a limited search. Each part alone has prior art, and the closest public experiment showed no gain.

**5. What first?**
Inspect the kit, then build state tracking, the input ledger, the score reader and the paired test bench. Then perception. The original component comes last, behind a switch.

**6. Which experiments prove it?**
E6 (would perfect perception and numbers help at all?), E7 (one draft or four?) and E8 (does the fitted model rank controllers correctly, and raise scores?), on held-out games with paired repeats. Then at least three hidden-only submissions.

**7. Biggest reasons we could lose?**
Late start, weak perception, an idea that does not pay, too little GPU time to measure anything, and an unlucky set of 16 games.

**8. How to maximise the private score?**
Turn zeros into partial scores. Handle turn-based games separately, since they yield almost nothing today. Bank a good score, then take risks, once best-value scoring is confirmed. Ignore the visible games. Choose two finals on pooled evidence that fail in different ways.

**9. Realistic probability of a top-five finish?**
**About 3%, plausible range 1–6%.** This is a judgement, not a calculation.

| Evidence | Revised estimate |
|---|---|
| Rules not accepted, or no stable run by 18 January | <1% |
| Hidden mean ≥0.20 on 1 February | about 6% |
| Hidden mean ≥0.27 by 15 February, repeated 3 times | about 15% |
| Hidden mean ≥0.33 by 22 February, repeated 3 times | about 35–40% |
| Merging with a team already in the top 20 | about 10–15% |

Even a true top-five agent is not safe. In our resampling of the official benchmark, about 40% of a public top five dropped out of the private one. Today's fifth place implies about 0.325 on hidden games, 2.3 times the public plateau, and the bar will rise.

## Milestones (hidden-game mean)

| Gate | Date | Target |
|---|---|---|
| G1 | 18 Jan | ≥0.13, stable |
| G2 | 1 Feb | ≥0.20 |
| G3 | 15 Feb | ≥0.27 |
| Contender | 22 Feb | ≥0.33 |

## Decisions needed from the entrant

1. **Accept the competition rules?** It is binding and only the account holder can do it. It unlocks the kit. Deadline 22 February.
2. **Where should this work live?** This repository is public, so anything pushed here is visible to rivals. We recommend a private one.
3. **Solo or merged?** Few submissions make us an easy partner. Merging with a strong team is the largest single improvement in the odds.
