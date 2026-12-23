# Competition research and environment audit

Read 2026-12-23 from Kaggle's API (rules, evaluation, timeline, prizes, forum, leaderboard) and
the official metric notebook `metric/squares-in-squares`, version 20.

## Competition

| Item | Finding |
|---|---|
| Score | sum over n = 1..1000 of `L/sqrt(n) - 1`; lower is better |
| Missing or rejected puzzle | charged `ceil(sqrt n)/sqrt(n) - 1`, the same as the plain grid |
| Prizes | final: $12k, $10k, $8k, $5k, $5k; milestones: $5k each on 2027-01-17 and 2027-04-18 (highest-ranked team only) |
| Deadlines | 23:59 UTC; entry and team merger 2027-07-11; final 2027-07-18 |
| Submissions | 10 per day, 1 final selection, teams of up to 5, one account per person |
| Ties | earliest submission wins |
| Hidden test set | none in practice: all 1,000 puzzles are public and the metric can be run locally |
| Winner licence | CC BY 4.0 or Apache 2.0, with code able to generate the submission |

### What the metric does

1. `n`, `square_id`, `x`, `y`, `angle` are read; each puzzle needs exactly ids 0..n-1.
2. Values must be plain decimals of at most 100 characters, |x|,|y| <= 1e4, |angle| <= 100.
3. L is measured from the corners in 60-digit arithmetic, so translation does not matter.
4. Each close pair gets a float SAT test. Within 1e-8 of contact it is decided by interval
   arithmetic at 50 to 500 digits. An undecidable contact is **rejected**.
5. One bad pair costs that whole puzzle, but no others.

There is no overlap tolerance. A contact written one rounding error too tight fails, so we store
packings with a tiny dilation (about 1e-15 to 1e-14) and certify the exact decimals written out.
Participants report that Kaggle reads coordinates as float64 before scoring, so
`official_results` puts the file through pandas first.

### Rules that affect how we work

* **External data (B.6)** is allowed if public and free to everyone.
* **Original work (C.14.a)** requires a submission to be "your own original work". Whether other
  participants' published packings may be included is **unresolved**: four forum threads ask
  (752580, 759537, 765295, 766626) and no reply shown there gives a ruling; posts up to
  2026-12-22 still call it open. (The API omits author names, so check for host badges on the site.)
* **Private sharing (C.5.d, C.6.a)** of competition code outside the team is forbidden. Code may be
  shared if it is made available to all participants on the forums.
* **Reproducibility (B.7)**: winners deliver code capable of generating the submission. This is why
  every bank entry records its algorithm, seed and origin.

## Where the field stands (2026-12-23)

| Rank | Score |
|---|---|
| 1 | 22.02243 |
| 2 | 22.02294 |
| 5 | 22.02602 |
| 10 | 22.03241 |
| 50 | 22.05125 |
| 100 | 22.05471 |
| 200 | 22.05516 |
| 500 | 22.06460 |
| 1000 | 22.08153 |
| 2000 | 22.25703 |

3,476 teams. The best side known for every n (host's per-puzzle leaderboard to 2026-12-20, plus the
published literature) sums to **22.02181**, so the leader is within 0.0006 of combining everyone's
records. Public notebooks that merge published packings score about **22.055**.

The per-puzzle leaderboard lists 498 puzzles where participants hold a record; 406 are plain-grid
values nobody has beaten, 65 are still held by the pre-competition literature, and 31 are perfect
squares. Teams near the top say progress above n = 300 comes from many
independent starts, and that polishing published packings gains essentially nothing.

## Environment

| Item | Finding |
|---|---|
| Machine | 4 cores (Xeon 2.1 GHz), 15 GB RAM, no GPU, ephemeral container |
| Python | 3.13; numpy, pandas and pytest preinstalled; numba, scipy, highspy, mpmath and shapely installed free from PyPI |
| Kaggle API | authenticated: competition pages, forum, leaderboard, notebooks and datasets readable |
| Competition files | **blocked**: `sample_submission.csv` returns 403 until the account accepts the rules (`userHasEntered: false`) |
| Repository | unrelated projects and datasets; nothing about this competition, nothing modified outside `squares_in_squares/` |
| Repository visibility | **public** |

The blocked file is only a format example. The schema is stated on the evaluation page and enforced
by the metric source, so it does not hold up development. Accepting the rules is needed to submit.
