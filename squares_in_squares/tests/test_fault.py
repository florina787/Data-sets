import math

import numpy as np
import pytest

from sis.fault import NP, anneal, count_many, mirror, realise, recentre
from sis.geometry import container_side, min_gap

K, S = 14, 13.8


@pytest.fixture(scope="module")
def solutions():
    return [anneal(K, S, 1e-10, .1, 4000, .7, .1, s, np.zeros(NP), False, .2, .8) for s in range(4)]


def test_realised_packings_are_valid(solutions):
    for c, p in solutions:
        P = realise(K, S, p)
        assert len(P) == c and min_gap(P) > -1e-9 and container_side(P) <= S + 1e-9


def test_mirror_keeps_the_count(solutions):
    ps = np.array([p for _, p in solutions])
    a = count_many(K, S, ps, 1e-9)
    b = count_many(K, S, np.array([mirror(p) for p in ps]), 1e-9)
    assert list(a) == list(b)


def test_recentre_keeps_unstepped_arms(solutions):
    """Same tilted squares, so the same bar pattern modulo the split line."""
    from sis.fault import _tilted
    rng = np.random.default_rng(0)
    for _ in range(10):
        th = rng.uniform(.2, .7)
        p = np.array([th, *rng.random(2), 4, 10, -th, *rng.random(2), 4, 10, 4, 4, math.pi / 4, 6, .5, .5])
        q = recentre(p, S, 4, 4)
        assert np.allclose(p, q)
        r = recentre(recentre(p, S, 4.0, 5.3), S, 4, 4)  # arm 1 stays straight: x = 4
        T, V = np.empty((400, 3)), np.empty((400, 3))
        n, m = _tilted(S, p, T), _tilted(S, r, V)
        A = {tuple(np.round(t, 6)) for t in T[:n] if t[2] > 0}
        B = {tuple(np.round(t, 6)) for t in V[:m] if t[2] > 0}
        assert len(A ^ B) == 0
