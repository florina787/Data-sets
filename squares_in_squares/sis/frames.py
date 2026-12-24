"""L-frame packings: an upright core and two bands of slightly tilted bars.

In a box of side K - eps a bar of b squares fits a slot of width b - eps when
turned by theta with b (1 - cos theta) - sin theta = eps. One such slot runs
along the right wall, one along the top of the remaining box, and the core is an
exact (K - b1) x (K - b2) grid, so the two slots are independent problems.

The layout is published work: Ryu's L-frame, ends filled with upright layers by
Daniel and Fang, separate widths by Karimi (as described in Ross Wade's Kaggle
notebook "Jammed squares", 2026-11). Here each band end is filled optimally
from two lattices, the bars' own (shortened bars) and the wall's upright one, by
bipartite matching.
"""
import math
from functools import lru_cache

import numpy as np

from .bands import best_mix

QY = 24  # resolution of the end lift


def tilt(b, eps):
    """Larger root of b (1 - cos t) - sin t = eps."""
    R, phi = math.hypot(b, 1), math.atan2(1, b)
    c = (b - eps) / R          # b cos t + sin t = R cos(t - phi)
    return phi + math.acos(c)


def bar_squares(b, th, y, rows):
    """Squares of bars whose lowest vertex is at height y + r sec(th), r in rows."""
    c, s = math.cos(th), math.sin(th)
    a = np.arange(b) + .5
    out = []
    for r in rows:
        y0 = y + r / c
        out.append(np.column_stack([s + a * c - .5 * s, y0 + a * s + .5 * c, np.full(b, th)]))
    return np.vstack(out) if out else np.empty((0, 3))


@lru_cache(maxsize=None)
def end_fill(b, eps, q):
    """Best filling below a first bar with lift y = q/QY * sec(th).

    Returns coordinates (slot frame, floor y = 0). The lift may exceed one bar
    pitch only by omission of bars, so one pitch of lifts is enough.
    """
    th = tilt(b, eps)
    W, y = b - eps, q / QY / math.cos(th)
    top = y + b * math.sin(th) + math.cos(th)
    m = math.ceil(b * math.sin(th)) + 2
    T = bar_squares(b, th, y, range(-m, 0))
    h = .5 * (math.cos(th) + math.sin(th))
    T = T[T[:, 1] - h >= -1e-11]
    i, j = np.meshgrid(np.arange(b - 1), np.arange(math.ceil(top)), indexing="ij")
    U = np.column_stack([W - .5 - i.ravel(), .5 + j.ravel(), np.zeros(i.size)])
    bar = bar_squares(b, th, y, [0, 1])
    if len(U):  # keep upright cells clear of the first full bars and below them
        from .geometry import pair_gaps
        P = np.vstack([U, bar])
        a, c = np.meshgrid(np.arange(len(U)), len(U) + np.arange(len(bar)), indexing="ij")
        g = pair_gaps(P, a.ravel(), c.ravel()).reshape(a.shape).min(axis=1)
        line = y + (U[:, 0] - math.sin(th)) * math.tan(th)
        U = U[(g >= -1e-10) & (U[:, 1] < line)]
    return best_mix(U, T) if len(U) and len(T) else (U if len(U) else T)


@lru_cache(maxsize=None)
def _ends(b, eps):
    return np.array([len(end_fill(b, eps, q)) for q in range(QY)])


@lru_cache(maxsize=None)
def slot(b, length, eps):
    """(count, bars, q_bottom, q_top) for a (b - eps) x length slot."""
    th = tilt(b, eps)
    pitch = 1 / math.cos(th)
    h = b * math.sin(th) + math.cos(th)
    E = _ends(b, eps)
    best = (math.floor(length + 1e-9) * (b - 1), 0, 0, 0)
    for q in range(QY):
        free = length - h - q / QY * pitch
        if free < -1e-11:
            break
        R = math.floor(free / pitch + 1e-11) + 1
        rest = free - (R - 1) * pitch
        q2 = min(QY - 1, math.floor(rest / pitch * QY + 1e-9))
        c = R * b + int(E[q]) + int(E[q2])
        if c > best[0]:
            best = (c, R, q, q2)
    return best


def slot_packing(b, length, eps):
    n, R, q, q2 = slot(b, length, eps)
    W = b - eps
    if R == 0:
        i, j = np.meshgrid(np.arange(b - 1), np.arange(math.floor(length + 1e-9)), indexing="ij")
        return np.column_stack([i.ravel() + .5, j.ravel() + .5, np.zeros(i.size)])
    th = tilt(b, eps)
    y = q / QY / math.cos(th)
    A = end_fill(b, eps, q)
    B = end_fill(b, eps, q2) * [-1, -1, 1] + [W, length, 0]
    return np.vstack([A, bar_squares(b, th, y, range(R)), B])


def frame_count(K, b1, b2, eps):
    """Right slot runs the full height; the top slot is K - b1 long."""
    top = slot(b2, K - b1, eps)[0] if b2 else 0
    return (K - b1) * (K - b2) + slot(b1, round(K - eps, 12), eps)[0] + top


def frame(K, b1, b2, eps):
    S = K - eps
    i, j = np.meshgrid(np.arange(K - b1), np.arange(K - b2), indexing="ij")
    core = np.column_stack([i.ravel() + .5, j.ravel() + .5, np.zeros(i.size)])
    V = slot_packing(b1, round(S, 12), eps) + [K - b1, 0, 0]
    H = slot_packing(b2, K - b1, eps)
    H = np.column_stack([H[:, 1], H[:, 0] + K - b2, -H[:, 2]])  # reflect in y = x
    return np.vstack([core, V, H])


