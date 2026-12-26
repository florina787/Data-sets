# Competition intelligence

Sources: official Overview, Data, Rules and leaderboard pages at <https://www.kaggle.com/competitions/generalist-gaming-agent>, read 2026-12-26 (quality A), unless marked otherwise.

## 1. Facts

| Item | Value |
|---|---|
| Host / sponsor | GARC / The Trustees of Princeton University [V] |
| Start | 2026-11-23 |
| Entry and team-merger deadline | 2027-02-22 23:59 UTC |
| Final submission deadline | 2027-03-01 23:59 UTC (65 days after this snapshot) |
| Prizes | $16k / 12k / 9k / 7k / 6k, five prizes, $50k in total |
| Teams | 3,690 at the snapshot |
| Team size | up to 5 |
| Submissions | **1 per day since 2026-12-21** (was 5), 2 final selections ([#771151](https://www.kaggle.com/competitions/generalist-gaming-agent/discussion/771151)) |
| Format | Notebook only, ≤9 h, internet off, RTX Pro 6000 (96 GB) available |
| Games | 32 games, 10 genres, 10 minutes of game time each |
| Visible games | `asteroid_capitalist` (Action), `blarglike` (Adventure), `cavebots` (Strategy), `off_line` (Racing) |

## 2. Scoring

```
score_i = clip((value_i - floor_i) / (human_i - floor_i), 0, 1)
public  = mean over 16 games, INCLUDING the 4 visible games
private = mean over the other 16 games, with NO visible game
```

- The floor is the value reached by doing nothing. Scores are capped at the human baseline [V].
- A 90 s decision timeout ends the game "with its best score so far" [V]. Participants who read the harness say it keeps the **best value reached during the whole episode** [R, D: [score anatomy](https://www.kaggle.com/code/arizalfirdaus123/gga-score-anatomy-and-qwen-stack-explained), [practice arena](https://www.kaggle.com/code/mansiaggarwal88/gga-practice-arena-test-agents-on-41-open-games)]. We must confirm this in the kit. If true, dying after a good run costs nothing except time.
- The agent never receives its score. It must be read from pixels [V].
- The final rank uses the better private score of the two selected submissions [V]. A tie goes to the earlier entry.

### What the scoring implies

1. **The visible games are worth nothing privately.** Scripted solvers for them can add at most 4/16 = 0.25 to the public score and 0 to the private one.
2. **The cap rewards breadth.** Going from 0 to 0.3 on a game is worth as much as going from 0.7 to 1.0, and superhuman play earns nothing.
3. **Zeros dominate.** Across the 45 runs on the official benchmark site, 17 of 32 games have a median language-model score below 0.05 (recomputed from [results.json](https://generalistgaming.org), updated 2026-11-21; that site uses a different scale, optimal play instead of human play).

## 3. Official starters

| Starter | Design | Limits | Public score |
|---|---|---|---|
| [Gemma 4 31B](https://www.kaggle.com/code/martynaplomecka/gga-starter-gemma-4-31b-on-transformers) | One 768 px frame, one JSON action per reply, 1.25 s reply slot | No memory beyond the last action; acts on a world about 1.4 s old | ≈0.09 [R] |
| [Drex Max](https://www.kaggle.com/code/martynaplomecka/gga-starter-drex-max-decision-model) | 27B decision model, one forward pass over 255 fixed options | No timed programs or plans; coarse 15×13 click grid; revenue-limited licence | ≈0.058–0.073 [R] |

## 4. The official benchmark

[generalistgaming.org](https://generalistgaming.org) (Schink et al., 2026; paper announced, not yet published). Humans score 0.701. The best agent listed, GPT-6.2 Astra at medium effort, scores 0.332 at $9.32 per game. Decision models score 0.03–0.06.

Our recomputation [V]:

- The top 4 games supply 44% of the mean score and the top 8 supply 70%.
- Picking the best of all runs for each game gives only 0.425. Even an oracle ensemble of frontier agents is far below humans.
- More reasoning effort does not reliably help: medium effort beats high effort for the leading model.

These are frontier API models in a different harness. They are context, not a baseline we can run.

## 5. Public leaderboard snapshot

| Rank | 1 | 2 | 3 | 4 | 5 | 10 | 20 | 50 | 100 | 200 | 500 | 1000 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Public | 0.588 | 0.574 | 0.505 | 0.504 | 0.494 | 0.478 | 0.461 | 0.438 | 0.425 | 0.413 | 0.394 | 0.377 |
| Implied hidden mean* | 0.451 | 0.432 | 0.340 | 0.339 | 0.325 | 0.304 | 0.281 | 0.251 | 0.233 | 0.217 | 0.192 | 0.169 |

\* `(16·LB − 4)/12`, which assumes near-perfect solvers on the visible games. If a team does not use solvers, its hidden-game skill is **higher** than shown. We do not know which teams do.

**Direct check of that assumption [V, C].** One participant submitted the strongest public stack with the visible games skipped, split into turn-based and live games. The two parts scored 0.015 and 0.089, so the hidden-game mean is (0.015 + 0.089) × 16/12 = **0.139** ([probe data](https://www.kaggle.com/datasets/dariushafshar/gga-split-probe-results), probes BT1 and BL1). The full agent averages 0.369 over 7 submissions, which the formula above turns into 0.159. The two agree to within run noise.

## 6. How well does the public score predict the private one?

We resampled the 32 official games into 12 "public" and 16 "private" ones, 3,000 times, over the 48 published runs [V, our calculation]:

- One agent's private-minus-public difference has a standard deviation of **0.13**.
- Among the top 20 runs the median rank correlation is 0.68, and about **61% of the public top five stay in the private top five**.

Caveats: some runs are effort variants of one model, which are correlated, and the real split may be stratified by genre. Still, a public hidden-game lead of a few hundredths is weak evidence of private rank.
