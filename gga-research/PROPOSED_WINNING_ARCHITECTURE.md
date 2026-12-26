# Proposed architecture

Working name: **Probe, Fit, Shadow, Commit**. Everything here is a design proposal [Rec] built on hypotheses [H]. Nothing has been implemented or measured.

## 1. One-paragraph summary

A 5 Hz CPU loop always controls the game. A large open model never sits in that loop. It watches, reasons in the background, names the objects and writes several small controllers. A CPU "lab" checks those controllers against recorded play, fits their numbers to what the game actually did, including our own delay, and proposes the best one. Only a controller that wins real score keeps the job. In games that wait for input, the same system slows down and thinks properly.

## 2. Layout

```
             every 200 ms, ≤100 ms, CPU only
 obs ─► [1 Episode state] ─► [2 Perception] ─► [3 Active controller] ─► action / skip
            │ new game,          │ objects,           ▲       │ handoff
            │ restart, reload    │ score, lives       │       ▼
            ▼                    ▼                    │   [4 Fast VLM call]  ~300 ms, on events only
        [5 Ledger: every input, when it landed, what changed]
                                 │                    │
        ┌────────────────────────┴──────┐             │ promoted controller
        ▼                               ▼             │
 [6 Coach: background reasoning] ─► [7 Lab: replay, fit, shadow test] ─► [8 Champion keeper]
        │ goals, object boxes,          (capped CPU workers)               (real score decides)
        │ 3–4 controller drafts
        ▼
 [9–10 Memory: this game's attempts; helper code and lessons across games]
```

## 3. Components

**1. Episode state.** Tells apart a new game (`elapsed_s` drops), a restart inside the game, and a browser reload (`dropped`). Each has its own reset rule. The current screen's caches never survive any of them.

**2. Perception.** Game-area crop; connected components and motion; **appearance templates** seeded from boxes the coach draws and re-checked at every coach reply; digit reading for score and lives, constrained by "scores rarely jump". Every estimate carries a confidence. The player object is found by correlating motion with the ledger, then confirmed by the coach.

**3. Active controller.** Restricted Python, `control(state) -> action or skip`, hard limit 100 ms, run in a separate process with a watchdog. If it crashes or stalls, a safe default takes over.

**4. Fast VLM call.** Triggered, not periodic: unknown screen, menu, no progress, controller handoff, low perception confidence. Constrained decoding to the action grammar. Must finish within about 300 ms to land at 400 ms.

**5. Ledger.** For each input: sent time, landing point, observed change. Attribution is shifted to the program that was really running. This is the data source for everything below.

**6. Coach.** Same model weights, reasoning on, lower priority than the fast call. Output is a schema: regime, goal, score location, object boxes, hypotheses about rules, and **3–4 independent controller drafts with named numeric parameters and bounds**.

**7. Lab.** Runs on capped CPU workers:
  - *Replay check*: does the draft run, find its objects and act on recorded frames?
  - *Fit*: estimate a small set of numbers from the ledger, such as speed per key, gravity, jump height and input delay, using robust regression.
  - *Shadow test*: roll each draft forward in the fitted model from recorded states. Rank drafts and tune their numbers with a short derivative-free search.
  - *Honesty gate*: if the fitted model does not predict held-out frames better than "objects keep moving as they were", it is not used, and drafts are ranked by the replay check alone.

**8. Champion keeper.** The best controller by **real** score stays. A challenger gets a bounded trial at a safe moment, usually after a death. Only the best moment of the game counts, so risk rises once a good score is banked.

**9. Attempt memory.** Records what happened where and when on each attempt. If two attempts open identically, the level is treated as repeating and known hazards are used; if not, the memory is dropped.

**10. Cross-game memory.** Generic helper functions that worked, measured latency, start-screen tricks and short failure lessons. No weight updates. Off by default if the hosts rule against it.

## 4. Regimes

| Regime | Controller | Model use | Probing |
|---|---|---|---|
| Self-paced | One action, wait for the screen to settle, verify | Full reasoning per move; search in code if a board can be read | Cheap and safe |
| Benign real-time | Long programs, routine loop | Background coaching | Cheap |
| Hostile real-time | 5 Hz code | Background only, plus event calls | Only when the value is high; piggyback on normal play |

Default is *hostile* until evidence accumulates.

## 5. A 10-minute hostile game, as planned

| Time | Activity |
|---|---|
| 0–10 s | Start the game with the opening probes; read the brief |
| 10–30 s | Safe generic controller plays while each named key is tried once; the coach drafts |
| 30–60 s | First draft goes live after its replay check; numbers fitted from the ledger |
| 1–5 min | Champion plays. Drafts are repaired after deaths |
| 5–10 min | Champion returns after each failed challenger. Risk rises if the score is banked |

## 6. What is better than the starters

| Official starter | This design |
|---|---|
| Acts 0.7 times a second on a 1.4 s old view | Acts 5 times a second on a 0.2 s old view in hostile games |
| One action, no plan | Programs, controllers and background reasoning |
| No memory beyond the last action | Ledger, champion, cross-game helpers |
| Cannot tell if it is winning | Reads score and lives, keeps what works |
| Blind to restarts | Explicit state handling |

Against the **public stack**, which already has a coach and controllers, the difference is narrower: appearance-based perception, several drafts, fitted numbers and selection by real outcome.

## 7. Generalising to 28 unseen games

- No per-game code. The visible games run through the same path, and are a small part of the dev set.
- The knowledge that transfers is **procedural**: how to find the player, measure a jump, read a score and test a controller.
- Shared primitives (track, intercept, avoid, align, path on a grid, search a board) are composed per game by the coach.
- Every module fails to something simpler. With no perception the agent is roughly the public stack, not nothing.

## 8. Minimum version to build first

1. Episode state, ledger, watchdog, score reader.
2. Public serving stack, kept separate with its notices, plus fast call and coach.
3. Appearance tracking and controller runtime.
4. Champion keeper.
5. **Only then** multiple drafts, fitting and shadow tests, each behind a switch so it can be ablated.

Steps 1–4 are engineering that competitors partly have. Step 5 is the bet.
