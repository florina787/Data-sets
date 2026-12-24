import math

import numpy as np

from sis.bands import band_seed, tilted_lattice, upright_cells
from sis.geometry import container_side, min_gap


def test_rigid_seeds_are_feasible():
    rng = np.random.default_rng(0)
    for k in range(60):
        L = rng.uniform(5, 18)
        P = band_seed(L, rng.uniform(0, math.pi / 2), *rng.uniform(0, 1, 2),
                      split=rng.uniform(.6, 1.4) * L, t=int(rng.integers(0, 5)), side=k % 2)
        assert min_gap(P) > -1e-9 and container_side(P) <= L + 1e-9


def test_mix_is_maximum():
    """Against brute-force MILP on small boxes."""
    from scipy.optimize import Bounds, LinearConstraint, milp
    from sis.geometry import pair_gaps
    rng = np.random.default_rng(1)
    for _ in range(15):
        L, th = rng.uniform(4, 6), rng.uniform(.1, 1.4)
        u, v = rng.uniform(0, 1, 2)
        P = np.vstack([upright_cells(L, L, 1), tilted_lattice(L, th, u, v)])
        i, j = np.triu_indices(len(P), 1)
        bad = pair_gaps(P, i, j) < -1e-10
        A = np.zeros((bad.sum(), len(P)))
        A[np.arange(bad.sum()), i[bad]] = A[np.arange(bad.sum()), j[bad]] = 1
        r = milp(-np.ones(len(P)), constraints=LinearConstraint(A, ub=1), bounds=Bounds(0, 1), integrality=1)
        a, b = (len(band_seed(L, th, u, v, L, 1, side=s)) for s in (0, 1))
        assert a == b == round(-r.fun)
