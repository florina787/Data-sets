# Compute and model strategy

## 1. Budget

| Item | Amount | Note |
|---|---|---|
| Notebook limit | 9 h | V |
| Game time | 32 × 10 min = 5.33 h | V |
| Typical scoring run | about 6 h | R |
| Start-up | ≤15 min; public stacks take 6–8 min with a prebuilt cache | V / R |
| GPU | One RTX Pro 6000, 96 GB | V |
| CPU | 46 cores on the machine one participant measured | C |

**Spend:** no paid API, no rented GPU and no paid compute is planned or needed for the core plan. Kaggle's free weekly GPU quota is the real limit on experiments. Its size for the RTX machine was not verified and must be checked in the account.

## 2. Model roles

| Option | Role | Verdict |
|---|---|---|
| **Qwen3.8-Flash-Next**, 4-bit | Coach and fast call | **Primary.** Proven on this GPU by most public agents. Needs its large embedding table in host memory. Licence not yet confirmed by the hosts |
| **Qwen4-35B-A3B** (FP8) | Same | **Challenger.** Used in huikang's current solver and the best local model in QuickGameBench at 0.21 s. Check its licence |
| Qwen3.8-27B | Same | Challenger for code quality; it wrote the winning programs in *Think Offline*. Dense, so slower |
| Gemma 4 31B | Same | Fallback, supplied in the official starter. 0.09 in starter form |
| Lumine 2, 9B | Reactive policy | Only for first-person games, only if a test shows a gain |
| Drex Max, other decision models | Reactive policy | No. 0.03–0.07 |
| Small ViT or CNN encoder | Object matching | **Maybe.** Try colour and gradient templates on the CPU first |
| CNN digit reader | Score reading | **Yes.** Tiny, trained on synthetic fonts, runs on CPU |
| Policy distilled from the coach | Reactive tier | Conditional; see the gate in section 5 |
| RL policy | Reactive tier | No, given published transfer results |

One large model with two roles is better than two models: it saves memory, shares the prefix cache and keeps serving simple.

## 3. Latency targets

| Path | Target (95th percentile) | Lands at |
|---|---|---|
| Perception + controller | ≤100 ms | 200 ms |
| Fast call | ≤330 ms | 400 ms |
| Coach | 5–25 s | background |
| Lab cycle | ≤5 s | background |

- **Do not optimise the fast call between 160 and 330 ms.** It does not change when the action lands.
- Do reduce its *tail*. A 340 ms reply loses a whole 200 ms step.
- Coach traffic slows the fast call. Give the fast call priority and limit the coach's concurrency while a hostile game is live.
- Event triggering frees GPU time, which is what pays for several controller drafts.

## 4. CPU plan

The browser renders on the CPU. Pin it, give the serving process its own cores, and cap lab workers (start with 16). Record `game time ÷ wall time` in every run and fail the run below 0.98.

## 5. Training: only if a gate opens

Train nothing at first except the digit reader. Fine-tuning opens only if **all** of these hold:

1. Logs show the coach's *code quality* or the fast call's *action choice* is the main cause of failure.
2. We have at least 40 licensed open games, split by game into training and held-out sets.
3. A small pilot gains at least 0.03 on held-out games with a 95% interval above zero.
4. Compute fits the free quota, or the account holder approves a costed proposal.

## 6. Reproducibility

Record model name, checkpoint hash, licence and URL; serving version and patches; seeds; prompt and code hashes; and measured latency per run. Winners must deliver all of it.
