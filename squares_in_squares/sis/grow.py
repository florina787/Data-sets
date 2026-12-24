"""Hill climbing in (n, L): insert squares, or re-pack at the same n.

A square is worth about 1/(2L) of side. A move is kept when it costs less than
that, so the walk follows good (n, L) trade-offs even while they are still
behind the incumbent sides; ``offer`` sees every packing on the way.
"""
import math
import time

import numpy as np

from .geometry import min_gap, to_origin
from .polish import polish
from .region import insert


def grow(P, L, rng, budget, offer, n_max=1000, patience=40.0):
    """Returns (packing, L, statistics)."""
    P, t0, last = to_origin(P), time.time(), time.time()
    st = dict(tries=0, polishes=0, moves=[])
    start = (len(P), L)
    while time.time() - t0 < budget and time.time() - last < patience:
        st["tries"] += 1
        add = 1 if len(P) < n_max and rng.random() < .8 else 0
        worth = 1 / (2 * L)
        aim = L + rng.choice([0.0, .15, .4]) * worth if add else L - rng.uniform(.05, .6) * worth
        Q, E = insert(P, aim, rng, hops=int(rng.choice([200, 500, 1000])), add=add)
        # nearly all kept insertions were (almost) free, so doubtful ones are
        # polished only now and then
        if E > (.005 if rng.random() < .15 else 4e-4) or min_gap(Q) < -.12:
            continue
        st["polishes"] += 1
        limit = L + .85 * worth if add else L - .02 * worth
        Q, L2, v = polish(Q, max_iter=40, r0=.03, weld=len(P) > 150, time_limit=20, give_up_above=limit)
        if v < 1e-9 and L2 < limit:
            st["moves"].append((len(Q), round(L2 - L, 5), round(time.time() - t0, 1)))
            P, L, last = to_origin(Q), L2, time.time()
            offer(P, L)
    # progress in units of squares
    st["squares"] = len(P) - start[0] - (L - start[1]) * 2 * L
    return P, L, st
