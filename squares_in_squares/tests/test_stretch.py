import math

import numpy as np
import pytest

from sis.constructions import realise, structured_table
from sis.geometry import container_side, min_gap
from sis.stretch import _gap, cut, frame, stretch


def band_packing(n):
    side, recipe = structured_table(n)[n]
    assert recipe[0] == "band"
    return realise(n, recipe)


@pytest.fixture(scope="module")
def pack():
    table = structured_table(400)
    n = max(n for n, (_, r) in table.items() if r[0] == "band")
    return band_packing(n)


def test_gap_matches_reference():
    from sis.geometry import pair_gaps
    rng = np.random.default_rng(0)
    P = rng.uniform(-1, 1, (200, 3))
    i, j = np.arange(100), np.arange(100, 200)
    got = [_gap(*P[a], *P[b]) for a, b in zip(i, j)]
    assert np.allclose(got, pair_gaps(P, i, j))


def test_corner_cut_is_free(pack):
    """Moving the whole band by (1, 1) and refilling keeps every surplus square."""
    P, K, f = frame(pack)
    X, D, over = cut(P, K, K, f, math.pi / 4, 0.0, (1, 1), tol=1e-6)
    assert D == len(P) - K * K
    assert min_gap(X) > -1e-6 and container_side(X) < K + 1 + f + 1e-6


def test_seeds_fit_and_overlap_is_bounded(pack):
    L = container_side(pack)
    seeds = stretch(pack, np.random.default_rng(1), tries=600, tol=.02)
    assert seeds
    for n, side, X, info in seeds:
        assert len(X) == n
        assert abs(side - L - info["m"]) < 1e-9
        assert min_gap(X) > -.0201
        assert container_side(X) < side + .0401


def test_splice_of_two_parents(pack):
    from sis.stretch import splice
    seeds = splice(pack, [("self", pack)], np.random.default_rng(2), tries=400)
    assert seeds
    for n, side, X, info in seeds:
        assert len(X) == n and info["partner"] == "self"
        assert min_gap(X) > -.0201 and container_side(X) < side + .0401
