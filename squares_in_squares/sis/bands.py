"""Tilted bands at any angle, combined optimally with upright corner grids.

Two families of squares are laid over the box: U, upright cells anchored to the
walls (so they do not overlap each other), and T, a lattice at angle theta.
Conflicts only occur between U and T, so the largest compatible subset is a
maximum independent set in a bipartite graph, found exactly by matching
(Koenig's theorem). The band's outline is therefore an output, not an input.

``tol`` lets pairs overlap by up to that depth; such seeds hold more squares and
are meant to be repaired by the quench in ``search.py``.
"""
import math

import numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import breadth_first_order, maximum_bipartite_matching
from scipy.spatial import cKDTree

from .geometry import SQRT2, half_extent, pair_gaps


def upright_cells(L, split, t=0):
    """Bottom-left grid below x+y=split, top-right grid above it, and staircase
    pieces with t cells on each wall in the other two corners."""
    k = math.floor(L + 1e-9)
    i, j = np.meshgrid(np.arange(k), np.arange(k), indexing="ij")
    i, j = i.ravel(), j.ravel()
    bl = i + j + 2 <= split + 1e-9
    tr = i + j + 2 <= 2 * L - split + 1e-9
    A = np.column_stack([i[bl] + .5, j[bl] + .5])
    B = np.column_stack([L - i[tr] - .5, L - j[tr] - .5])
    P = np.vstack([A, B])
    if t > 0:
        c = i + j < t
        C = np.column_stack([i[c] + .5, L - j[c] - .5])
        C = np.vstack([C, C[:, ::-1]])
        if len(P):
            d = np.abs(P[:, None] - C[None]).max(axis=2).min(axis=1)
            P = P[d > 1 - 1e-9]
        P = np.vstack([P, C])
    return np.column_stack([P, np.zeros(len(P))])


def tilted_lattice(L, theta, u0, v0, tol=0.0):
    """All cells of the lattice turned by theta (offset u0, v0) inside the box."""
    m = math.ceil(L) + 2
    a, b = np.meshgrid(np.arange(-m, m + 1), np.arange(-m, m + 1), indexing="ij")
    a, b = a.ravel() + u0, b.ravel() + v0
    c, s = math.cos(theta), math.sin(theta)
    x, y = L / 2 + c * a - s * b, L / 2 + s * a + c * b
    h = half_extent(theta) - tol
    ok = (x >= h) & (y >= h) & (x <= L - h) & (y <= L - h)
    return np.column_stack([x[ok], y[ok], np.full(ok.sum(), theta)])


def best_mix(U, T, tol=0.0, side=0):
    """Largest subset of U and T whose cross pairs overlap by at most ``tol``.

    side picks one of the two extremal maximum sets.
    """
    if not len(T) or not len(U):
        return np.vstack([U, T])
    m = cKDTree(U[:, :2]).sparse_distance_matrix(cKDTree(T[:, :2]), SQRT2, output_type="ndarray")
    P = np.vstack([U, T])
    nu, nt = len(U), len(T)
    bad = pair_gaps(P, m["i"], m["j"] + nu) < -tol - 1e-10
    i, j = m["i"][bad], m["j"][bad]
    if side:
        i, j, nu, nt = j, i, nt, nu
        P = np.vstack([T, U])
    G = csr_matrix((np.ones(len(i), np.int8), (i, j)), shape=(nu, nt))
    mate = maximum_bipartite_matching(G, perm_type="column")  # row -> column
    row = np.flatnonzero(mate >= 0)
    free = np.flatnonzero(mate < 0)
    # Z: vertices reachable from free rows by alternating paths.
    N = nu + nt + 1
    src = np.concatenate([np.full(len(free), N - 1), i, mate[row] + nu])
    dst = np.concatenate([free, j + nu, row])
    D = csr_matrix((np.ones(len(src), np.int8), (src, dst)), shape=(N, N))
    Z = np.zeros(N, bool)
    Z[breadth_first_order(D, N - 1, return_predecessors=False)] = True
    keep = np.concatenate([Z[:nu], ~Z[nu:nu + nt]])  # rows in Z, columns not in Z
    return P[keep]


def band_seed(L, theta, u0, v0, split, t=0, tol=0.0, side=0):
    return best_mix(upright_cells(L, split, t), tilted_lattice(L, theta, u0, v0, tol), tol, side)
