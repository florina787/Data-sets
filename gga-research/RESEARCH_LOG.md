# Research log

All work 2026-12-26 UTC. Read-only: nothing was submitted, no notebook was changed, no rule was accepted, no paid service was used.

## 1. What was done

| Step | Result |
|---|---|
| Official pages, leaderboard, notebook list, discussions through Kaggle's API | Read. 506 notebooks listed, about 30 opened |
| Competition files | **Refused (403): rules not accepted.** We did not look for copies elsewhere |
| Official starters | Both read in full |
| Official benchmark site data | Downloaded and recomputed |
| Papers | See the depth column in [RELATED_RESEARCH_AND_PAPERS](RELATED_RESEARCH_AND_PAPERS.md) |
| Participants' result datasets | Two downloaded and recomputed (split probes, 186 arena plays) |
| Novelty searches | Two targeted searches. No match for the full combination |
| Rate limits | Kaggle returned 429 several times. We slowed to one request at a time and did not re-download files |

## 2. Calculations

| Number | Method |
|---|---|
| Implied hidden mean | `(16·LB − 4)/12`, assumes solvers score 1 on the 4 visible games |
| Measured hidden mean 0.139 | Probes BT1 0.015 + BL1 0.089, × 16/12. One run each |
| Leaderboard SD 0.019 | Probes P10 to P10g: 0.371, 0.381, 0.353, 0.371, 0.337, 0.378, 0.394 |
| Smallest visible difference | `1.96 · 0.019 · sqrt(2/n)`: 0.053, 0.037, 0.030, 0.024 for n = 1, 2, 3, 5 |
| Best-of-n inflation | Simulated normal maxima: +0.022 for 5, +0.036 for 20, +0.045 for 68 |
| Latency table | Host's 130 ms cutoff and the 200 ms grid |
| Pairs needed | `((1.96 + 0.84) · 0.474 / effect)²` from 64 paired plays |
| Public to private agreement | 3,000 random 12/16 splits of the 32 official games over 48 published runs |
| Probability of top five | Judgement. No model behind it |

A smaller pooled estimate of leaderboard noise also exists: 0.0085 per run, 95% interval 0.005 to 0.021 ([source](https://www.kaggle.com/code/arizalfirdaus123/gga-score-anatomy-and-qwen-stack-explained)). The host says 0.001 to 0.01. We plan with the larger figure.

## 3. Conflicts between sources

| Topic | Versions | Our position |
|---|---|---|
| Cutoff for the next decision | Host: about 130 ms. Participant reading the kit: 99 to 199 ms | Design for ≤100 ms and ≤330 ms |
| Run-to-run noise | 0.0085 or 0.019 | Use 0.019 |
| Does planner effort help? | ViCoR: yes for its design, no for VISTA. Benchmark site: not reliably | Test it (E13) |
| Appearance tracking | Far better tracking, little leaderboard change over 2 runs | Necessary, perhaps not sufficient |

## 4. Unresolved questions

**Need the kit**
1. Is the score the best value over the episode, for every game?
2. Does any un-clocked time exist between games or at the first observation?
3. Exact effect of a browser reload on the clock and score.
4. JPEG quality, and how closely `obs.frames` samples the motion.
5. Is a game's wall-clock slice fixed if rendering is slow?

**Need the hosts**
6. Are weight updates across games allowed?
7. Is the Qwen Community License acceptable for a prize?
8. Is there a readiness check at 15 minutes?
9. How are games handled that scroll outside the window?

**Need the account holder**
10. Rules acceptance, eligibility, team plans, weekly RTX quota.

**Probably not knowable now**
11. What the top teams run, and whether they use solvers.
12. The genres of the private games.

## 5. Confidentiality

This repository is public. These files hold no competition data and no harness code, but they do reveal strategy. They were committed locally and **not pushed**, pending the owner's decision.
