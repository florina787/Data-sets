"""Composition of rectangular gadgets along the box diagonal.

A gadget holds w*h + D squares in a (w+f) x (h+f) rectangle. A chain of gadgets
runs from the bottom-left to the top-right of a (K+f)-box. Upright squares below
the chain sit f to the right, those above it f higher, so any chain whose
footprints (and one-unit buffers) sum to K x K holds K^2 + sum(D) squares.

Consecutive gadgets can only collide in an f x f square at their shared corner.
That is avoided if one of them leaves the corner empty, or by a buffer row or
column. This chain principle was published for this competition by Chris Deotte
("Multi-Gadget Anti-Diagonal Fault DP", Kaggle, 2026-10-22); this is an
independent implementation, using only gadgets cropped from our own packings.

What we add is ``collisions=1``: a chain may contain colliding corners, which
gives an overfull seed that the search then tries to relax into a real packing.
"""
import json
import math
from pathlib import Path

import numpy as np
from numba import njit

from .geometry import container_side, min_gap, normalize_angles, to_origin, vertices
from .score import N_MAX

DMAX = 64
INF = 9.0


def dihedral(P, L, k):
    Q = P.copy()
    if k & 4:
        Q[:, 0], Q[:, 2] = L - Q[:, 0], -Q[:, 2]
    for _ in range(k & 3):
        x = Q[:, 0].copy()
        Q[:, 0], Q[:, 1] = L - Q[:, 1], x
    return Q


@njit(cache=True)
def _quad_min_max(X, Y):
    """min over a quadrilateral of max(x, y)."""
    best = 1e9
    for a in range(4):
        x, y = X[a], Y[a]
        best = min(best, max(x, y))
        x2, y2 = X[(a + 1) % 4], Y[(a + 1) % 4]
        d, d2 = x - y, x2 - y2
        if d * d2 < 0:
            best = min(best, x + d / (d - d2) * (x2 - x))
    return best


@njit(cache=True)
def _extract(V, k, F, R, sid):
    """Tightest corner crops of one packing into F[w, h, D, flags]."""
    n = len(V)
    xh, yh, din = np.empty(n), np.empty(n), np.empty(n)
    for i in range(n):
        xh[i], yh[i] = V[i, :, 0].max(), V[i, :, 1].max()
        din[i] = _quad_min_max(V[i, :, 0], V[i, :, 1])
    r = np.empty(n)
    hit = np.empty(n, np.bool_)
    for w in range(1, k + 1):
        for h in range(1, k + 1):
            tot = 0
            for i in range(n):
                r[i] = max(xh[i] - w, yh[i] - h)
                if r[i] < 0.9999:
                    tot += 1
            if tot <= w * h:
                continue
            idx = np.flatnonzero(r < 0.9999)
            idx = idx[np.argsort(r[idx])]
            for q in range(tot):
                i = idx[q]
                hit[q] = xh[i] > w + 1e-9 and yh[i] > h + 1e-9 and _quad_min_max(w - V[i, :, 0], h - V[i, :, 1]) < -1e-9
            for fl in range(4):
                for q in range(w * h, tot):
                    f = max(r[idx[q]], 0.0)
                    if q + 1 < tot and r[idx[q + 1]] <= f + 1e-12:
                        continue
                    c = q + 1
                    if fl:
                        for p in range(q + 1):
                            if (fl & 2 and hit[p]) or (fl & 1 and din[idx[p]] < f - 1e-9):
                                c -= 1
                    D = min(c - w * h, DMAX - 1)
                    while D >= 1 and f < F[w, h, D, fl] - 1e-11:
                        F[w, h, D, fl] = f
                        R[w, h, D, fl] = sid
                        D -= 1


@njit(cache=True)
def _chain(K, G, f, coll):
    """Best total D for every footprint (x, y) at level f.

    G: rows (w, h, D, flags, f_gadget, id) sorted by nothing in particular.
    State c: 1 = the current corner is known to be empty. Axis u counts
    collisions used (0..coll). Returns best and back-pointers.
    """
    U = coll + 1
    B = np.full((K + 1, K + 1, 2, U), -1, np.int32)
    T = np.full((K + 1, K + 1, 2, U, 3), -1, np.int32)
    B[0, 0, 1, 0] = 0
    for x in range(K + 1):
        for y in range(K + 1):
            for c in range(2):
                for u in range(U):
                    b = B[x, y, c, u]
                    if b < 0:
                        continue
                    if x < K and b > B[x + 1, y, 1, u]:
                        B[x + 1, y, 1, u] = b
                        T[x + 1, y, 1, u] = (-2, c, u)
                    if y < K and b > B[x, y + 1, 1, u]:
                        B[x, y + 1, 1, u] = b
                        T[x, y + 1, 1, u] = (-3, c, u)
                    for g in range(len(G)):
                        if G[g, 4] > f + 1e-12:
                            continue
                        x2, y2 = x + int(G[g, 0]), y + int(G[g, 1])
                        if x2 > K or y2 > K:
                            continue
                        fl = int(G[g, 3])
                        u2 = u if (c or fl & 1) else u + 1
                        if u2 >= U:
                            continue
                        o = 1 if fl & 2 else 0
                        v = b + int(G[g, 2])
                        if v > B[x2, y2, o, u2]:
                            B[x2, y2, o, u2] = v
                            T[x2, y2, o, u2] = (g, c, u)
    return B, T


