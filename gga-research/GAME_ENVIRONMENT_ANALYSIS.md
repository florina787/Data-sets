# Game environment analysis

Main sources: the official Data page (A), host replies in [#769176](https://www.kaggle.com/competitions/generalist-gaming-agent/discussion/769176) (A), and participants' published measurements (C/D). We have not read the harness source, because the rules are not yet accepted.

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
| Browser recovery | A reload in mid-episode returns the game to its first screen while the clock runs on, and shows up as `reload` or `relaunch` in `last_action["dropped"]` | R ([notebook](https://www.kaggle.com/code/b05204047elias/the-game-restarted-your-agent-missed-it)) |

## 2. Latency is quantised

A reply takes effect at the first decision point after it arrives. The host quotes about 130 ms to catch the next point. A participant who ran the kit's own functions gives 199, 149 or 99 ms, depending on whether the handout lagged by 0, 1 or 2 frames ([notebook](https://www.kaggle.com/code/arizalfirdaus123/gga-score-anatomy-and-qwen-stack-explained)). With the host's figure:

| Reply time | Takes effect after | Decisions per second |
|---|---|---|
| ≤130 ms | 200 ms | 5.0 |
| 160–330 ms | 400 ms | 2.5 |
| 500 ms | 600 ms | 1.7 |
| 800 ms | 1,000 ms | 1.0 |
| 1,250 ms (starters) | 1,400 ms | 0.7 |
| 5 s | 5.2 s | 0.2 |
| 15 s | 15.2 s | 0.07 |

- **Going from 320 to 290 ms buys nothing.** Both land at 400 ms. This matches a reported failed trial of a 318→287 ms actor.
- **Only sub-130 ms control reaches 5 Hz.** In practice that means CPU code or a very small model. The large open model does not get there.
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
7. **If best-value scoring holds, the objective is the maximum over attempts.** After a good attempt, higher-variance play is rational.
8. **About 3.4 hours of the 9 are not game time**, but the agent only gets control during games, plus start-up. Whether any un-clocked compute exists between games is unknown.
