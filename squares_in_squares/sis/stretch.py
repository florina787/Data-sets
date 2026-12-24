"""Stretching: carry a grown packing from one box size to others.

Cut a packing along a line across its band, move the far part by an integer
vector s = (a, b) and refill with upright squares. A positive move repeats a
piece of the band, a negative one removes a piece. Upright squares keep their
phases because s is an integer, so only the band can clash at the cut. Two cuts
with s1 + s2 = (m, m) turn a (K+f)-box into a (K+m+f)-box; with s1 along one arm
of the band and s2 along the other, both arms change length and the bend is kept.
"""
import math

import numpy as np
from numba import njit

from .geometry import container_side, normalize_angles, to_origin


@njit(cache=True)
def _gap(ax, ay, at, bx, by, bt):
    dx, dy = bx - ax, by - ay
    ca, sa, cb, sb = math.cos(at), math.sin(at), math.cos(bt), math.sin(bt)
    q = max(abs(dx * ca + dy * sa), abs(dy * ca - dx * sa), abs(dx * cb + dy * sb), abs(dy * cb - dx * sb))
    c = ca * cb + sa * sb
    s = sb * ca - cb * sa
    return q - .5 - .5 * (abs(c) + abs(s))


@njit(cache=True)
def _assemble(X, part, W, H, f, tol):
    """X: squares with a part label. Drops squares until no pair of different parts
    overlaps by more than tol, then adds upright squares on the two
    grids of the box (W+f) x (H+f). -> (squares, count, overlap left)."""
    n = len(X)
    M = n + 2 * W * H + 4
    out = np.empty((M, 3))
    head = -np.ones((W + 4, H + 4), np.int64)
    nxt = -np.ones(M, np.int64)
    m = 0
    for i in range(n):
        h = .5 * (abs(math.cos(X[i, 2])) + abs(math.sin(X[i, 2])))
        if X[i, 0] < h - tol or X[i, 1] < h - tol or X[i, 0] > W + f - h + tol or X[i, 1] > H + f - h + tol:
            continue
        out[m] = X[i]
        cx, cy = int(X[i, 0]) + 1, int(X[i, 1]) + 1
        nxt[m] = head[cx, cy]
        head[cx, cy] = m
        part[m] = part[i]
        m += 1
    alive = np.ones(M, np.bool_)
    deg = np.zeros(m)
    pi, pj, pg = [0], [0], [0.0]
    for i in range(m):
        cx, cy = int(out[i, 0]) + 1, int(out[i, 1]) + 1
        for a in range(max(0, cx - 2), min(W + 4, cx + 3)):
            for b in range(max(0, cy - 2), min(H + 4, cy + 3)):
                j = head[a, b]
                while j >= 0:
                    if j > i and part[i] != part[j]:
                        d = (out[i, 0] - out[j, 0]) ** 2 + (out[i, 1] - out[j, 1]) ** 2
                        if d < 2:
                            g = _gap(out[i, 0], out[i, 1], out[i, 2], out[j, 0], out[j, 1], out[j, 2])
                            if g < -1e-7:
                                pi.append(i), pj.append(j), pg.append(-g)
                                if -g > tol:
                                    deg[i] += 1 - g
                                    deg[j] += 1 - g
                    j = nxt[j]
    while True:
        k = int(np.argmax(deg)) if m else 0
        if m == 0 or deg[k] < .5:
            break
        alive[k] = False
        deg[k] = 0
        for e in range(1, len(pi)):
            if pg[e] > tol and (pi[e] == k or pj[e] == k):
                o = pj[e] if pi[e] == k else pi[e]
                if alive[o]:
                    deg[o] -= 1 + pg[e]
    over = 0.0
    for e in range(1, len(pi)):
        if alive[pi[e]] and alive[pj[e]]:
            over += pg[e]
    # upright filler, corners first
    for d in range(max(W, H), -max(W, H) - 1, -1):
        for below in range(2):
            for x in range(W):
                y = x - d if below else x + d
                if y < 0 or y >= H:
                    continue
                px, py = (x + .5 + f, y + .5) if below else (x + .5, y + .5 + f)
                ok = True
                cx, cy = int(px) + 1, int(py) + 1
                for a in range(max(0, cx - 2), min(W + 4, cx + 3)):
                    for b in range(max(0, cy - 2), min(H + 4, cy + 3)):
                        j = head[a, b]
                        while j >= 0:
                            if alive[j]:
                                ddx, ddy = out[j, 0] - px, out[j, 1] - py
                                if ddx * ddx + ddy * ddy < 2:
                                    g = _gap(px, py, 0.0, out[j, 0], out[j, 1], out[j, 2])
                                    if g < -min(tol, .01):
                                        ok = False
                                        break
                                    
                            j = nxt[j]
                        if not ok:
                            break
                    if not ok:
                        break
                if ok:
                    out[m, 0], out[m, 1], out[m, 2] = px, py, 0.0
                    nxt[m] = head[cx, cy]
                    head[cx, cy] = m
                    m += 1
    c = 0
    for i in range(m):
        if alive[i]:
            out[c] = out[i]
            c += 1
    return out[:c], c, over


