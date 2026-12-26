# Experimental roadmap

## 1. Measurement comes first

| Fact | Source | Consequence |
|---|---|---|
| Leaderboard SD ≈0.019 for one agent | C, 7 repeats; D, 68 runs | One run each cannot show a difference under about **0.053**; three each, about **0.030** |
| Three identical local plays differ by a median of 51% of the best | C, 16 cases | One play per game is close to useless |
| Paired relative difference has SD 0.47 | C, 64 pairs | 80% power needs about **176 pairs for a 10% gain, 44 for 20%, 20 for 30%** |
| One submission per day | V | At most ~65 leaderboard reads remain |

So we hunt for **large** effects (≥20%), and use per-module metrics, which are far less noisy than game scores.

## 2. Test games

- Start from [54 open jam games](https://www.kaggle.com/datasets/alexchilton/gga-open-jam-games-test-set) and the [practice pack](https://www.kaggle.com/datasets/teddybrown414/gga-practice-pack). Check each licence. 21 of the 54 had no usable scoring when published.
- Target at least 30 scored games. Split **by game**: 18 dev, 12 held-out, balanced over regime and genre. Open the held-out set only at gates.
- Our own reference scores must come from real human play, not from random agents.
- The 4 visible games are dev games with no solver, and are never tuned for alone.

**Protocol:** full 10-minute runs; variants interleaved on the same machine; equal seeds where possible; at least 3 repeats; bootstrap intervals over games; predictions written down before each run.

## 3. Experiments

| # | Experiment | Measure | Success criterion | If it fails |
|---|---|---|---|---|
| **E0** | Inspect kit, confirm scoring, timing and reload semantics | Checklist in the research log | **Done 2026-12-26** for scoring, timing, reloads and seeds | – |
| **E1** | Reproduce the Gemma starter and one public stack, hidden games only | Leaderboard and local score | Within 2 SD of the published means | Fix our setup before anything else |
| **E2** | Harness soak test: 32 games back to back | Crashes, render speed, latency tail | 0 crashes, speed ≥0.98, controller 95th percentile ≤100 ms | Blocker |
| **E3** | Score and life reader | Exact-read rate on labelled frames | ≥90% on ≥80% of games with visible scores | Fall back to change-only signals |
| **E4** | Player and object tracking | Correct-object rate on labelled frames | ≥90% held-out (public: 35% colour, 93% appearance) | Try a small encoder |
| **E5** | Zero triage | Games above the do-nothing score | Halve the zeros on held-out games | Re-examine start screens and goals |
| **E6** | *Ceiling test*: hand-labelled perception and hand-tuned numbers | Score against automatic versions | Gap ≥30% | **Stop the fitting work.** The bottleneck is planning |
| **E7** | 1 vs 4 independent drafts, chosen by replay | Paired score | ≥20% gain | Keep one draft |
| **E8** | Fitted model: off, fit only, fit + shadow ranking | Prediction error; **rank agreement with real score**; paired score | Rank correlation ≥0.4 and ≥15% gain | Drop to E7 |
| **E9** | Event-triggered vs periodic fast calls | Paired score, coach throughput | No loss, ≥1.5× coach output | Keep periodic |
| **E10** | Champion keeper and risk schedule | Paired score, time of last improvement | ≥10% gain | Keep plain retention |
| **E10b** | Attempt memory: share of dev games that replay the same level; memory on or off | Repeat rate; paired score | ≥30% of games repeat and ≥10% gain on them | Drop it |
| **E11** | Self-paced mode with board search | Score on turn-based games | ≥2× the baseline | Use longer reasoning only |
| **E12** | Cross-game memory: on, off, shuffled order | Paired score, second half of the run | Gain with no harm on any regime | Ship it off |
| **E13** | Model bake-off | Paired score, latency | ≥10% gain to switch | Keep the primary |

E6 is the key experiment. It is cheap and can kill the main idea before we build it.

## 4. Schedule

| Dates | Work | Gate |
|---|---|---|
| 26 Dec – 5 Jan | E0 (done), test-game licences and score readers | Kit understood |
| 6–18 Jan | E1, E2, E3. First submission | **G1:** stable run, hidden mean ≥0.13 |
| 19 Jan – 1 Feb | E4, E5, E6, E11 | **G2:** hidden mean ≥0.20. Decide whether to continue E8 |
| 2–15 Feb | E7, E8, E9, E10 | **G3:** hidden mean ≥0.27 over ≥3 submissions |
| 16–22 Feb | E12, E13, held-out opening. Merge decision by 22 Feb | **G4:** gain holds on held-out games |
| 23 Feb – 1 Mar | Freeze. Repeat finalists. Select two | Two valid finals |

At G2, below 0.17 means the plan is not working. Change it or stop.

## 5. Failure analysis

After each round, label every low-scoring game with one primary cause: *did not start, wrong goal, wrong control, did not see, wrong number, too slow, state lost, no plan, unsolvable*. Work on the largest class next. Report results per regime, never as a single mean.

## 6. Using submissions

- Skip the visible games in measurement runs, so the score × 16/12 is directly the hidden mean.
- Submit only changes that passed locally. Repeat finalists at least 3 times.
- **Final two:** the version with the best *pooled* evidence, and a second strong version that fails differently. Never the single luckiest run.

## 7. Final validation checklist

Clean offline run from a fresh notebook · start-up under 12 minutes · 32-game soak without a crash · forced model-server failure falls back safely · no visible-game shortcuts in the general path · licences and notices complete · documentation rebuilds the result.
