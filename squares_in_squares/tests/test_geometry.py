import math

import numpy as np
import pytest
from shapely.geometry import Polygon

from sis import geometry as g
from sis.validate import certify, certify_array, exact_side, make_certified, to_strings


def test_vertices_and_box():
    v = g.vertices([[0, 0, math.pi / 4]])[0]
    r = math.sqrt(0.5)
    assert np.allclose(sorted(map(tuple, v.round(12))), sorted([(0, r), (-r, 0), (0, -r), (r, 0)]))
    assert np.allclose(np.linalg.norm(np.roll(v, 1, axis=0) - v, axis=1), 1)
    assert g.container_side([[3, 4, math.pi / 4]]) == pytest.approx(math.sqrt(2))
    assert g.container_side([[0.5, 0.5, 0], [2.5, 0.5, 0]]) == 3.0


def test_sat_matches_polygon_clipping():
    """Cross-check against shapely's polygon intersection, a separate algorithm."""
    rng = np.random.default_rng(0)
    P = np.column_stack([rng.uniform(0, 1.6, (6000, 2)), rng.uniform(-7, 7, 6000)])
    V = g.vertices(P)
    a = np.arange(0, 6000, 2)
    gap = g.pair_gaps(P, a, a + 1)
    area = np.array([Polygon(V[k]).intersection(Polygon(V[k + 1])).area for k in a])
    clear = np.abs(gap) > 1e-7
    assert np.array_equal(gap[clear] < 0, area[clear] > 0)
    assert 500 < (gap < 0).sum() < 2900


def test_exact_validator_matches_sat():
    rng = np.random.default_rng(1)
    for _ in range(400):
        P = np.column_stack([rng.uniform(0, 1.5, (2, 2)), rng.uniform(-3, 3, 2)])
        assert certify_array(P)[0] == (g.min_gap(P) > 0)


def test_touching_and_edge_cases():
    assert certify([("0.5", "0.5", "0"), ("1.5", "0.5", "0")])[0]           # shared edge
    assert certify([("0.5", "0.5", "0"), ("1.5", "1.5", "0")])[0]           # shared corner
    assert not certify([("0.5", "0.5", "0"), ("1.4999999999999999999", "0.5", "0")])[0]
    assert not certify([("0", "0", "0"), ("0", "0", "0.7")])[0]             # coincident
    assert not certify([("0", "0", "0"), ("0", "0", "0")])[0]
    t = repr(math.pi / 4)
    d = 0.5 + math.sqrt(0.5)                                                # corner on edge
    assert certify([("0", "0", "0"), (repr(d + 1e-15), "0", t)])[0]
    assert not certify([("0", "0", "0"), (repr(d - 1e-15), "0", t)])[0]


def test_close_pairs_is_complete():
    rng = np.random.default_rng(2)
    P = np.column_stack([rng.uniform(0, 9, (150, 2)), np.zeros(150)])
    i, j = g.close_pairs(P)
    D = np.linalg.norm(P[:, None, :2] - P[None, :, :2], axis=2)
    want = {(a, b) for a in range(150) for b in range(a + 1, 150) if D[a, b] <= g.SQRT2 + 1e-6}
    assert set(zip(i.tolist(), j.tolist())) == want and len(i) == len(want)


def test_make_certified_gobel5():
    r = math.sqrt(0.5)
    L = 2 + r
    P = [[.5, .5, 0], [L - .5, .5, 0], [.5, L - .5, 0], [L - .5, L - .5, 0], [L / 2, L / 2, math.pi / 4]]
    Q, eps = make_certified(P)
    assert eps < 1e-13 and float(exact_side(to_strings(Q))) == pytest.approx(L, abs=1e-12)


def test_rotation_symmetry():
    rng = np.random.default_rng(3)
    P = np.column_stack([rng.uniform(0, 5, (30, 2)), rng.uniform(-9, 9, 30)])
    Q = P.copy()
    Q[:, 2] = g.normalize_angles(Q[:, 2])
    assert np.abs(Q[:, 2]).max() <= math.pi / 4 + 1e-15
    i, j = g.close_pairs(P)
    assert np.allclose(g.pair_gaps(P, i, j), g.pair_gaps(Q, i, j))
