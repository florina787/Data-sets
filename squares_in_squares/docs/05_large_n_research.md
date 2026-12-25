# Large-n research log (2026-12-23/24)

Goal: close the gap above n = 120, where about 94% of it was. Everything here produces our own packings.
"Squares behind" converts a difference in side to squares: `(L - L_ref) * 2L`.

## Constructions, in the order tried

| Idea | Module | Outcome |
|---|---|---|
| One straight band at any angle, rigid lattice | `bands.py` | no better than the 45 degree closed forms at 7 of 7 sides |
| Evolving such bands with quenching | `search.py: Bands` | no gain on n = 107, 180, 303, 498 |
| Gadgets joined along the diagonal (exact corners) | `gadgets.py` | 23.0199 -> 22.9021; valid for every n |
| Gadget chains with one corner collision, then relaxed | `search.py: Joins` | n = 152, 270 and 301 among others; 22.902 -> 22.862 in one 24-job round |
| L-frames: two bands of slightly tilted bars along the walls | `frames.py` | 3-6 squares behind records at equal side |
| Optimised band ends for L-frames | `ends.py` | about half a square per end; frames still 3-6 behind |
| Fault line with two rigid lattices | `fault.py`, first version | works only near 45 degrees |
| **Fault line with sheared bars** | `fault.py` | 22 surplus squares at K = 28, eps = 0.08 against 10 for lattices |

The shear is what matters. Between straight upright walls, consecutive bars tilted by t must slide by
tan t, and by a further sec t where the wall steps. At 45 degrees this is a lattice, elsewhere it is not.

## Improving a packing

| Move | Module | Finding |
|---|---|---|
| Insert a square at a joint, let the LP absorb it | `region.py`, `grow.py: grow` | nearly every success is (almost) free; costly insertions rarely pay |
| Energy walk in a slightly small box | `grow.py: compress` | up to 0.2-0.9 squares in 60-90 s |
| Contact-graph mutation | `contacts.py`, `grow.py: flip_walk` | improved n = 54, 69, 71, 88, 123, 130, 146, 172 in a 6-minute run |

## Carrying packings between box sizes (`stretch.py`)

By 24 December 13:00 the searches above had nearly stopped: about 0.003 in 95 minutes on four cores. Each of
them starts from a rigid seed 2-4 squares behind and repairs it. Starting from finished packings works better.

* **Stretch.** Cut a packing along a bar of its band, move the far part by an integer vector and refill with
  upright squares. Two cuts, one on each side of the bend, change K by any whole number, up or down.
* **Splice.** Join the lower part of one packing to the upper part of another with nearly the same K - side.

| Run | CPU h | Gain | Per CPU h |
|---|---|---|---|
| hunt8 and flips6 (previous methods, together) | 6.3 | 0.003 | 0.0005 |
| stretch2 (stretch only) | 4.8 | 0.030 | 0.006 |
| stretch4 (stretch and splice) | 6.1 | 0.018 | 0.003 |

Gains are drops in the live total; the two stretch runs started from different totals, so they do not compare
the moves. In stretch4, 22 of 729 polished stretched seeds and 47 of 568 spliced ones already beat our side
before any growth (splices often repeat each other). Growing a seed more than half a square behind gained
almost nothing (0.0004 of 0.035 in stretch2, 0 of 0.032 in stretch4), so such seeds are now dropped.

* **Sides 0.25-0.5 below an integer.** With longer annealing, fresh fault-line seeds start 0.7-1.4 squares behind
  for K = 29-30 and 0.27-0.29, 3-4 behind for K = 26-27, and find no surplus squares above about 0.41.

* **Which partners to splice** (splice1, 138 jobs). Score gained per CPU-hour with partners up to .006, .015 and
  .03 apart in K - side: 0.0012, 0.0006, 0.0005. Few gains per arm, so only the direction is meaningful. The
  search now mostly uses .006 and skips most partners with equal sides, which usually gave copies.
