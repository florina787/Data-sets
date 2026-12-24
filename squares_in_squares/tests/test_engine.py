import math

import numpy as np

from sis import engine, geometry as g
from sis.polish import polish


def test_energy_gradient_finite_difference():
    rng = np.random.default_rng(0)
    n, L = 12, 3.6
    X = np.column_stack([rng.uniform(0.3, L - .3, (n, 2)), rng.uniform(0, 1.5, n)]).ravel()
    I, J = engine.build_pairs(X, n, 4.0)
    G, C, S, T = np.empty(3 * n), np.empty(n), np.empty(n), np.empty(3 * n)
    engine.energy_grad(X, n, L, I, J, G, C, S)
    num = np.empty_like(G)
    for k in range(3 * n):
        e = np.zeros(3 * n)
        e[k] = 1e-6
        num[k] = (engine.energy_grad(X + e, n, L, I, J, T, C, S) - engine.energy_grad(X - e, n, L, I, J, T, C, S)) / 2e-6
    assert np.abs(num - G).max() < 1e-6


def test_energy_zero_iff_feasible():
    P = np.array([[.5, .5, 0], [1.5, .5, 0], [.5, 1.5, 0]])
    X = P.ravel().copy()
    I, J = engine.build_pairs(X, 3, 4.0)
    a = (np.empty(9), np.empty(3), np.empty(3))
    assert engine.energy_grad(X, 3, 2.0, I, J, *a) == 0
    assert engine.energy_grad(X, 3, 1.99, I, J, *a) > 0


def test_polish_recovers_gobel_5():
    L0 = 2 + math.sqrt(0.5)
    P = np.array([[.5, .5, 0], [2.4, .5, 0], [.5, 2.4, 0], [2.4, 2.4, 0], [1.45, 1.45, .7]])
    Q, L, v = polish(P)
    assert abs(L - L0) < 1e-9 and v < 1e-12 and g.min_gap(Q) > -1e-12


def test_polish_result_is_feasible_even_if_stopped_early():
    from sis.fault import NP, anneal, realise
    from sis.geometry import min_gap
    from sis.polish import polish
    c, p = anneal(14, 13.8, .02, .1, 3000, .7, .1, 0, np.zeros(NP), False, .2, .8)
    for it in (6, 12):
        Q, L, v = polish(realise(14, 13.8, p, .02), max_iter=it, weld=True)
        if v < 1e-4:
            assert v < 1e-12 and min_gap(Q) > -1e-12
