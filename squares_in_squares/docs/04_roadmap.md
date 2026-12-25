# Roadmap

## Position (2026-12-25)

Own packings only: **22.4296** certified, from 23.0199 two days earlier and 23.0554 at the start. Leader: 22.0209.
Published merges: about 22.055. The remaining 0.41 to the best known sides is almost all above n = 120, spread
evenly over box sizes and concentrated where the best known side is within 0.3 below an integer.

## To 17 January 2027 (milestone 1, winner only)

1. **Run `hunt.py --stretch .92 --refine .08` at scale.** It still improves the total steadily. Free Kaggle CPU notebooks
   (private) give four times the local throughput; `merge_bank.py` re-certifies what comes back.
2. **Raise the seed ceiling.** Rigid fault-line seeds stop 3-4 squares behind the best known counts and
   growth recovers about one. Candidates: bars of slightly different angle near band ends, a joint
   corner cell for the two bands, seeds taken from grown packings and carried from K to K + 1.
3. **Faster LP.** Polishing takes most of the time at n > 500. Bars could move as rigid bodies.
4. **Learned selection** again once there are several hundred grown examples.

**Honest odds.** The field works at differences of 0.0001 and has published packings to start from. From our own
packings, matching even the public merges needs another 0.39. If published packings are
allowed, the start would be about 22.055, and the new moves here could then be tried on them.

## To 18 April and 18 July

Broad independent starts on the largest gaps, choosing n by measured gain per CPU hour; symmetric
search for small n (a participant's n = 109 record came from four-fold symmetry); transplanting pieces between n.

## Decisions for the entrant

1. Accept the competition rules on Kaggle (needed to submit).
2. Whether to use published packings. Rule C.14.a is unresolved, so the bank's `origin` field keeps any
   such track separate from our own.
3. Where this code lives, since this repository is public.
