# Roadmap

## Position

Own packings only: 23.0199 (23.0554 before the n = 51-120 search). Leader: 22.0224. Published merges: about 22.055.
The gap of 1.03 before that search split as follows.

| n | gap | | place in the block k^2 < n <= (k+1)^2 | gap |
|---|---|---|---|---|
| 1-50 | 0.003 | | first fifth | 0.202 |
| 51-300 | 0.265 | | second fifth | 0.435 |
| 301-1000 | 0.766 | | third fifth | 0.396 |
| | | | last two fifths | 0.001 |

So searching the last 40% of each block is wasted effort. The largest single-n gaps were
at n = 54, 55, 69, 70, 71 and 87; 69, 70, 71 and 87 have since shrunk.

## To 17 January 2027 (milestone 1, winner only)

1. **n = 51-120: done once.** Closed 0.035 of a 0.092 gap; 0.057 remains. It did not lift larger n, so the
   0.77 above n = 300 needs its own constructions (items 3 and 4), which now come first.
2. **Polish closed forms for all n.** One SLP pass took n = 19 from 4.914 to 4.886, the best known side.
3. **Leaning bands.** Generalise the 45 degree band to other tilts and thickness, then relax. Published
   work and forum posts point to thick corner-to-corner bands with several angles for n > 300.
4. **Fault-line composition.** Cut packings along straight seams into w x (h + delta) pieces and recombine
   them by dynamic programming. This is a published technique for large n.
5. **Speed.** Move the basin-hopping loop fully into numba, replace the O(n^2) neighbour build with cells,
   and quench only the disturbed region at large n.
6. **Free compute.** Kaggle CPU notebooks can multiply throughput at no cost, once the account has entered.

**Honest odds.** Winning this milestone from our own packings alone is unlikely: it needs about 1.0 points in 25
days against teams improving by thousandths. If the host confirms that published packings may be used,
the gap to close drops to about 0.033, still requiring results nobody has published.

## To 18 April and 18 July

Broad independent starts on the largest gaps, choosing n by measured gain per CPU hour; symmetric
search for small n (a participant's n = 109 record came from four-fold symmetry); transplanting pieces between n.

## Decisions for the entrant

1. Accept the competition rules on Kaggle (needed to submit).
2. Whether to use published packings. Rule C.14.a is unresolved, so the bank's `origin` field keeps any
   such track separate from our own.
3. Where this code lives, since this repository is public.