def cut(P, W, H, f, alpha, c, s, tol=.02):
    """Move everything beyond the line x cos(alpha) + y sin(alpha) = c by s."""
    u = P[:, 0] * math.cos(alpha) + P[:, 1] * math.sin(alpha)
    k = s[0] * math.cos(alpha) + s[1] * math.sin(alpha)
    lo, hi = P[u < c], P[u + k >= c] + [s[0], s[1], 0]
    part = np.r_[np.zeros(len(lo), np.int64), np.ones(len(hi), np.int64)]
    X, m, over = _assemble(np.vstack([lo, hi]), part, W + s[0], H + s[1], f, tol)
    return X, m - (W + s[0]) * (H + s[1]), over


def frame(P):
    """(packing with the band running up to the right, K, f)."""
    P = to_origin(P)
    L = container_side(P)
    K = math.floor(L + 1e-9)
    # upright squares above the band stand on columns x = integer + 1/2
    up = np.abs(P[:, 2]) < 1e-3
    def score(Q):
        U = Q[up]
        r = lambda v: np.abs(v - np.round(v))
        top, bot = U[:, 1] > U[:, 0], U[:, 1] < U[:, 0]
        return (np.minimum(r(U[top, 0] - .5), .1).sum() + np.minimum(r(U[top, 1] - .5 - (L - K)), .1).sum()
                + np.minimum(r(U[bot, 1] - .5), .1).sum() + np.minimum(r(U[bot, 0] - .5 - (L - K)), .1).sum())
    Q = P.copy()
    Q[:, 0], Q[:, 2] = L - P[:, 0], -P[:, 2]
    return (P if score(P) <= score(Q) else Q), K, L - K


def angles(P):
    """Candidate cut normals: along the bars of the main tilts, and 45 degrees."""
    t = np.degrees(P[np.abs(P[:, 2]) > .1, 2]) % 90
    out = [45.0]
    if len(t):
        h = np.bincount(np.round(t).astype(int) % 90, minlength=90)
        for _ in range(2):
            k = int(h.argmax())
            if h[k] < 8:
                break
            out.append(float(k))
            h[max(0, k - 4):k + 5] = 0
    return [math.radians(a) for a in out]


def cuts(P, K, f, rng, reach=5, tries=1500, tol=.02):
    """Best cut found for each shift: {s: (value, alpha, c)}; value is the change in
    surplus over W*H minus a charge for overlaps left to the LP."""
    D0, best = len(P) - K * K, {}
    al = angles(P)
    shifts = [(a, b) for a in range(-reach, reach + 1) for b in range(-reach, reach + 1)
              if (a, b) != (0, 0) and a * b >= 0 and abs(a - b) <= 3]
    for _ in range(tries):
        s = shifts[rng.integers(len(shifts))]
        a = al[rng.integers(len(al))]
        r = abs(s[0] * math.cos(a) + s[1] * math.sin(a))
        c = rng.uniform(2, K * (math.cos(a) + math.sin(a)) - 2)
        if s[0] < 0 or s[1] < 0:
            c = max(c, 1.0)
        X, D, over = cut(P, K, K, f, a, c, s, tol)
        v = D - D0 - 4 * over
        if v > best.get(s, (-99,))[0]:
            best[s] = (v, a, c)
    return best


