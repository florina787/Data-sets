# Game environment analysis

Main sources: the official Data page (A), host replies in [#769176](https://www.kaggle.com/competitions/generalist-gaming-agent/discussion/769176) (A), **the competition kit, read on 2026-12-26 after the rules were accepted** (A), our own short live runs of it (marked "measured"), and participants' published measurements (C/D).

## 1. Interface

| Aspect | Fact | Label |
|---|---|---|
| Game rate | 20 frames per second | V |
| Decision points | Every 4 frames = 200 ms, so at most 5 Hz and 3,000 per game | V |
| Does the game wait? | **No.** Latency is wall-clock and is paid in game time | V |
| Image | JPEG at the viewport size, which differs by game; read `info["width"]` and `info["height"]` | V |
| Extra frames | `obs.frames` since the last decision, and `obs.history` with up to 8 earlier full-size frames | V |
| Text | `obs.info`: a description of the goal, the controls and the remaining time. Title and genre are given only for the visible games | V |
| Feedback | `obs.last_action`, including why an action was refused. **No score** | V |
| Audio | Not needed | V |
| Tools | click, move, drag, scroll, press_key, hold_keys, key_down, key_up, wait, `sequence`, `skip` | V |
| `sequence` | Up to 200 timed steps that run while the agent thinks | V |
| Replacement rule | Every reply except `skip` cancels whatever inputs are still running | V |
| Decision limit | 90 s, or the game ends with its best score so far | V |
| Errors | An exception or unusable reply becomes `skip` | V |
| Start-up | ≤15 minutes | V |
| Agent lifetime | One agent instance plays all 32 games in a row | V |
| New game signal | `elapsed_s` falls back near 0 | V |
| Reset | No rollback. The agent restarts a lost game itself, through the game's own menu | V |
| Browser recovery | If the page navigates away, or the browser crashes, the game reloads from its first screen, at least 5 s of game time pass, and `last_action["dropped"]` says `reload` or `relaunch`. Best score so far is kept | V (kit) |

## 2. Latency is quantised

A reply takes effect at the first decision point after it arrives. The kit rounds latency down to 50 ms frames and hands an observation out one frame after its decision point. We measured where replies of known delay land on `off_line` (96 replies, 6–7 per delay):

| Reply time | Takes effect after | Decisions per second |
|---|---|---|
| ≤100 ms | 200 ms (120 ms: 5 of 7 times) | 5.0 |
| 140–290 ms | 400 ms (320 ms: 6 of 7 times) | 2.5 |
| 340–500 ms | 600 ms | 1.7 |
| 800 ms | 1,000 ms | 1.0 |
| 1,250 ms (starters) | 1,400 ms | 0.7 |
| 5 s (calculated) | about 5.2 s | 0.2 |
| 15 s (calculated) | about 15.2 s | 0.07 |

- **Going from 320 to 290 ms buys nothing.** Both land at 400 ms. This matches a reported failed trial of a 318→287 ms actor.
- **Only control at 100 ms or less reliably reaches 5 Hz.** In practice that means CPU code or a very small model. The large open model does not get there.
- These runs had no network hop. The evaluation adds transport between two containers, so real budgets are slightly tighter.
- The value of speed is steep in reaction games. A perfect scripted player on `off_line` scored 0.825 with no added delay, 0.259 with 0.4 s and 0.118 with 1.25 s [R, [ozertuu](https://www.kaggle.com/code/ozertuu/gga-agent-0-429)].

## 3. The machine matters

The browser draws in software, on the CPU. On Kaggle's 4-core CPU machine three of the four visible games run at 0.37–0.46× real time. On the RTX machine (46 cores) all four run at 1.0×. The same no-model agent scored 0.198 from the CPU machine and 0.254 from the RTX machine, one run each [C, [game clock data](https://www.kaggle.com/datasets/dariushafshar/gga-split-probe-results)].

**Consequence:** our own CPU work (perception, replay workers) can slow the game and lose game time. Cap worker cores and log the render speed in every run.

## 4. Local runs

`pip install playwright==1.60.0 pillow`, then `GGA_HEADLESS=1 python -m gga.game --game off_line --agent path/to/agent.py --minutes 1`. It prints no score, so we need our own score readers.

## 5. Three regimes

| Regime | What happens while thinking | Best control |
|---|---|---|
| **Self-paced** (turn-based, puzzle, menus) | Nothing | Think longer, act once, check the result |
| **Benign real-time** (idle, clicker, builder) | Time is lost but the agent survives | Long programs, thinking in the background |
| **Hostile real-time** (shooter, runner, racing) | The agent dies | Reactive code at 5 Hz; the model only writes and repairs it |

This follows AutoPILOT's published split. Detection is not trivial: a "does the game wait for input?" test was reported wrong 37% of the time. We should hold a probability over regimes and use the safe default (treat as hostile) until evidence builds.

## 6. Constraints that decide the architecture

1. **No model call on the critical path in hostile games.** Even 290 ms costs 400 ms.
2. **Thinking is only free if something sensible is already running**, through `sequence` or a CPU controller.
3. **Never send a no-op by replying.** Use `skip`, or the running program is cancelled.
4. **Input attribution must be shifted by one reply**: the change seen now was caused by the *previous* program. Public agents had this bug.
5. **State handling needs three separate resets**: new game, in-game restart and browser reload.
6. **Outcome sensing is our job.** Without a score reader the agent cannot tell a good controller from a bad one.
7. **The score is the best reading of the whole episode** (V, kit: sampled every frame inside the page). The objective is therefore the maximum over attempts. Dying after a good attempt costs only time, so higher-variance play is then rational.
8. **Un-clocked time is short.** Before the first observation the game loads for at least 15 s off the clock. The agent process stays alive between games, so background threads can use roughly that gap for tidying memory. The next game's brief is not visible yet.
9. **Worlds repeat.** See section 7.

## 7. Repeatable worlds (kit, 2026-12-26)

- The evaluation gives every game its own **fixed random seed** (the organisers can change it between phases), and each page load restarts the random stream from that seed. The game runs on a virtual clock.
- Measured: two runs of `off_line` with the same inputs matched on **all 149 of 149** compared frames (30 s of play), and two runs of `blarglike` on all 59 of 59 (first 12 s only). Both used the kit's public default seed and identical input timing. Real runs differ because the agent's reply times differ.
- `off_line` lays the same course on every attempt (V, read in the visible game's build). The other three visible games are not checked, and nothing is known about the hidden ones.

**What follows [H]:** in games that rebuild the same level after a restart, what the agent learned on one attempt (where the pit is, when the enemy comes) stays true on the next. A **route memory** across attempts could be worth a lot in a 10-minute game, and it generalises because it is learned during play. In games that keep drawing from the random stream, a restart gives a new layout, so the agent must test for repetition, not assume it.

**Line we will not cross:** computing or guessing the evaluator's seeds to predict a game. The agent learns only from what it sees.

## 8. Other facts from the kit

- `obs.frames` holds all 4 frames of the last 200 ms, so motion is visible at 20 frames per second. JPEG quality is 85.
- A game's wall-clock slice is 14 minutes. On a machine that renders too slowly it ends 30 s early, with the best score kept.
- F5 is an accepted key name but did not reload the page in our test.
- An exception in the agent becomes `skip`. A decision over 90 s ends that game.
- The game order is fixed and does not follow names or genres.
- The kit ships **no score readers**, even for the visible games. Local runs are unscored.
- `python -m gga.scoring --run A --against B` compares two setups, paired by game, with a 95% interval.