* **45 degree closed forms** (comp1). They hold many of the most useful sizes above eps = .29 but are in no bank
  file, so had never been refined. Growing 24 of them (n = 85 to 577, 70 s each): no insertion succeeded.
* **Saturation.** Gain in 95 minutes: high2 0.0068, stretch8 0.0052, splice1 0.0024. Packings from the four Kaggle
  runs of 24 December (26 better than ours, about 1,250 others) were merged on 25 December as new partners:
  the merge alone gave 0.0076 and the next 95 minutes 0.005. Packings from separate searches are worth having.

These moves use only our own packings. We do not know whether other entrants use the same ones.

## Ablations

* **Seed tolerance.** Overlap allowed in seeds buys squares that the LP must pay back. Net gain in squares:
  0: +0.68, 0.01: +0.69, 0.02: +0.62, 0.03: +0.36, 0.04: -0.11. Regression over several hundred seeds; repair cost from 207 polishes.
* **Annealing length.** At K = 24, eps = 0.15, ten times more steps gave 10-13 surplus squares over six runs;
  short runs gave 12, 12, 14. Restarts matter, length does not.
* **Splicing arms** (`evolve`): 14, 14, 14 in three runs, against 10-14 for single runs.
* **Growth and compression**, eight seeds at K = 20 and 27: mean distance to the best known side fell from
  2.95 (after the LP) to 1.84 squares.

* **Learned candidate selection** (`scripts/learn_scheduler.py`, 45 examples, 5-fold): ridge models rank
  candidates about as well as the plain rule "distance before growth" (rank correlation 0.80-0.86 against 0.82),
  but their best quarter finishes worse (-0.38 to -0.45 squares against -0.54). Not used. Worth repeating with
  several hundred examples.
  Repeated with 151 examples: rank correlation 0.81-0.82 against 0.80, best quarter -0.41 to -0.46 against
  -0.43. Still no useful difference, so the plain rule stays.

* **Gadgets from packings that are not the best** (no extra search): the table used to take corner gadgets
  only from the current best packing of each n, so replacing a packing threw its corners away. Adding packings
  recovered from history gave 22.6088 -> 22.6042, and 638 near-best packings from the pool -> 22.5955.
  Replaced packings are now archived and `results/library.npz` holds the sources an export needs.
* **Where search time pays** (hunt1-3, 17 CPU-hours; score gained per CPU-hour): eps < 0.1 0.0175, 0.1-0.2
  0.0091, 0.2-0.3 0.0013, above 0.3 none. Seeds that start less than 0.5 squares behind ours 0.0234, 2-3 behind
  0.0024. First refinement of a packing 0.0073, second 0.0024, fifth 0.0004. The scheduler now follows this.
  Low yield at eps 0.2-0.3 means these seeds are too weak there, not that nothing is left to find.

## Certified snapshot (2026-12-24, 02:30 UTC)

| Range | 23 Dec | Now | Best known |
|---|---|---|---|
| 1-50 | 4.1694 | 4.1694 | 4.1663 |
| 51-300 | 7.8374 | 7.7578 | 7.6078 |
| 301-1000 | 11.0132 | 10.7995 | 10.2477 |
| **Total** | **23.0199** | **22.7266** | **22.0218** |

The official metric (version 20) gives 22.726608582043 with no puzzle rejected, equal to the local score.

Later the same day (06:05 UTC) the official metric gives **22.619098500539**, again with none rejected:
1-50 4.1694, 51-300 7.7441, 301-1000 10.7056.

At 09:40 UTC the official metric gives **22.565675403339**, none rejected: 1-50 4.1694, 51-300 7.7361,
301-1000 10.6602.

At 13:15 UTC the official metric gives **22.529525580870**, none rejected.

At 19:05 UTC the official metric gives **22.471108850279**, none rejected: 1-50 4.1694, 51-300 7.7080,
301-1000 10.5937. 201 puzzles are better than at 13:15 and none is worse.