def stretch(P, rng, tries=1500, tol=.02, k_min=8, k_max=31, top=6):
    """Seeds for other box sizes from one packing: list of (n, L, seed, info)."""
    P, K, f = frame(P)
    if f < 1e-6:
        return []
    B, D0 = cuts(P, K, f, rng, tries=tries, tol=tol), len(P) - K * K
    out = []
    for s, (v, a, c) in B.items():
        if s[0] == s[1]:
            out.append((v, s[0], (s, a, c), None))
        for s2, (v2, a2, c2) in B.items():
            if s[0] + s2[0] == s[1] + s2[1] and s[0] != s[1] and s[0] + s2[0] != 0:
                out.append((v + v2, s[0] + s2[0], (s, a, c), (s2, a2, c2)))
    out.sort(key=lambda z: -z[0])
    done, seeds = {}, []
    for v, m, e1, e2 in out:
        if not k_min <= K + m <= k_max or done.get(m, 0) >= top:
            continue
        done[m] = done.get(m, 0) + 1
        # do the far cut first, so that the near one is where it was found
        if e2 is not None and e1[2] / (math.cos(e1[1]) + math.sin(e1[1])) < e2[2] / (math.cos(e2[1]) + math.sin(e2[1])):
            e1, e2 = e2, e1
        X, W, H = P, K, K
        for e in (e1, e2):
            if e is not None:
                s, a, c = e
                X, _, over = cut(X, W, H, f, a, c, s, tol)
                W, H = W + s[0], H + s[1]
        X[:, 2] = normalize_angles(X[:, 2])
        seeds.append((len(X), K + m + f, X, dict(m=m, value=round(v, 3), D0=D0, D=len(X) - W * H, cuts=(e1, e2))))
    return seeds


def splice(P, others, rng, tries=150, tol=.02, k_min=8, k_max=31, top=12):
    """Crossover: the lower-left part of P joined to the upper-right part of another
    packing with nearly the same f, moved by (m, m). others: iterable of
    (name, packing). Same output as ``stretch``; info also names the partner."""
    P, K, f = frame(P)
    if f < 1e-6:
        return []
    al, D0, out = angles(P), len(P) - K * K, []
    u45 = (P[:, 0] + P[:, 1])[np.abs(P[:, 2]) > .1]
    if len(u45) == 0:
        return []
    band = P[np.abs(P[:, 2]) > .1]
    for name, Q in others:
        Q, KQ, fq = frame(Q)
        f2 = max(f, fq)
        for flip in (False, True):
            if flip:
                Q = np.column_stack([Q[:, 1], Q[:, 0], -Q[:, 2]])
            tb = Q[np.abs(Q[:, 2]) > .1]
            if len(tb) == 0:
                break
            best = None
            for _ in range(tries):
                # aim the shift so that some band square of Q lands on one of P
                a, b = band[rng.integers(len(band))], tb[rng.integers(len(tb))]
                if abs(normalize_angles(a[2] - b[2])) > .12:
                    continue
                d = a[:2] - b[:2]
                m = int(round(d.mean()))
                if abs(d[0] - d[1]) > 2 or not k_min <= KQ + m <= k_max:
                    continue
                al1 = al[rng.integers(len(al))]
                c = a[0] * math.cos(al1) + a[1] * math.sin(al1) + rng.uniform(-.6, .6)
                u = P[:, 0] * math.cos(al1) + P[:, 1] * math.sin(al1)
                R = Q + [m, m, 0]
                lo, hi = P[u < c], R[R[:, 0] * math.cos(al1) + R[:, 1] * math.sin(al1) >= c]
                part = np.r_[np.zeros(len(lo), np.int64), np.ones(len(hi), np.int64)]
                # joins at the very ends of a band would only copy a parent
                if min((np.abs(lo[:, 2]) > .1).sum(), (np.abs(hi[:, 2]) > .1).sum()) < .15 * (len(band) + len(tb)) / 2:
                    continue
                W = KQ + m
                X, n, over = _assemble(np.vstack([lo, hi]), part, W, W, f2, tol)
                v = n - W * W - 4 * over
                if best is None or v > best[0]:
                    best = (v, m, W, X, n, over, al1, c)
            if best is not None:
                v, m, W, X, n, over, al1, c = best
                X[:, 2] = normalize_angles(X[:, 2])
                out.append((n, W + f2, X, dict(m=W - K, value=round(v, 3), D0=D0, D=n - W * W, partner=name,
                                               cuts=(((m, m), al1, c), None))))
    return out
