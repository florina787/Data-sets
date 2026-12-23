"""Double-precision geometry of unit squares (no optimisation logic here).

Pair gap.  For squares i and j let d = c_j - c_i and phi = theta_j - theta_i.
Projected on a unit edge normal u of either square, one square has half-width
1/2 and the other h(phi) = (|cos phi| + |sin phi|)/2, so the signed gap along u is

    g_u = |d . u| - 1/2 - h(phi).

By the Separating Axis Theorem the interiors are disjoint iff max_u g_u >= 0
over the four edge normals.  max_u g_u < 0 is minus the penetration depth.
"""
import math

import numpy as np

HALF_PI = math.pi / 2
SQRT2 = math.sqrt(2.0)


def normalize_angles(theta):
    """Map angles to [-pi/4, pi/4] using the square's 90-degree symmetry."""
    theta = np.asarray(theta, dtype=float)
    return theta - HALF_PI * np.round(theta / HALF_PI)


def vertices(P):
    """Corners, shape (n, 4, 2), counter-clockwise."""
    P = np.atleast_2d(np.asarray(P, dtype=float))
    c, s = np.cos(P[:, 2]), np.sin(P[:, 2])
    local = np.array([[0.5, 0.5], [-0.5, 0.5], [-0.5, -0.5], [0.5, -0.5]])
    out = np.empty((len(P), 4, 2))
    out[:, :, 0] = P[:, 0, None] + c[:, None] * local[:, 0] - s[:, None] * local[:, 1]
    out[:, :, 1] = P[:, 1, None] + s[:, None] * local[:, 0] + c[:, None] * local[:, 1]
    return out


def half_extent(theta):
    """Half-width of the axis-aligned bounding box of a unit square."""
    return 0.5 * (np.abs(np.cos(theta)) + np.abs(np.sin(theta)))


def bounding_box(P):
    """(min_x, min_y, max_x, max_y) over all corners."""
    v = vertices(P)
    return (v[..., 0].min(), v[..., 1].min(), v[..., 0].max(), v[..., 1].max())


def container_side(P):
    """Side of the smallest axis-aligned square containing the packing."""
    x0, y0, x1, y1 = bounding_box(P)
    return max(x1 - x0, y1 - y0)


def to_origin(P):
    """Translate so that the bounding box starts at (0, 0)."""
    Q = np.array(P, dtype=float)
    x0, y0, _, _ = bounding_box(Q)
    Q[:, 0] -= x0
    Q[:, 1] -= y0
    return Q


def pair_gaps(P, i, j):
    """Signed SAT gap for index arrays i, j (>= 0: interiors disjoint)."""
    P = np.asarray(P, dtype=float)
    d = P[j, :2] - P[i, :2]
    c, s = np.cos(P[:, 2]), np.sin(P[:, 2])
    proj = np.stack([
        d[:, 0] * c[i] + d[:, 1] * s[i], -d[:, 0] * s[i] + d[:, 1] * c[i],
        d[:, 0] * c[j] + d[:, 1] * s[j], -d[:, 0] * s[j] + d[:, 1] * c[j]])
    return np.abs(proj).max(axis=0) - 0.5 - half_extent(P[j, 2] - P[i, 2])


def close_pairs(P, reach=SQRT2 + 1e-6):
    """Index arrays (i < j) of pairs with centre distance <= reach (cell grid).

    Squares whose centres are further apart than sqrt(2) can never overlap.
    """
    P = np.asarray(P, dtype=float)
    n = len(P)
    if n < 2:
        e = np.empty(0, dtype=np.int64)
        return e, e
    cell = np.floor((P[:, :2] - P[:, :2].min(axis=0)) / reach).astype(np.int64)
    w = cell[:, 1].max() + 3
    key = cell[:, 0] * w + cell[:, 1]
    order = np.argsort(key, kind="stable")
    skey = key[order]
    I, J = [], []
    for dk in (0, 1, w - 1, w, w + 1):  # half stencil: each cell pair once
        lo = np.searchsorted(skey, key + dk, "left")
        hi = np.searchsorted(skey, key + dk, "right")
        cnt = hi - lo
        src = np.repeat(np.arange(n), cnt)
        off = np.arange(cnt.sum()) - np.repeat(np.cumsum(cnt) - cnt, cnt)
        dst = order[np.repeat(lo, cnt) + off]
        keep = src < dst if dk == 0 else np.ones(len(src), dtype=bool)
        I.append(src[keep])
        J.append(dst[keep])
    i, j = np.concatenate(I), np.concatenate(J)
    d = P[j, :2] - P[i, :2]
    keep = (d * d).sum(axis=1) <= reach * reach
    i, j = i[keep], j[keep]
    return np.minimum(i, j), np.maximum(i, j)


def min_gap(P):
    """Smallest pair gap (inf if no pair is close): negative means overlap."""
    i, j = close_pairs(P)
    return float(pair_gaps(P, i, j).min()) if len(i) else math.inf


def collision_count(P, tol=1e-9):
    """Number of pairs overlapping by more than ``tol``."""
    i, j = close_pairs(P)
    return int((pair_gaps(P, i, j) < -tol).sum()) if len(i) else 0
