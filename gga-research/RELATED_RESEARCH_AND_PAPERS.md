# Related research and papers

All papers below are preprints unless noted. "Read" means we read the main text for this dossier. "Abstract" means only the abstract or search summary. "Background" means general knowledge that was not re-checked here.

## 1. The most relevant finding

Four recent papers point the same way: **in real-time games, letting the model write programs or detectors that run without it beats calling it for every action**.

| Work | Date | Result | Depth |
|---|---|---|---|
| **AutoPILOT** ([2611.28202](https://arxiv.org/abs/2611.28202), UIUC) | v2 2026-11-25 | 120 browser games. The model picks a single act, a timed macro or a closed-loop controller. With GPT-6.1 Sol in real time: 68.6% success vs 38.3% for VISTA, which calls the model for each action. **The gain holds for open models**: DeepSeek-V4.1-Flash 20.0→39.2%, Hy4-flash 3.3→32.5%, GLM-5.3-Flash 3.3→18.3% | Read |
| **ViCoR** ([2611.18723](https://arxiv.org/abs/2611.18723)) | v3 2026-12-24 | The planner writes detectors and guides; events trigger a fast VLM call. On GameWorld (34 games) with Qwen3.8-Flash-Next: progress 58.4 vs 53.4 VISTA, 42.8 AgileThinker, 37.1 Code-to-Control. Tolerates 500 ms of extra delay | Read |
| **Think Offline, Act in Real Time** ([2611.24590](https://arxiv.org/abs/2611.24590)) | 2026-11-18 | 170 tasks. Qwen3.8-27B writing code between attempts reaches 47.8% progress; a trained 2B real-time controller reaches 30.9%. **Best of four independent developers: 65.2%; four that review each other: 59.8%** | Read |
| **PlaySmith** ([2611.35702](https://arxiv.org/abs/2611.35702)) | 2026-11-26 | Builds a code world model from pixels (observer, action-conditioned displacement, predictor) and plans with it. 8 browser games. Per-step latency 4.5→0.29 s | Read |

Important limits for us:

- **Code alone is not enough.** In ViCoR's own test, the pure code method (Code-to-Control, 37.1) lost to the per-action agent (VISTA, 53.4). Code plus model calls at the right moments won.
- *Think Offline* allows up to eight separate one-minute attempts. PlaySmith uses a one-time construction budget and freezes its modules before testing. **We get one live 10-minute episode, and thinking spends it.**
- ViCoR's event-triggered calls beat both pure rules (58.8 vs 48.0) and constant polling (42.3), but only on 4 games.
- AutoPILOT's margin comes mostly from its two tools: they account for 28 of 38 extra wins. Even with the clock paused it beats VISTA, so latency explains only part of the gap.

## 2. Real-time benchmarks

| Work | Date | Takeaway | Depth |
|---|---|---|---|
| **QuickGameBench** ([2612.40075](https://arxiv.org/abs/2612.40075)) | 2026-12-23 | 20 one-minute games. Humans 0.793; every API or local harness ≤0.126. **Reinforcement learning on 10 games gave no transfer to 14 held-out games: 0.117 vs 0.115.** Constrained decoding and serving one game at a time raised zero-shot from 0.099 to 0.270 | Read |
| **The World Won't Wait / TORSI** ([2610.20665](https://arxiv.org/abs/2610.20665)) | 2026-10-14 | Paused and live scores differ sharply. Offline teacher guidance raised a decision model from 13.5 to 24.2 | Read |
| **Gym-Anything-RT** ([2610.37567](https://arxiv.org/abs/2610.37567)) | 2026-10-27 | 100 minigames. A frontier model scores 9% live, 75% paused and 31% with code | Read |
| **GameWorld** ([2604.07429](https://arxiv.org/abs/2604.07429)) | 2026-04-08 | 34 browser games, 170 tasks | Read |
| **AgileThinker** ([2511.04898](https://arxiv.org/abs/2511.04898), ICLR 2026) | 2025-11-07 | Runs a reactive and a planning thread in parallel | Read |
| **VideoGameBench** ([2505.18134](https://arxiv.org/abs/2505.18134), Princeton) | 2025-05 | Vision-language models lose to latency in real-time games | Abstract |

## 3. Learned game policies

| Work | Date | Relevance | Depth |
|---|---|---|---|
| **Lumine 2** ([2612.02332](https://arxiv.org/abs/2612.02332)) | 2026-12-01 | 9B, 5 Hz, Apache-2.0 weights. About 100 ms on an H100. Mostly 3D games and relative mouse. Reported to fail on new mechanics and puzzles. A participant measured 0.092 alone here [R] | Read |
| **Gamer** ([2611.18397](https://arxiv.org/abs/2611.18397)) | v3 2026-11-18 | More game pre-training gave **no sustained gain on distant unseen games**. Weights not open | Read |
| **Player-1** ([2610.20584](https://arxiv.org/abs/2610.20584)) | v2 2026-11-30 | RL on synthetic games: GameWorld progress 31.4→34.5 at 9B. Small but positive transfer | Read |
| **NitroGen** ([2601.02427](https://arxiv.org/abs/2601.02427), NVIDIA) | 2026-01-04 | Gamepad actions, non-commercial licence: unsuitable | Read |
| **Open-P2P** ([2601.04575](https://arxiv.org/abs/2601.04575)) | v2 2026-01-28 | MIT-licensed keyboard and mouse policy | Read |
| **SIMA 2** ([2512.04797](https://arxiv.org/abs/2512.04797), Google DeepMind) | 2025-12 | Generalist agent for 3D worlds, not open | Abstract |
| **JoyTwin** ([2612.07498](https://arxiv.org/abs/2612.07498)) | 2026-12-04 | Slow planner plus fast executor for 3D games, running concurrently | Intro only |
| VPT, "computer-using" policies (OpenAI) | 2022 onward | Behaviour cloning from video | Background |

**Reading:** evidence for transfer from training is mixed and small (+3 points at best, zero in the cleanest split). Evidence for run-time code is large and repeated.

## 4. Models of dynamics, system identification and fast adaptation

| Work | Date | Relevance | Depth |
|---|---|---|---|
| **Code to Control** ([2609.38733](https://arxiv.org/abs/2609.38733), Ahmed, Tenenbaum, Bates, Gershman) | 2026-09-30 | The language model writes the structure of a controller, and a derivative-free search tunes its numbers. The direct basis for our parameter fitting | Read |
| **EMPA** ([2107.12544](https://arxiv.org/abs/2107.12544), Tsividis et al.) | 2021-07-27 | Theory-based modelling, directed exploration and planning; reports human-like learning speed on 90 Atari-style games. Assumes far cleaner object input than pixels | Abstract |
| **PoE-World** ([2505.10819](https://arxiv.org/abs/2505.10819)), **TheoryCoder** ([2503.20124](https://arxiv.org/abs/2503.20124)) | 2025 | Program world models from symbolic state | Abstract |
| **Universal policy with online system identification** ([1702.02453](https://arxiv.org/abs/1702.02453)) | 2017 | Estimates dynamics from recent state and action history | Abstract |
| **Vid2Param** ([1907.06422](https://arxiv.org/abs/1907.06422)) | 2019 | Online parameter estimation from video, in robotics | Abstract |
| **Contingency awareness** ([2002.09136](https://arxiv.org/abs/2002.09136)) | 2020 | Finds the controllable object from action effects | Abstract |
| **AdA** ([2301.07608](https://arxiv.org/abs/2301.07608), DeepMind, ICML 2023) | 2023-01-18 | Meta-RL adapts to new 3D tasks within minutes, after very large-scale training we cannot afford | Abstract |
| **DreamerV3** ([2301.04104](https://arxiv.org/abs/2301.04104), Nature 2025) | 2023-01 | Learned world models. Needs far more interaction than 10 minutes | Abstract |
| MuZero, EfficientZero | 2019–2021 | Planning with learned models; same sample-cost problem | Background |

## 5. Acting under delay

| Work | Date | Relevance | Depth |
|---|---|---|---|
| **Real-time chunking** ([2506.07339](https://arxiv.org/abs/2506.07339), Physical Intelligence and UC Berkeley, NeurIPS 2025) | 2025-06 | Produces the next action chunk while the current one runs, and freezes the part that will certainly execute | Abstract |
| **Staggered asynchronous inference** ([2412.14355](https://arxiv.org/abs/2412.14355), Mila, ICLR 2025) | 2024-12 | Overlapping inference fixes *inaction* but not the *staleness* of each action. Tested on real-time Game Boy games | Abstract |

## 6. Experience from a neighbouring competition

Daniel Franzen, currently first here, documented his ARC-AGI-3 agent ([write-up](https://github.com/da-fr/arc-agi-3-solution/blob/HEAD/WRITEUP.md), read). It uses the same open model on the same GPU. What he says helped most: better models, showing intermediate animation frames, larger images plus difference images, keeping the model's own Python helpers across levels, and raising token throughput through prefix caching. That is a turn-based contest, so it says little about reaction control. **It is not evidence of what he does in this competition.**

## 7. Coverage gaps

We found no directly relevant open system from Stanford or OpenAI in this pass, and Google Research was covered only through DeepMind work. Papers marked "Abstract" or "Background" should be read before we cite them publicly.
