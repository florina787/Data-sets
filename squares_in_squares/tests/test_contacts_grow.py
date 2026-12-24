import math

import numpy as np

from sis.constructions import grid, structured_table, realise
from sis.contacts import flip, graph, summary
from sis.ends import _energy as end_energy
from sis.geometry import container_side, min_gap
from sis.grow import compress, flip_walk, grow
from sis.region import _energy as region_energy


def seed(n):
    return realise(n, structured_table(n)[n][1])


def test_grid_contact_graph():
    g = graph(grid(9))
    assert len(g["i"]) == 12 and len(g["walls"]) == 12 and summary(grid(9))["face_to_face"] == 12


def test_flip_separates_the_pair_and_keeps_the_rest():
    P, rng = seed(28), np.random.default_rng(0)
    for _ in range(20):
        Q = flip(P, rng)
        assert (np.abs(Q - P).max(axis=1) > 1e-12).sum() <= 1


def test_walks_only_offer_valid_packings():
    P = seed(53)
    L, seen = container_side(P), []

    def offer(X, side):
        seen.append(side)
        assert min_gap(X) > -1e-9 and abs(container_side(X) - side) < 1e-9

    for f in (grow, compress, flip_walk):
        Q, L2, st = f(P, L, np.random.default_rng(1), 6, offer)
        assert min_gap(Q) > -1e-9 and abs(container_side(Q) - L2) < 1e-9
        assert len(Q) > 53 or L2 <= L + 1e-9


def _numeric(f, X, h=1e-6):
    G = np.empty(len(X))
    return np.array([(f(X + h * e, G) - f(X - h * e, G)) / (2 * h) for e in np.eye(len(X))])


def test_energy_gradients():
    rng = np.random.default_rng(0)
    X, O, G = rng.uniform(0, 3, 24), rng.uniform(0, 3, (5, 3)), np.empty(24)
    f = lambda x, g: region_energy(x, 8, O, np.cos(O[:, 2]), np.sin(O[:, 2]), 3.0, g)  # noqa: E731
    f(X, G)
    assert np.abs(G - _numeric(f, X)).max() < 1e-6
    f = lambda x, g: end_energy(x, 8, 4.0, .5, .4, g)  # noqa: E731
    f(X, G)
    assert np.abs(G - _numeric(f, X)).max() < 1e-6
