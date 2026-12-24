"""Re-pack a small region of a large packing while everything else stays fixed.

The usual question is "does one more square fit?": the cost depends on the size
of the region and not on n, so it is as fast at n = 1000 as at n = 50.
"""
import math

import numpy as np
from numba import njit

from .engine import pair_gap


@njit(cache=True)
def _energy(X, m, O, OC, OS, L, G):
    G[:] = 0.0
    E = 0.0
    C, S = np.cos(X[2::3]), np.sin(X[2::3])
    no = len(O)
    for i in range(m):
        x, y, c, s = X[3 * i], X[3 * i + 1], C[i], S[i]
        h = .5 * (abs(c) + abs(s))
        dh = .5 * ((-s if c > 0 else s) + (c if s > 0 else -c))
        for k in range(2):
            v = h - X[3 * i + k]
            if v > 0:
                E += v * v; G[3 * i + k] -= 2 * v; G[3 * i + 2] += 2 * v * dh
            v = X[3 * i + k] + h - L
            if v > 0:
                E += v * v; G[3 * i + k] += 2 * v; G[3 * i + 2] += 2 * v * dh
        for j in range(i + 1, m + no):
            if j < m:
                xj, yj, cj, sj = X[3 * j], X[3 * j + 1], C[j], S[j]
            else:
                xj, yj, cj, sj = O[j - m, 0], O[j - m, 1], OC[j - m], OS[j - m]
            dx, dy = xj - x, yj - y
            if dx * dx + dy * dy >= 2.0:
                continue
            g, k = pair_gap(dx, dy, c, s, cj, sj)
            if g >= 0:
                continue
            E += g * g
            a, b = (c, s) if k < 2 else (cj, sj)
            if k % 2:
                ux, uy, vx, vy = -b, a, -a, -b
            else:
                ux, uy, vx, vy = a, b, -b, a
            sg = 1.0 if dx * ux + dy * uy >= 0 else -1.0
            cp, sp = c * cj + s * sj, c * sj - s * cj
            dp = .5 * ((-sp if cp > 0 else sp) + (cp if sp > 0 else -cp))
            f = 2 * g
            t = f * sg * (dx * vx + dy * vy)
            G[3 * i] -= f * sg * ux; G[3 * i + 1] -= f * sg * uy; G[3 * i + 2] += f * dp
            if k < 2:
                G[3 * i + 2] += t
            if j < m:
                G[3 * j] += f * sg * ux; G[3 * j + 1] += f * sg * uy; G[3 * j + 2] -= f * dp
                if k >= 2:
                    G[3 * j + 2] += t
    return E


@njit(cache=True)
def _relax(X, m, O, OC, OS, L, iters, tol, hopeless):
    N, M = 3 * m, 6
    G, G2 = np.empty(N), np.empty(N)
    s_h, y_h, rho, al = np.zeros((M, N)), np.zeros((M, N)), np.zeros(M), np.zeros(M)
    E = old = _energy(X, m, O, OC, OS, L, G)
    c = head = 0
    for it in range(1, iters + 1):
        if E <= tol:
            break
        d = -G
        for q in range(c):
            k = (head - 1 - q) % M
            al[k] = rho[k] * np.dot(s_h[k], d)
            d -= al[k] * y_h[k]
        if c:
            k = (head - 1) % M
            d /= rho[k] * np.dot(y_h[k], y_h[k])
        else:
            d *= .25
        for q in range(c - 1, -1, -1):
            k = (head - 1 - q) % M
            d += (al[k] - rho[k] * np.dot(y_h[k], d)) * s_h[k]
        gd = np.dot(G, d)
        if gd >= 0:
            c, d = 0, -.25 * G
            gd = np.dot(G, d)
            if gd > -1e-34:
                break
        mx = np.max(np.abs(d))
        t = 1.0 if mx < .2 else .2 / mx
        ok = False
        for _ in range(20):
            X2 = X + t * d
            E2 = _energy(X2, m, O, OC, OS, L, G2)
            if E2 <= E + 1e-4 * t * gd:
                ok = True
                break
            t *= .4
        if not ok:
            if c == 0:
                break
            c = 0
            continue
        s_h[head], y_h[head] = X2 - X, G2 - G
        sy = np.dot(s_h[head], y_h[head])
        if sy > 1e-300:
            rho[head] = 1 / sy
            head, c = (head + 1) % M, min(c + 1, M)
        X[:], G[:], E = X2, G2, E2
        if it % 30 == 0:
            if old - E < (.1 if E > hopeless else 1e-3) * E:
                break
            old = E
    return E


@njit(cache=True)
def _stress(X, m, O, OC, OS, L, i):
    """Squared overlaps of free square i."""
    x, y, c, s = X[3 * i], X[3 * i + 1], math.cos(X[3 * i + 2]), math.sin(X[3 * i + 2])
    h = .5 * (abs(c) + abs(s))
    E = 0.0
    for v in (h - x, x + h - L, h - y, y + h - L):
        E += max(v, 0.0) ** 2
    for j in range(m + len(O)):
        if j == i:
            continue
        if j < m:
            dx, dy, cj, sj = X[3 * j] - x, X[3 * j + 1] - y, math.cos(X[3 * j + 2]), math.sin(X[3 * j + 2])
        else:
            dx, dy, cj, sj = O[j - m, 0] - x, O[j - m, 1] - y, OC[j - m], OS[j - m]
        if dx * dx + dy * dy < 2:
            g, _ = pair_gap(dx, dy, c, s, cj, sj)
            E += min(g, 0.0) ** 2
    return E