At 23:05 UTC the official metric gives **22.443922649879**, none rejected.

On 25 December at 05:10 UTC the official metric gives **22.429560156559**, none rejected. 125 puzzles are better
than in the previous snapshot; one differs by 1.5e-8 in side, from certification.

At 08:15 UTC the official metric gives **22.415757439551**, none rejected; 84 puzzles are better than at 05:10, none worse.

At 12:15 UTC the official metric gives **22.379974216112**, none rejected: 1-50 4.1694, 51-300 7.6916,
301-1000 10.5190. 180 puzzles are better than at 08:15 and none is worse. Local search alone had reached 22.4033; the other
0.023 came from merging four independent Kaggle runs (200 minutes each) and combining their packings.

At 16:31 UTC the official metric gives **22.365194217390**, none rejected: 1-50 4.1694, 51-300 7.6873,
301-1000 10.5086. 167 puzzles are better than at 12:15 and none is worse.

At 20:22 UTC the official metric gives **22.350621870435**, none rejected: 1-50 4.1694, 51-300 7.6835,
301-1000 10.4978. 124 puzzles are better than at 16:31 and none is worse.

**Independent runs.** A run that starts from a random third of the bank (`scripts/island.py`) develops other packings, and
merging it back gives new partners. Kaggle, 200 minutes each, gain against the full bank's sides: three runs from about
a third 0.0117, 0.0101, 0.0116 (stretch and refine seeds, before merging), one from the full bank 0.0060; next round, four
from 85% of the bank 0.0014 to 0.0038. Local, 95 minutes: a third 0.0029, full bank with all
partners 0.0026; later runs from a third 0.0035 and from 15% 0.0031 (85 minutes). The rounds started from different totals and each figure is one run, so this is a hint, not a proof.
Seeds built from scratch took over a third of the Kaggle jobs and gave almost nothing; they are now off.

## Defects found on the way

* `polish` could stop with overlaps of 1e-8 to 3e-6 at large n, and callers threw those results away: 203 of
  270 polished packings had gone unused. It now removes such overlaps by dilation (cost below 1e-4 in side).
* Compositions could overlap by up to 1e-9, just beyond the certifier's repair range; the export refused
  n = 270 and 304 until this was fixed.
* An export made while a search was running lost up to 0.00008 in side for n = 797, 802 and 919: the search had
  replaced a banked packing whose corner gadget those sizes used. `library.npz` now also freezes banked sources,
  and `compare_submissions.py` checks a new entry against the last one, puzzle by puzzle.
* Chain rules for compositions are slightly optimistic: a gadget smaller than the gap with both corners empty can
  clear one neighbour, not always both. The overlap check rejected such chains, but nothing was tried instead, so
  n = 637 and 788 fell back to much larger sides (0.023 for 788). Rejected chains are now replaced by the next valid one.
* That replacement is a random search, so it can miss with one set of gadgets what it found with another: n = 637
  lost 0.001 in one export. `build_library.py` now banks a composition it would otherwise lose.
* The region search once reported a fit in which a square had jumped into the frozen part. Results are now
  checked against the whole packing.
* The mirror move in `fault.py` swapped two phases; a test now covers it.

## Sources of ideas

* Chain composition: Chris Deotte, "Multi-Gadget Anti-Diagonal Fault DP" (Kaggle notebook).
* L-frames: Ryu; ends by Daniel and Fang; separate widths by Karimi, as described in Ross Wade's
  notebook "Jammed squares".
* Oblique bands with stepped edges: read off drawings of three published packings (n = 704, 801, 935, from the
  output of the public notebook "Hopper Records"). Only the shape was used: that file is not in the
  repository, and no coordinates from it entered the bank or any seed.
* Ours, as far as we know: colliding chains as seeds, exact bipartite filling of a sheared fault line with
  annealing on its parameters, arm splicing, and contact-graph walks. We have not searched every notebook, so
  others may have done the same.

No optimality is claimed for any packing.