def frame_table(n_max=1000, b_range=range(3, 15), eps_grid=None):
    """{n: (side, (K, b1, b2, eps))}, the best frame reaching each n."""
    eps_grid = np.round(np.arange(0.004, 0.6, 0.004), 4) if eps_grid is None else eps_grid
    best = {}
    for eps in map(float, eps_grid):
        for K in range(5, math.isqrt(n_max - 1) + 2):
            c, b1, b2 = max((frame_count(K, b1, b2, eps), b1, b2) for b1 in b_range if b1 < K
                            for b2 in b_range if b2 < K)
            c = min(c, n_max)
            if c > (K - 1) ** 2 and K - eps < best.get(c, (1e9,))[0]:
                best[c] = (K - eps, (K, b1, b2, eps))
    return best


class Frames:
    """L-frames whose ends come from an ``EndLibrary``.

    ``sols[b, eps]`` maps m to (lid, coordinates) and is exact at that eps, so
    every entry of ``table`` is a feasible packing before any polishing.
    """

    def __init__(self, sols):
        self.sols = sols
        self.lids = {k: {m: v[0] for m, v in sol.items()} for k, sol in sols.items()}
        self._pairs, self._slots = {}, {}

    def pairs(self, b, eps):
        """Undominated (lid sum, squares, m1, m2)."""
        if (b, eps) not in self._pairs:
            L = self.lids[b, eps]
            best = {}
            for m1, y1 in L.items():
                for m2, y2 in L.items():
                    if m2 <= m1 and y1 + y2 < best.get(m1 + m2, (9e9,))[0]:
                        best[m1 + m2] = (y1 + y2 + 1e-10, m1 + m2, m1, m2)
            self._pairs[b, eps] = np.array(sorted(best.values()))
        return self._pairs[b, eps]

    def slot(self, b, length, eps):
        key = (b, length, eps)
        if key not in self._slots:
            th = tilt(b, eps)
            p = 1 / math.cos(th)
            A = self.pairs(b, eps)
            R = np.floor((length - b * math.sin(th) - math.cos(th) - A[:, 0]) / p + 1e-9) + 1
            c = np.where(R >= 1, R * b + A[:, 1], -1)
            i = int(c.argmax())
            up = math.floor(length + 1e-9) * (b - 1)
            self._slots[key] = (int(c[i]), int(R[i]), int(A[i, 2]), int(A[i, 3])) if c[i] > up else (up, 0, 0, 0)
        return self._slots[key]

    def count(self, K, b1, b2, eps):
        return ((K - b1) * (K - b2) + self.slot(b1, round(K - eps, 6), eps)[0]
                + self.slot(b2, float(K - b1), eps)[0])

    def table(self, n_max=1000, keep=3):
        """{n: [(side, K, b1, b2, eps), ...]}, a few different shapes per n."""
        out = {}
        widths = {}
        for b, e in self.lids:
            widths.setdefault(e, []).append(b)
        for e, bs in widths.items():
            for K in range(8, math.isqrt(n_max - 1) + 2):
                for b1 in bs:
                    for b2 in bs:
                        if max(b1, b2) >= K:
                            continue
                        n = min(self.count(K, b1, b2, e), n_max)
                        if n > (K - 1) ** 2:
                            for m in range(n, max((K - 1) ** 2, n - 4), -1):
                                c = out.setdefault(m, {})
                                if K - e < c.get((K, b1, b2), 9e9):
                                    c[K, b1, b2] = K - e
        return {n: sorted((s, *k, round(k[0] - s, 6)) for k, s in c.items())[:keep] for n, c in out.items()}

    def slot_packing(self, b, length, eps):
        _, R, m1, m2 = self.slot(b, length, eps)
        if R == 0:
            return slot_packing_upright(b, length)
        th, W = tilt(b, eps), b - eps
        y1, y2 = self.lids[b, eps][m1], self.lids[b, eps][m2]
        p, h = 1 / math.cos(th), b * math.sin(th) + math.cos(th)
        free = length - h - (R - 1) * p - y1 - y2
        A = self.sols[b, eps][m1][1]
        B = self.sols[b, eps][m2][1] * [-1, -1, 1] + [W, length, 0]
        return np.vstack([A, bar_squares(b, th, y1 + free / 2, range(R)), B])

    def seed(self, K, b1, b2, eps):
        i, j = np.meshgrid(np.arange(K - b1), np.arange(K - b2), indexing="ij")
        core = np.column_stack([i.ravel() + .5, j.ravel() + .5, np.zeros(i.size)])
        V = self.slot_packing(b1, round(K - eps, 6), eps) + [K - b1, 0, 0]
        H = self.slot_packing(b2, float(K - b1), eps)
        H = np.column_stack([H[:, 1], H[:, 0] + K - b2, -H[:, 2]])
        return np.vstack([core, V, H])


def slot_packing_upright(b, length):
    i, j = np.meshgrid(np.arange(b - 1), np.arange(math.floor(length + 1e-9)), indexing="ij")
    return np.column_stack([i.ravel() + .5, j.ravel() + .5, np.zeros(i.size)])