@njit(cache=True)
def hop(X, m, O, L, T, hops, seed, restart):
    """Basin hopping for zero overlap. T: angles worth trying (radians).
    Returns (energy, hops used, X)."""
    np.random.seed(seed)
    OC, OS = np.cos(O[:, 2]), np.sin(O[:, 2])
    E0 = _relax(X, m, O, OC, OS, L, 400, 1e-20, 1e-4)
    cur, Ec, best, Eb, idle = X.copy(), E0, X.copy(), E0, 0
    for it in range(hops):
        if Eb <= 1e-19:
            return Eb, it, best
        if idle > restart:
            cur[:], Ec, idle = best if np.random.random() < .5 else X, 1e9, 0
        Z = cur.copy()
        r = np.random.random()
        if r < .6:
            for _ in range(1 + (np.random.random() < .3)):
                i = np.random.randint(m)
                if np.random.random() < .7:  # tournament for a stressed square
                    e = _stress(Z, m, O, OC, OS, L, i)
                    for _ in range(4):
                        j = np.random.randint(m)
                        ej = _stress(Z, m, O, OC, OS, L, j)
                        if ej > e:
                            i, e = j, ej
                eb = 1e9
                for _ in range(12):  # best of a few landing spots
                    k = np.random.randint(m)
                    old = Z[3 * i:3 * i + 3].copy()
                    Z[3 * i] = cur[3 * k] + np.random.uniform(-1, 1)
                    Z[3 * i + 1] = cur[3 * k + 1] + np.random.uniform(-1, 1)
                    Z[3 * i + 2] = T[np.random.randint(len(T))] if np.random.random() < .7 else np.random.uniform(0, math.pi / 2)
                    e = _stress(Z, m, O, OC, OS, L, i)
                    if e < eb:
                        eb = e
                    else:
                        Z[3 * i:3 * i + 3] = old
        else:
            i = np.random.randint(m)
            rad, a = np.random.uniform(1, 3), np.random.uniform(.05, .6)
            t = T[np.random.randint(len(T))] if r > .9 else 1e9
            x, y = cur[3 * i], cur[3 * i + 1]
            for j in range(m):
                if (cur[3 * j] - x) ** 2 + (cur[3 * j + 1] - y) ** 2 < rad * rad:
                    if t < 1e8:
                        Z[3 * j + 2] = t
                    else:
                        for k in range(3):
                            Z[3 * j + k] += a * np.random.normal()
        E = _relax(Z, m, O, OC, OS, L, 400, 1e-20, 1e-4)
        idle += 1
        if E < Ec * (1 + .15 * np.random.random()):
            if E < .99 * Ec:
                idle = 0
            cur[:], Ec = Z, E
            if E < Eb:
                best[:], Eb = Z, E
    return Eb, hops, best


def pick_region(P, rng, tilted=None, r=(2.2, 3.7)):
    """Mask of squares around a random point of the tilted part."""
    if tilted is None:
        tilted = np.flatnonzero(np.abs(np.mod(P[:, 2] + math.pi / 4, math.pi / 2) - math.pi / 4) > .03)
    if len(tilted) == 0:
        tilted = np.arange(len(P))
    # joints are where tilted and upright squares mix: prefer mixed surroundings
    is_t = np.zeros(len(P), bool)
    is_t[tilted] = True
    best = None
    for _ in range(3):
        c = P[rng.choice(tilted), :2] + rng.normal(0, .7, 2)
        d = ((P[:, :2] - c) ** 2).sum(axis=1)
        m = is_t[d < 6]
        mix = min(m.mean(), 1 - m.mean()) if len(m) else 0
        if best is None or mix > best[0]:
            best = (mix, d)
    return best[1] < rng.uniform(*r) ** 2


def insert(P, L, rng, hops=800, add=1, restart=80, free=None):
    """Re-pack a region with ``add`` more squares, overlaps allowed. Returns
    (packing, energy): energy ~0 means it fits, a few 1e-3 is usually worth a
    global polish, which spreads the cost over the whole packing."""
    P = np.asarray(P, float)
    if free is None:
        free = pick_region(P, rng)
    A, O = P[free], P[~free]
    if len(A) == 0 or len(A) + add < 1:
        return P, math.inf
    far = ((O[:, None, :2] - A[None, :, :2]) ** 2).sum(axis=2).min(axis=1) if len(O) else np.empty(0)
    T = np.unique(np.round(np.append(np.mod(P[:, 2], math.pi / 2), 0.0), 2))
    if add > 0:
        X = np.vstack([A, A[rng.integers(len(A), size=add)] + rng.normal(0, .4, (add, 3))])
    else:
        X = A[rng.permutation(len(A))[:len(A) + add]]
    X = X.ravel().copy()
    E, _, B = hop(X, len(X) // 3, np.ascontiguousarray(O[far < 25]).reshape(-1, 3), L, T, hops, int(rng.integers(2**31)), restart)
    return np.vstack([O, B.reshape(-1, 3)]), E
