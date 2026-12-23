"""Closed-form packings: grids, 45-degree diagonal bands (Goebel's family and
its wider versions) and the two composition rules

    border:  a packing of n in side L gives n + 2*floor(L) + 1 in side L + 1
    drop:    a packing of n + 1 gives a packing of n in the same side.
"""
import math
from functools import lru_cache

import numpy as np

from .geometry import SQRT2
from .score import N_MAX, grid_side


def grid(n):
    k = grid_side(n)
    i = np.arange(n)
    return np.column_stack([i % k + 0.5, i // k + 0.5, np.zeros(n)])


def _depth(c, i):
    """Cells occupied in column i of a top-left corner piece of shape c.

    c >= 0: a c x c block.  c < 0: a staircase with -c - 1 cells on each wall.
    """
    return (c if i < c else 0) if c >= 0 else max(0, -c - 1 - i)


def _corner_cells(L, m, c):
    """Unit cells (i, j) with (i+1)+(j+1) <= m, clear of the off-diagonal corners."""
    k = math.floor(L + 1e-11)
    return [(i, j) for i in range(min(k, m - 1)) for j in range(min(k, m - 1 - i))
            if j < k - _depth(c, i) and i < k - _depth(c, j)]


@lru_cache(maxsize=None)
def _corner_count(k, m, c):
    if c == 0:
        return sum(max(0, min(k, m - 1 - i)) for i in range(k))
    return len(_corner_cells(k, m, c))


def _piece(c):
    """Cells of a corner piece, counted from its corner."""
    return [(i, j) for i in range(abs(c)) for j in range(_depth(c, i))]


def _rows(L, m, w, c=0):
    """Squares per tilted row between x+y=m and x+y=m+w*sqrt2.

    v bounds |y - x| at the row's end edge: it must stay in the box, and pass
    below the corner piece, beside it, or short of its inner vertices.
    """
    d = _depth(c, 0)
    out = []
    for r in range(w):
        s = m + r * SQRT2
        v = min(s, 2 * L - s - SQRT2)
        if d:
            v = min(v, max(2 * (L - d) - s - SQRT2, s - 2 * d, L - (2 * c if c > 0 else -c)))
        out.append(max(0, math.floor(SQRT2 * v + 1e-11)))
    return out


def _params(L, m, w):
    return math.floor(L + 1e-11), math.floor(2 * L - m - w * SQRT2 + 1e-11)


def band_count(L, m, w, c=0):
    k, p = _params(L, m, w)
    if p < 0 or 2 * _depth(c, 0) > k:
        return 0
    return _corner_count(k, m, c) + _corner_count(k, p, c) + sum(_rows(L, m, w, c)) + 2 * len(_piece(c))


def band(L, m, w, c=0):
    """Upright grids at bottom-left and top-right, w tilted rows between, and
    corner pieces of shape c in the other two corners (Goebel: w = c = 1)."""
    k, p = _params(L, m, w)
    out = [(i + .5, j + .5, 0.) for i, j in _corner_cells(L, m, c)]
    out += [(L - i - .5, L - j - .5, 0.) for i, j in _corner_cells(L, p, c)]
    out += [(i + .5, L - j - .5, 0.) for i, j in _piece(c)]
    out += [(L - i - .5, j + .5, 0.) for i, j in _piece(c)]
    for r, q in enumerate(_rows(L, m, w, c)):
        mid = (m + (r + .5) * SQRT2) / 2
        for a in range(q):
            t = (a - (q - 1) / 2) / SQRT2
            out.append((mid + t, mid - t, math.pi / 4))
    return np.array(out)


def structured_table(n_max=N_MAX, seeds=None, max_w=20, max_c=3, max_t=34):
    """Best side for every n from grids, bands, optional seeds {n: L}, and the
    border/drop closure. Returns {n: (L, recipe)}; see ``realise``."""
    best = {n: (float(grid_side(n)), ("grid",)) for n in range(1, n_max + 1)}

    def offer(n, L, recipe):
        if n > n_max:
            n_, n = n, n_max
            recipe = ("drop", n_, recipe)
        if n >= 1 and L < best[n][0] - 1e-12:
            best[n] = (L, recipe)

    K = grid_side(n_max)
    for w in range(1, max_w + 1):
        for m in range(2, K + 2):
            Ls = {(m + p + w * SQRT2) / 2 for p in range(m, 2 * K)}
            for r in {0, w - 1}:
                s = m + r * SQRT2
                Ls |= {(s + SQRT2 + q / SQRT2) / 2 for q in range(1, int(2 * K))}
            for c in (*range(max_c + 1), *range(-max_t, -2)):
                more = set()
                if c:
                    d = _depth(c, 0)
                    more = {q / SQRT2 + (2 * c if c > 0 else -c) for q in range(1, 2 * K)}
                    if c > 0:
                        more |= {L + d for L in Ls}
                for L in Ls | more:
                    if (m + w * SQRT2) / 2 <= L <= K:
                        offer(band_count(L, m, w, c), L, ("band", L, m, w, c))
    for n, L in (seeds or {}).items():
        offer(n, L, ("seed", n))
    # Closure: drops go down, borders go up by one unit of side.
    changed = True
    while changed:
        changed = False
        for n in range(n_max - 1, 0, -1):
            if best[n + 1][0] < best[n][0] - 1e-12:
                r = best[n + 1][1]
                best[n] = (best[n + 1][0], ("drop", *(r[1:] if r[0] == "drop" else (n + 1, r))))
                changed = True
        for n in range(1, n_max + 1):
            L, r = best[n]
            n2 = n + 2 * math.floor(L + 1e-11) + 1
            if n2 <= n_max and L + 1 < best[n2][0] - 1e-12:
                best[n2] = (L + 1, ("border", n, r))
                changed = True
    return best


def realise(n, recipe, seeds=None):
    """Coordinates for a recipe from ``structured_table``."""
    kind = recipe[0]
    if kind == "grid":
        return grid(n)
    if kind == "band":
        P = band(*recipe[1:])
    elif kind == "seed":
        P = np.array(seeds[recipe[1]])
    elif kind == "drop":
        P = realise(recipe[1], recipe[2], seeds)
    elif kind == "border":
        P = add_border(realise(recipe[1], recipe[2], seeds))
    return P[:n] if len(P) > n else P


def add_border(P, L=None):
    """Add an L-shaped unit border on the right and top (side L -> L + 1)."""
    from .geometry import container_side, to_origin
    P = to_origin(P)
    L = container_side(P) if L is None else L
    k = math.floor(L + 1e-11)
    g = 1e-13  # keeps the new contacts clear of rounding error
    side = [(L + g + .5, i + .5, 0.) for i in range(k)]
    top = [(i + .5, L + g + .5, 0.) for i in range(k)]
    return np.vstack([P, side, top, [(L + g + .5, L + g + .5, 0.)]])