class Gadgets:
    def __init__(self, n_max=N_MAX):
        self.K = math.isqrt(n_max - 1)
        self.n_max = n_max
        s = (self.K + 1, self.K + 1, DMAX, 4)
        self.F = np.full(s, INF)
        self.R = np.full(s, -1, np.int64)
        self.src = []
        self.G = None
        self.packs = {}

    def add(self, P):
        P = to_origin(P)
        P[:, 2] = normalize_angles(P[:, 2])
        L = container_side(P)
        k = min(self.K, math.floor(L + 1e-9))
        i = len(self.src)
        self.src.append(P)
        for s in range(8):
            Q = dihedral(P, L, s)
            _extract(vertices(Q), k, self.F, self.R, 8 * i + s)

    def prune(self):
        """List of gadgets that are not dominated by a slightly smaller one."""
        F = self.F
        w, h, D, fl = np.nonzero(F < 1 - 1e-6)
        keep = np.ones(len(w), bool)
        f = F[w, h, D, fl]
        for dw, dh in ((1, 0), (0, 1)):  # growing a gadget by a grid line is free
            keep &= ~(F[w - dw, h - dh, D, fl] <= f + 1e-9)
        for more in (1, 2):              # a clear corner is worth having for free
            sup = (fl & more) == 0
            keep &= ~(sup & (F[w, h, D, fl | more] <= f + 1e-9))
        w, h, D, fl, f = (a[keep] for a in (w, h, D, fl, f))
        self.G = np.column_stack([w, h, D, fl, f, self.R[w, h, D, fl]]).astype(float)
        return self

    # -- realisation ---------------------------------------------------------
    def crop(self, g):
        w, h, D, fl, f, sid = g
        w, h, fl, sid = int(w), int(h), int(fl), int(sid)
        P = self.src[sid // 8]
        Q = dihedral(P, container_side(P), sid % 8)
        V = vertices(Q)
        r = np.maximum(V[..., 0].max(axis=1) - w, V[..., 1].max(axis=1) - h)
        ok = r <= f + 1e-11
        for i in np.flatnonzero(ok):
            if fl & 1 and _quad_min_max(V[i, :, 0], V[i, :, 1]) < f - 1e-9:
                ok[i] = False
            if fl & 2 and _quad_min_max(w - V[i, :, 0], h - V[i, :, 1]) < -1e-9:
                ok[i] = False
        return Q[ok]

    def realise(self, G, B, T, K, f):
        """Best chain for K x K at level f. -> (packing, joints), joints being the
        positions of the gadget corners."""
        c, u = np.unravel_index(int(np.argmax(B[K, K])), B[K, K].shape)
        x = y = K
        steps = []
        while (x, y) != (0, 0):
            g, c, u = T[x, y, c, u]
            w, h = (1, 0) if g == -2 else (0, 1) if g == -3 else (int(G[g, 0]), int(G[g, 1]))
            x, y = x - w, y - h
            steps.append((int(g), x, y, w, h))
        steps.reverse()
        out, joints = [], []
        s = f_prev = 0.0
        prev_out = True
        for g, x, y, w, h in steps:
            if g < 0:
                s, f_prev, prev_out = 0.0, 0.0, True
            else:
                fg, fl = G[g, 4], int(G[g, 3])
                opts = ([s] if prev_out else []) + ([s + f_prev - fg] if fl & 1 else [])
                s = min(max(0.0, min(opts) if opts else s + f_prev - fg), max(0.0, f - fg))
                out.append(self.crop(G[g]) + [x + s, y + s, 0])
                joints.append((x + f / 2, y + f / 2))
                f_prev, prev_out = fg, bool(fl & 2)
            if w:  # upright squares under and over this column range
                i = np.arange(x, x + w)
                a, b = np.meshgrid(i, np.arange(0, y), indexing="ij")
                out.append(np.column_stack([a.ravel() + f + .5, b.ravel() + .5, np.zeros(a.size)]))
                a, b = np.meshgrid(i, np.arange(y + h, K), indexing="ij")
                out.append(np.column_stack([a.ravel() + .5, b.ravel() + f + .5, np.zeros(a.size)]))
        P = np.vstack(out)
        P[:, 2] = normalize_angles(P[:, 2])
        return P, joints

    # -- tables --------------------------------------------------------------
    def profile(self, f, coll=0):
        """Best D for every K at level f."""
        B, _ = _chain(self.K, self.G, f, coll)
        return np.array([max(0, B[k, k].max()) for k in range(self.K + 1)])

    def table(self, coll=0):
        """{n: f}: smallest level reaching n, by bisection over gadget levels."""
        lev = np.unique(np.concatenate([[0.0], np.round(self.G[:, 4] + 5e-12, 11)]))
        out = {}
        lo, hi = self.profile(0.0, coll), self.profile(lev[-1], coll)

        def rec(i, j, a, b):
            if np.array_equal(a, b):
                return
            if j - i == 1:
                for k in range(1, self.K + 1):
                    for D in range(a[k] + 1, min(b[k], 2 * k) + 1):
                        if k * k + D <= self.n_max:
                            out[k * k + D] = lev[j]
                return
            m = (i + j) // 2
            c = self.profile(lev[m], coll)
            rec(i, m, a, c)
            rec(m, j, c, b)

        rec(0, len(lev) - 1, lo, hi)
        return out

    def build(self, n, f, coll=0, rng=None, dropout=0.0):
        """Chain with at least n squares at level f, or None."""
        K = math.isqrt(n - 1)
        G = self.G
        if dropout and rng is not None:
            G = G[rng.random(len(G)) >= dropout]
        G = G[rng.permutation(len(G))] if rng is not None else G
        G = G[(G[:, 4] <= f + 1e-12) & (G[:, 0] <= K) & (G[:, 1] <= K)]
        B, T = _chain(K, G, f, coll)
        if K * K + B[K, K].max() < n:
            return None
        return self.realise(G, B, T, K, f)


def gadget_table(bank=None, n_max=N_MAX, base=None, pool=None):
    """Gadgets from closed forms and stored packings, and a checked packing for
    every n: ``packs[n]`` with side ``side[n]``. ``naive[n]`` is the level that
    would be reached if one corner collision could be relaxed away.

    base: an earlier result to update with whatever is new in the bank.
    pool: directory of further packings (n*.npy) to take gadgets from. The bank's
    library.npz is always used. A packing that is not the best for its own n can
    still hold the best corner gadget.
    """
    from .constructions import grid, realise, structured_table
    A = base
    if A is None:
        A = Gadgets(n_max)
        A.pool, A.own, A.used = structured_table(n_max), {}, {}
        for r in {r for _, r in A.pool.values() if r[0] == "band"}:
            for c in {r[4], 0}:
                A.add(_band(r, c))
        A.packs = {n: grid(n) if r[0] == "grid" else realise(n, r) for n, (_, r) in A.pool.items()}
        A.side = {n: container_side(P) for n, P in A.packs.items()}
    if bank is not None:
        for n in bank.ns():
            L = bank.side(n)
            if n <= n_max and L < A.own.get(n, INF * n) - 1e-13:
                A.own[n] = L
                P = bank.get(n)
                if L < A.side[n] + 1e-11:
                    A.packs[n], A.side[n] = P, L
                if math.isqrt(n) ** 2 != n:
                    A.add(P)
        more = bank.library() if base is None else {}
        if pool is not None:
            # build_library.py lists files that add nothing to the bank and the library
            seen = Path(pool) / "seen.json"
            skip = set(json.loads(seen.read_text())) if seen.exists() else set()
            more |= {f.name: f for f in sorted(Path(pool).glob("n*.npy")) if f.name not in A.used and f.name not in skip}
        for name, P in more.items():
            P = np.load(P) if isinstance(P, Path) else P
            if min_gap(P) > -1e-9:
                A.used[name] = len(A.src)
                A.add(P)
    A.prune()
    A.levels = A.table()
    A.rejected = 0
    for n, f in A.levels.items():
        if math.isqrt(n - 1) + f < A.side[n] - 1e-8:
            P = _checked(A, n, f)
            if P is not None:
                A.packs[n], A.side[n] = P, container_side(P)
            else:
                A.rejected += 1
    for n in range(n_max - 1, 0, -1):  # dropping squares
        if A.side[n + 1] < A.side[n] - 1e-11:
            A.packs[n], A.side[n] = A.packs[n + 1][:n], A.side[n + 1]
    A.naive = A.table(coll=1)
    return A


def _checked(A, n, f, tries=30, levels=40):
    """Valid packing of n squares better than A.side[n], at level f or soon above.

    The chain rules are slightly optimistic: a gadget smaller than f with both
    corners empty can be shifted clear of one neighbour, not always of both. Such
    chains fail the check here, and leaving out random gadgets finds another.
    """
    rng, K = np.random.default_rng(n), math.isqrt(n - 1)
    lev = np.unique(np.round(A.G[:, 4] + 5e-12, 11))
    lev = lev[(lev > f + 1e-11) & (K + lev < A.side[n] - 1e-8)][:levels]
    for g, m in [(f, tries), *((x, 5) for x in lev)]:
        for i in range(m):
            r = A.build(n, g, rng=rng if i else None, dropout=.15 if i else 0.0)
            if r is not None:
                P = r[0][:n]
                if min_gap(P) > -1e-9 and container_side(P) < A.side[n] - 1e-8:
                    return P
    return None


def _band(recipe, c):
    from .constructions import band
    return band(*recipe[1:4], c)
