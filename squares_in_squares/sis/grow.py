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


def _region_energy(P, free, L):
    from .region import _energy
    A, O = P[free], P[~free]
    if len(A) == 0 or len(O) == 0:
        return 0.0
    far = ((O[:, None, :2] - A[None, :, :2]) ** 2).sum(axis=2).min(axis=1)
    O = np.ascontiguousarray(O[far < 4])
    return _energy(A.ravel().copy(), len(A), O, np.cos(O[:, 2]), np.sin(O[:, 2]), L, np.empty(3 * len(A)))


def compress(P, L, rng, budget, offer, depth=.5, patience=60.0):
    """Walk on the energy of a slightly too small box.

    The box is shrunk by ``depth`` squares' worth and relaxed globally, which
    spreads the overlap along whatever carries force. Regions, stressed ones
    first, are re-packed with their surroundings fixed; an improvement is relaxed
    globally and kept if the total energy fell. Enough progress triggers the LP.
    """
    from . import engine
    from .region import insert, pick_region
    P, t0, last = to_origin(P), time.time(), time.time()
    n, L0 = len(P), L
    st = dict(tries=0, accepted=0, polishes=0, moves=[])

    def relax(X, L1):
        Z = X.ravel().copy()
        E, _ = engine.quench(Z, n, L1, 400, 1e-18)
        return Z.reshape(n, 3), E

    def restart():
        L1 = L - depth * rng.uniform(.4, 1.6) / (2 * L)
        X = P.copy()
        X[:, :2] *= L1 / L
        X, E = relax(X, L1)
        return L1, X, E, E

    L1, X, E, Ep = restart()
    since = 0
    while time.time() - t0 < budget and time.time() - last < patience:
        st["tries"] += 1
        regs = [pick_region(X, rng) for _ in range(4)]
        en = np.array([_region_energy(X, f, L1) for f in regs]) + 1e-12
        k = int(rng.choice(4, p=en / en.sum()))
        if not regs[k].any() or regs[k].all():
            continue
        Y, Er = insert(X, L1, rng, hops=60, add=0, free=regs[k])
        since += 1
        if Er < .97 * en[k]:
            Y, E2 = relax(Y, L1)
            if E2 < E * .999:
                X, E, since = Y, E2, 0
                st["accepted"] += 1
        if E < .6 * Ep or (since > 60 and E < .97 * Ep):
            st["polishes"] += 1
            Ep = E
            Q, L2, v = polish(X, max_iter=40, r0=.02, weld=n > 150, time_limit=20)
            if v < 1e-9 and L2 < L - 1e-6:
                st["moves"].append((round(L2 - L, 5), round(time.time() - t0, 1)))
                P, L, last = to_origin(Q), L2, time.time()
                offer(P, L)
                L1, X, E, Ep = restart()
                since = 0
        if since > 60:
            L1, X, E, Ep = restart()
            since = 0
    st["squares"] = (L0 - L) * 2 * L
    return P, L, st


def flip_walk(P, L, rng, budget, offer, T=.002, patience=60.0):
    """Metropolis walk on contact graphs (sis/contacts.py): mutate one or two
    contacts, let the LP settle, accept equal sides and slightly larger ones."""
    from .contacts import flip
    P, t0, last = to_origin(P), time.time(), time.time()
    best, Lb, L0 = P, L, L
    st = dict(tries=0, same=0, moves=[])
    while time.time() - t0 < budget and time.time() - last < patience:
        Q = flip(P, rng)
        if Q is not None and rng.random() < .3:
            Q = flip(Q, rng)
        if Q is None:
            break
        st["tries"] += 1
        limit = L + rng.exponential(T)
        Q, L2, v = polish(Q, max_iter=30, r0=.03, weld=len(P) > 150, time_limit=8, give_up_above=limit)
        if v > 1e-9 or L2 > limit:
            continue
        st["same"] += abs(L2 - L) < 1e-7
        P, L = to_origin(Q), L2
        if L < Lb - 1e-8:
            st["moves"].append((round(L - Lb, 6), round(time.time() - t0, 1)))
            best, Lb, last = P, L, time.time()
            offer(P, L)
        elif L > Lb + 5 * T:
            P, L = best, Lb
    st["squares"] = (L0 - Lb) * 2 * L0
    return best, Lb, st
