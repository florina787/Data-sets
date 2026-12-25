# Benchmarks (2026-12-23)

Machine: 4 cores, no GPU. Raw runs: `results/bench50.jsonl` (432) and `results/focus.jsonl` (24);
generated tables: `results/bench50_report.md`. Published record sides are used only in the
comparison column. No search reads them, and no published coordinates were used.

## Design

The 16 values of n up to 50 where some known packing beats the plain grid, 9 strategies, 3 seeds,
10 s per run on one core. For the other 34 values the best known side is the grid's.
`warm` and `adaptive` also start from our closed forms; the other searches start from random
positions, so the comparison favours those two by design.

## Result

* All 456 final packings passed the exact certificate.
* Best known side reached (within 1e-7) for 13 of 16: 5, 10, 11, 17, 18, 19, 26, 27, 28, 37, 38, 40, 50.
* After a focused run (45 s, 4 seeds, 2 strategies), the remaining excess in side is
  0.0005 at n = 29, 0.0089 at n = 39 and 0.0100 at n = 41.

| Strategy | Sum of median scores | Runs reaching the best known side |
|---|---|---|
| warm | 1.8782 | 26/48 |
| adaptive | 1.8822 | 25/48 |
| hybrid (basin hopping) | 1.9092 | 15/48 |
| structured (closed form + polish) | 1.9231 | 18/48 |
| symmetric | 1.9388 | 11/48 |
| evolution | 1.9500 | 14/48 |
| annealing, adaptive cooling | 1.9698 | 11/48 |
| annealing, geometric cooling | 1.9850 | 11/48 |
| random multi-start | 2.0217 | 9/48 |

Three seeds separate the top from the bottom of this table, not neighbours. No strategy wins
everywhere: adaptive annealing was the most reliable on n = 26, and symmetric search did well on 50.

## All 1,000 puzzles

| Range | Grid | Closed forms | Closed forms + bank | Best known |
|---|---|---|---|---|
| 1-50 | 4.9927 | 4.2534 | 4.1694 | 4.1663 |
| 51-300 | 9.9329 | 7.8728 | 7.8728 | 7.6078 |
| 301-1000 | 14.0121 | 11.0132 | 11.0132 | 10.2477 |
| **Total** | **28.9377** | **23.1395** | **23.0554** | **22.0218** |

The full export scores 23.055408369608 locally and 23.055408369608 with the official metric
(version 20), with no puzzle rejected.

## A precision bug the official check caught

The first export scored 23.055 locally but 24.287 officially: 114 puzzles were rejected. The packings
were valid as written, but pandas' default float parser is off by a few units in the last place, which
broke exact contacts. `certify_submission` now certifies both the written decimals and the decimals
pandas returns. A regression test covers it.

## n = 51-120 search (later the same day)

`adaptive`, starting from bank compositions. Pass 1: 45 sizes, 60 s, one seed (44 finished; n = 51 hung in
the LP solver, since fixed with a per-solve time limit). Pass 2: the 23 sizes still above the best known side,
120 s, two seeds. Published sides were used to choose those 23 sizes, not inside the search.

| Range | Before | After | Best known |
|---|---|---|---|
| 51-120 | 2.9640 | 2.9286 | 2.8717 |
| 1-1000 | 23.0554 | 23.0199 | 22.0218 |

* 23 of the 45 searched sizes are now at the best known side (n = 53 was added in pass 2).
* The full export scores 23.019919119499 on the official metric, with no puzzle rejected.
* Still furthest off in side: n = 54 (0.055), 55 (0.054), 102 (0.051), 108 (0.045).
* n = 54 and 55 did not improve in pass 2, so they need a different start, not more of the same.
* No puzzle above n = 120 improved through the border rule: wide bands already beat bordered small packings there.

## 24 December

Certified by the official metric with no puzzle rejected: 22.7266 (02:30 UTC), 22.6191 (06:05), 22.5657 (09:40),
22.5295 (13:15), 22.4711 (19:05), 22.4439 (23:05); 25 December: 22.4296 (05:10), 22.4158 (08:15), 22.3800 (12:15), 22.3652 (16:31), **22.3506** (20:22). Details per range and per method are in `05_large_n_research.md`.
