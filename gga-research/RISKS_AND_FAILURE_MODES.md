# Risks and failure modes

Likelihood and impact are our judgement.

## 1. The biggest reasons we could lose

| # | Risk | Likelihood | Impact | Mitigation | Early warning |
|---|---|---|---|---|---|
| 1 | **Late start.** Rivals have a month's lead and up to 5 people | Certain | High | Reuse the serving stack; narrow scope; consider merging | G1 missed |
| 2 | **Perception fails**, so every later module fits noise | High | High | E4 before any fitting; fall back to the fast call | Tracking <80% on dev games |
| 3 | **Our main idea adds nothing.** The closest public test was null | High | Medium | E6 ceiling test; base system stands alone | Rank agreement <0.4 |
| 4 | **We cannot measure progress** because noise hides it | High | High | Paired tests, large effects only, module metrics | Conflicting repeats |
| 5 | **Unlucky draw of 16 private games** | Medium | High | Breadth over depth; two different finals | None in advance |
| 6 | **Not enough GPU time** for 30 games × repeats | High | High | CPU-only replay tests; short module tests; check the quota first | Quota used by midweek |
| 7 | **Leaders already do this, better** | Medium | High | Ship fast; focus on zeros and turn-based games | Top scores rise again |
| 8 | **Split attention** with other deadlines in early January | Medium | Medium | Keep January's first ten days to E0 and tests | G1 slips |

## 2. Technical failure modes

| Failure | Effect | Guard |
|---|---|---|
| Exception or bad reply | Silent `skip`, possibly for a whole game | Safe default controller; alarm on repeated refusals |
| A decision takes over 90 s | The game ends | Hard 100 ms controller limit; every model call off the critical path |
| Model server dies | 32 weak games | Supervisor restart; code-only fallback |
| Start-up over 15 min | Run fails | Prebuilt cache; play from the CPU while loading |
| Our CPU load slows rendering | Lost game time everywhere | Capped workers; speed logged |
| Browser reload missed | Clicks on objects that no longer exist | Read `dropped`; clear screen caches |
| State leaks between games | Wrong controls in the next game | Per-game object store, tested with replayed traces |
| Replying when nothing should change | Cancels the running program | `skip` by default |
| Wrong regime | Dies thinking, or rushes a puzzle | Default to hostile; revise with evidence |
| Reading the wrong number as score | Promotes bad controllers | Confidence threshold; coach confirms the location |
| Probing kills the agent | Lost lives and time | Value gate; piggyback on normal play |
| Generated code misbehaves | Hang or crash | Separate process, restricted imports, memory and time limits |

## 3. Evaluation traps

1. Quoting the best of many runs as the score.
2. Tuning on the four visible games.
3. Local reference scores taken from weak agents, which make everything look good.
4. Two-minute local runs used to predict ten-minute ones.
5. Reusing the held-out games until they are not held out.
6. Choosing finals by one lucky leaderboard read.

## 4. Rules and legal risks

| Risk | Guard |
|---|---|
| Too close to a public notebook, so ineligible (C.14a) | Own harness; documented original contribution |
| Unlicensed public code copied in | Provenance list for every file |
| Model licence rejected | Second model with an Apache-2.0 or MIT licence kept working |
| Cross-game memory ruled out | One switch turns it off |
| Competition data leaks through a public repository | Never commit the kit or frames; keep code private during the contest |
| Our strategy leaks | This repository is public. See the research log |

## 5. Stop conditions

- G2 below 0.17 hidden mean: stop adding features and re-plan, or enter for learning only.
- E6 gap under 30%: cancel fitting and shadow tests.
- Any change that fails its criterion twice is removed, not tuned further.
