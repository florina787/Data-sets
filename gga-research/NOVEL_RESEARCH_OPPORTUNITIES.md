# Novel research opportunities

## 1. The 14 candidate ideas, against prior work

| Idea | Closest prior work | Status |
|---|---|---|
| Learn physics by controlled actions | PlaySmith, Universal policy with online system ID, EMPA | Known |
| Infer objectives from text and screenshots | Every VLM agent | Known; standard |
| Reusable mechanics | EMPA, PoE-World, Voyager-style skill libraries | Known |
| Cross-game transfer | Player-1, Gamer, QuickGameBench | Known; mostly weak results |
| Adaptive action horizon | Real-time chunking, AutoPILOT (act, macro, controller) | Known |
| Two-timescale decisions | AgileThinker, JoyTwin, public stack | Known |
| Predictive state tracking | PlaySmith, Lumine 2 | Known |
| Intrinsic motivation | Large RL literature | Known; poor fit for 10 minutes |
| Failure detection and recovery | AutoPILOT, ViCoR | Known |
| Dynamic controller selection | ViCoR's champion retention | Partly known |
| Online skill acquisition | *Think Offline*, AutoPILOT | Known |
| Compact episodic memory | VISTA, Franzen | Known |
| Uncertainty-aware decisions | Bayesian and robust control | Known; rarely applied here |
| Predictive collision avoidance | Classical control; public pilots | Known |

**No single idea on this list is new.** Any originality is in a combination made necessary by this contest's unusual constraint: one live, scored episode with no pause, no reset and no reward signal.

## 2. The proposed contribution

> **Single-life system identification.** Within one live, scored episode, the agent decides *whether a probe is worth its cost*, fits a small delay-aware model of how its inputs move things on screen, and uses that model **only to test, tune and rank controllers written by a language model** while the current best controller keeps playing. Real score has the final say.

The parts that matter together:

1. **Value-gated probing.** Probe only if the expected gain over the remaining time exceeds the risk. In hostile games, extract the same information from normal play.
2. **Delay is part of the model.** Reply latency, the 200 ms grid and motion between frames are fitted, not assumed.
3. **The model is a judge, not a player.** It ranks drafts. Small errors that would ruin direct planning can still give the right ranking.
4. **Honesty gate.** The model must beat constant-velocity prediction on held-out frames, or it is ignored.
5. **Champion protection.** The search can waste compute but rarely loses the lead.

## 3. How it differs from the closest work

| Work | What it has | What it lacks for our setting |
|---|---|---|
| PlaySmith | Pixel-to-code dynamics, displacement evidence, planning, optional bounded calibration | Construction happens before evaluation, then everything is frozen. It plans with the model instead of judging many drafts |
| Code to Control | Program structure plus parameter search | Search needs repeated environment runs |
| *Think Offline* | Best-of-several independent programs | Up to eight separate attempts; time between attempts is free |
| ViCoR | Runs live, detectors, champion retention | No fitted dynamics and no counterfactual ranking |
| AutoPILOT | Runs live, writes controllers | No numeric fitting, no parallel drafts |
| EMPA | Theory building and directed exploration | Object-level input, not raw pixels under delay |
| goodpjw2008's "lab" (public notebook) | Tests controllers on recorded frames | No fitted dynamics. **Null result: 0.371 over 7 runs** |

**Novelty statement we can defend today:** "In the papers and public notebooks we read, and in two targeted searches on 2026-12-26, we found no system that combines these five parts inside a single live episode." That is not proof of novelty. A proper review must come first if this is to be published. The field moves weekly: three of the closest papers are under six weeks old.

## 4. Why it may fail

- Tracking errors poison the fit. Perception is the real gate.
- Many games are won by knowing what to do, not by precise control.
- Fitting needs seconds of clean data that a hostile game may not allow.
- The nearest public test was null.

So it must earn its place through ablation (see [EXPERIMENTAL_ROADMAP](EXPERIMENTAL_ROADMAP.md), E6 to E8), and the base system must stand without it.

## 5. Second-tier ideas

| Idea | Why it is interesting | When |
|---|---|---|
| **Risk schedule for best-value scoring**: play safely until a score is banked, then raise variance | Cheap, and follows directly from the metric. We found no public agent built around it | First month: the kit confirms the rule |
| **Attempt memory with a repetition test**: detect that a restart replays the same level, then reuse the route and hazard timing | Evaluation seeds are fixed, and one visible game is confirmed to replay its level. Related to Go-Explore (known from background, not reviewed here) | First month |
| **Zero-cause triage**: a detector for *why* the score is zero, with a matched repair | Zeros are the largest pool of points | First month |
| **Board-to-search**: read a grid once, then use ordinary search | Turn-based games contribute almost nothing today | First month |
| **Reviewed vs independent drafts** | *Think Offline* found independence better than peer review | With E7 |

Dropped: intrinsic motivation, learned video world models, weight updates during play.
