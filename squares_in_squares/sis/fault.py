"""Fault-line packings: two upright regions separated by two tilted bands.

The box [0, S]^2 with S = K - eps is cut by a bent fault line
(xt, S) - (cx, cy) - (S, yr). Below it upright cells are anchored to the left
and bottom walls, above it to the right and top walls; beyond ``cut1`` /
``cut2`` the lower cells are anchored to the top / right wall instead. A
pattern of tilted bars lies along each arm: consecutive bars slide by tan(th), so
that they stay wedged between straight walls, and by a further sec(th) wherever
the fault line crosses a grid line (at 45 degrees this is just a lattice). For given parameters the
largest valid selection of upright and tilted squares is a maximum independent
set in a bipartite graph, found exactly by matching (König). Annealing over the
16 parameters does the rest.

The overall shape (oblique bands with stepped edges meeting at a corner) was
read off published record packings; the construction, the parametrisation and
all coordinates are ours.

tol > 0 ignores overlaps up to tol; such seeds are repaired by the LP polish.
"""
import math

import numpy as np
from numba import njit

from .engine import pair_gap
from .geometry import normalize_angles

NP = 16  # th1 u1 v1 xt cut1 | th2 u2 v2 yr cut2 | cx cy phi | half width | step phases


@njit(cache=True)
def _cells(K, S, p, U):
    """Upright cells wholly on their side of the fault line. Returns the count."""
    xt, cut1, yr, cut2, cx, cy = p[3], p[4], p[8], p[9], p[10], p[11]
    n = 0
    for up in range(2):
        for i in range(K):
            for j in range(K):
                if up:
                    x0, y0 = S - i - 1, S - j - 1
                    if x0 < -1e-12 or y0 < -1e-12:
                        continue
                    a, b = x0, y0            # corner nearest the fault line
                    # above: right of arm 1 where y >= cy, above arm 2 where x >= cx
                    ok = True
                    if b + 1 > cy:           # check arm 1 at both ends of the edge
                        for y in (max(b, cy), b + 1):
                            if a < cx + (xt - cx) * (y - cy) / (S - cy) - 1e-12:
                                ok = False
                    if ok and a + 1 > cx:
                        for x in (max(a, cx), a + 1):
                            if b < cy + (yr - cy) * (x - cx) / (S - cx) - 1e-12:
                                ok = False
                    if not ok or (b < cy and a < cx):
                        continue
                    U[n, 0], U[n, 1] = a + .5, b + .5
                    n += 1
                else:
                    for v in range(3):       # 0: left/bottom, 1: left/top, 2: right/bottom
                        x0 = S - i - 1 if v == 2 else float(i)
                        y0 = S - j - 1 if v == 1 else float(j)
                        if x0 < -1e-12 or y0 < -1e-12 or x0 + 1 > S + 1e-12 or y0 + 1 > S + 1e-12:
                            continue
                        if v == 0 and (y0 + 1 > cut1 or x0 + 1 > cut2):
                            continue
                        if v == 1 and (y0 < cut1 or x0 + 1 > cut2):
                            continue
                        if v == 2 and (x0 < cut2 or y0 + 1 > cut1):
                            continue
                        a, b = x0 + 1, y0 + 1
                        in1 = in2 = True     # left of arm 1 / below arm 2
                        if b <= cy:
                            in1 = a <= cx
                        else:
                            for y in (max(y0, cy), b):
                                if a > cx + (xt - cx) * (y - cy) / (S - cy) + 1e-12:
                                    in1 = False
                        if a <= cx:
                            in2 = b <= cy
                        else:
                            for x in (max(x0, cx), a):
                                if b > cy + (yr - cy) * (x - cx) / (S - cx) + 1e-12:
                                    in2 = False
                        if not (in1 or in2):
                            continue
                        U[n, 0], U[n, 1] = x0 + .5, y0 + .5
                        n += 1
    return n


@njit(cache=True)
def _tilted(S, p, T):
    """Lattice squares of both arms inside the box and near their arm."""
    n = 0
    cx, cy, sp, cp = p[10], p[11], math.sin(p[12]), math.cos(p[12])
    for arm in range(2):
        th, u, v = p[5 * arm], p[5 * arm + 1], p[5 * arm + 2]
        c, s = math.cos(th), math.sin(th)
        h = .5 * (abs(c) + abs(s))
        ex, ey = (p[3] - cx, S - cy) if arm == 0 else (S - cx, p[8] - cy)
        le = math.hypot(ex, ey)
        ex, ey = ex / le, ey / le
        R = int(le + p[13]) + 3
        tan, sec = math.tan(th), 1 / c
        sig = ex / ey * sec if arm == 0 else ey / ex * sec   # steps per bar
        for r in range(-R, R + 1):          # bars
            sh = sec * math.floor(sig * r + p[14 + arm])
            sh += v + r * tan if arm == 0 else u - r * tan
            sh -= math.floor(sh)
            for k in range(-R, R + 1):      # squares in a bar
                if arm == 0:
                    a, b = k + sh, r + u
                else:
                    a, b = r + v, k + sh
                x = cx + a * c - b * s
                y = cy + a * s + b * c
                if x < h - 1e-11 or y < h - 1e-11 or x > S - h + 1e-11 or y > S - h + 1e-11:
                    continue
                if abs((x - cx) * ey - (y - cy) * ex) > p[13]:
                    continue
                d = -(x - cx) * sp + (y - cy) * cp   # side of the split line
                hd = .5 * (abs(math.cos(p[12] - th)) + abs(math.sin(p[12] - th)))
                if (d < hd) if arm == 0 else (d > -hd):
                    continue
                if n < len(T):
                    T[n, 0], T[n, 1], T[n, 2] = x, y, th
                    n += 1
    return n


@njit(cache=True)
def _edges(U, nu, T, nt, K, tol, deg, adj):
    B = np.full((K + 6, K + 6, 4), -1, np.int32)
    for i in range(nu):
        a, b = int(U[i, 0]) + 3, int(U[i, 1]) + 3
        for q in range(4):
            if B[a, b, q] < 0:
                B[a, b, q] = i
                break
    for t in range(nt):
        deg[t] = 0
        a, b = int(T[t, 0]) + 3, int(T[t, 1]) + 3
        c, s = math.cos(T[t, 2]), math.sin(T[t, 2])
        for x in range(a - 2, a + 3):
            for y in range(b - 2, b + 3):
                for q in range(4):
                    i = B[x, y, q]
                    if i < 0:
                        break
                    dx, dy = U[i, 0] - T[t, 0], U[i, 1] - T[t, 1]
                    if dx * dx + dy * dy < 2 and pair_gap(dx, dy, c, s, 1.0, 0.0)[0] < -tol:
                        adj[t, deg[t]] = i
                        deg[t] += 1


@njit(cache=True)
def _match(nu, nt, deg, adj, mu, mt):
    """Maximum matching (greedy start, then augmenting paths)."""
    mu[:nu] = -1
    mt[:nt] = -1
    size = 0
    for t in range(nt):
        for q in range(deg[t]):
            i = adj[t, q]
            if mu[i] < 0:
                mu[i], mt[t] = t, i
                size += 1
                break
    seen = np.full(nu, -1, np.int32)
    prev = np.empty(nu, np.int32)
    queue = np.empty(nt, np.int32)
    for r in range(nt):
        if mt[r] >= 0 or deg[r] == 0:
            continue
        head, tail, end = 0, 1, -1
        queue[0] = r
        while head < tail and end < 0:
            t = queue[head]
            head += 1
            for q in range(deg[t]):
                i = adj[t, q]
                if seen[i] == r:
                    continue
                seen[i], prev[i] = r, t
                if mu[i] < 0:
                    end = i
                    break
                queue[tail] = mu[i]
                tail += 1
        if end >= 0:
            size += 1
            i = end
            while i >= 0:
                t = prev[i]
                nxt = mt[t]
                mt[t], mu[i] = i, t
                i = nxt if t != r else -1
    return size


@njit(cache=True)
def _count(K, S, p, tol, U, T, deg, adj, mu, mt):
    nu, nt = _cells(K, S, p, U), _tilted(S, p, T)
    _edges(U, nu, T, nt, K, tol, deg, adj)
    return nu + nt - _match(nu, nt, deg, adj, mu, mt)


@njit(cache=True)
def _init(K, S, p, lo, hi):
    """Random plausible fault line."""
    a = np.random.uniform(2, min(12.0, .45 * K))
    b = a if np.random.random() < .5 else np.random.uniform(2, min(12.0, .45 * K))
    p[10], p[11] = a, b
    p[3] = np.random.uniform(0, a + 1) if np.random.random() < .7 else a
    p[8] = np.random.uniform(0, b + 1) if np.random.random() < .7 else b
    th = np.random.uniform(lo, hi)
    p[0] = th if np.random.random() < .5 else -th
    p[5] = -p[0] if np.random.random() < .7 else -math.copysign(np.random.uniform(lo, hi), p[0])
    for k in (1, 2, 6, 7, 14, 15):
        p[k] = np.random.random()
    p[4], p[9] = np.random.uniform(.5, 1) * S, np.random.uniform(.5, 1) * S
    p[12] = math.pi / 4 + np.random.uniform(-.4, .4)
    p[13] = np.random.uniform(3, 7)


@njit(cache=True)
def anneal(K, S, tol, tol0, iters, T0, T1, seed, start, warm, lo=.1, hi=.8):
    """The tolerance falls from tol0 to tol over the first 80% of the run, which
    smooths the otherwise needle-like landscape. Returns (best count, best parameters)."""
    np.random.seed(seed)
    # arm tilts are kept within [lo, hi] radians
    M = 2 * K * K
    U, T = np.empty((M, 2)), np.empty((M, 3))
    deg, adj = np.empty(M, np.int32), np.empty((M, 40), np.int32)
    mu, mt = np.empty(M, np.int32), np.empty(M, np.int32)
    target, tol = tol, tol0
    p = start.copy()
    c = _count(K, S, p, tol, U, T, deg, adj, mu, mt) if warm else -1
    if not warm:
        q = p.copy()
        for _ in range(iters // 10):
            _init(K, S, q, lo, hi)
            v = _count(K, S, q, tol, U, T, deg, adj, mu, mt)
            if v > c:
                p[:], c = q, v
    best, cb = p.copy(), c
    scale = np.array([.03, .15, .15, .6, 1.5, .03, .15, .15, .6, 1.5, .5, .5, .2, .7, .2, .2])
    for it in range(iters):
        t = T0 * (T1 / T0) ** (it / iters)
        if it % 50 == 0 and tol > target:
            tol = max(target, target + (tol0 - target) * (1 - it / (.8 * iters)))
            c = _count(K, S, p, tol, U, T, deg, adj, mu, mt)
            best[:], cb = p, c
        q = p.copy()
        g = 10 ** np.random.uniform(-2, .5)
        r = np.random.random()
        if r < .45:
            k = np.random.randint(NP)
            q[k] += scale[k] * g * np.random.normal()
        elif r < .65:      # the whole lattice of one arm
            for k in range(3):
                q[5 * np.random.randint(2) + k] += scale[k] * g * np.random.normal()
        elif r < .75:      # rotate an arm's lattice about a point of the arm
            a = np.random.randint(2)
            w = np.random.random()
            ex, ey = (q[3] - q[10], S - q[11]) if a == 0 else (S - q[10], q[8] - q[11])
            th = q[5 * a]
            z = th + .02 * g * np.random.normal()
            d = w * (ey if a == 0 else ex)
            q[5 * a + 1 + a] += d * (math.cos(z) - math.cos(th))
            q[5 * a] = z
        elif r < .8:
            for k in range(10, 16):
                q[k] += scale[k] * g * np.random.normal()
        elif r < .97:
            for k in range(NP):
                if np.random.random() < .3:
                    q[k] += .5 * scale[k] * g * np.random.normal()
        else:              # mirror one arm onto the other
            a = np.random.randint(2)
            q[5 * a], q[5 * a + 1], q[5 * a + 2] = -q[5 - 5 * a], q[7 - 5 * a], q[6 - 5 * a]
            q[14 + a] = q[15 - a]
            q[5 * a + 3], q[5 * a + 4] = q[8 - 5 * a], q[9 - 5 * a]
        if not (1 < q[10] < S - 2 and 1 < q[11] < S - 2 and -3 < q[3] < S and -3 < q[8] < S and 1.5 < q[13] < 9
                and lo <= abs(q[0]) <= hi and lo <= abs(q[5]) <= hi):
            continue
        for k in (1, 2, 6, 7, 14, 15):
            q[k] -= math.floor(q[k])
        v = _count(K, S, q, tol, U, T, deg, adj, mu, mt)
        if v >= c or np.random.random() < math.exp((v - c) / t):
            p[:], c = q, v
            if c > cb:
                best[:], cb = p, c
    return cb, best


def realise(K, S, p, tol=1e-10):
    """Coordinates of a maximum selection."""
    M = 2 * K * K
    U, T = np.empty((M, 2)), np.empty((M, 3))
    deg, adj = np.empty(M, np.int32), np.empty((M, 40), np.int32)
    mu, mt = np.empty(M, np.int32), np.empty(M, np.int32)
    nu, nt = _cells(K, S, p, U), _tilted(S, p, T)
    _edges(U, nu, T, nt, K, tol, deg, adj)
    _match(nu, nt, deg, adj, mu, mt)
    # König: alternate from unmatched tilted squares; keep visited T, unvisited U
    vt, vu = np.zeros(nt, bool), np.zeros(nu, bool)
    stack = [t for t in range(nt) if mt[t] < 0]
    vt[stack] = True
    while stack:
        t = stack.pop()
        for i in adj[t, :deg[t]]:
            if not vu[i]:
                vu[i] = True
                if mu[i] >= 0 and not vt[mu[i]]:
                    vt[mu[i]] = True
                    stack.append(mu[i])
    A = U[:nu][~vu]
    P = np.vstack([np.column_stack([A, np.zeros(len(A))]), T[:nt][vt]])
    P[:, 2] = normalize_angles(P[:, 2])
    return P


def mirror(p):
    """Parameters of the packing reflected in y = x."""
    q = np.array(p, float)
    q[0:5] = -p[5], p[7], p[6], p[8], p[9]
    q[5:10] = -p[0], p[2], p[1], p[3], p[4]
    q[10], q[11], q[12] = p[11], p[10], math.pi / 2 - p[12]
    q[14], q[15] = p[15], p[14]
    return q


def recentre(p, S, cx, cy):
    """Move the corner of the fault line without moving any tilted square
    (exactly so when the arms have no steps)."""
    q = np.array(p, float)
    dx, dy = p[10] - cx, p[11] - cy
    q[10], q[11] = cx, cy
    for a in range(2):
        th = p[5 * a]
        c, s = math.cos(th), math.sin(th)
        al, pe = dx * c + dy * s, -dx * s + dy * c
        if a == 0:
            m = math.floor(p[1] + pe)
            q[1] = p[1] + pe - m
            q[2] = p[2] + al - m * math.tan(th)
            sig = (p[3] - p[10]) / (S - p[11]) / c
        else:
            m = math.floor(p[7] + al)
            q[7] = p[7] + al - m
            q[6] = p[6] + pe + m * math.tan(th)
            sig = (p[8] - p[11]) / (S - p[10]) / c
        q[14 + a] = p[14 + a] - sig * m
    for k in (1, 2, 6, 7, 14, 15):
        q[k] -= math.floor(q[k])
    return q


def splice(p, q, S):
    """Arm 1 of p with arm 2 of q."""
    cx, cy = p[10], q[11]
    a, b = recentre(p, S, cx, cy), recentre(q, S, cx, cy)
    r = a.copy()
    r[5:10], r[15] = b[5:10], b[15]
    r[12], r[13] = .5 * (p[12] + q[12]), max(p[13], q[13])
    return r


@njit(cache=True)
def count_many(K, S, Q, tol):
    M = 2 * K * K
    U, T = np.empty((M, 2)), np.empty((M, 3))
    deg, adj = np.empty(M, np.int32), np.empty((M, 40), np.int32)
    mu, mt = np.empty(M, np.int32), np.empty(M, np.int32)
    return np.array([_count(K, S, p, tol, U, T, deg, adj, mu, mt) for p in Q])


def crossover(K, S, parents, tol):
    """Best splice of any two parents, mirrored or not."""
    parents = [np.asarray(p, float) for p in parents]
    both = parents + [mirror(p) for p in parents]
    Q = np.array(both + [splice(p, q, S) for p in both for q in both if p is not q])
    ok = (Q[:, 10] > 1) & (Q[:, 11] > 1) & (Q[:, 10] < S - 2) & (Q[:, 11] < S - 2)
    c = np.where(ok, count_many(K, S, Q, tol), -1)
    return Q[int(c.argmax())]


def evolve(K, S, tol, rng, pop=10, rounds=4, iters=12000, start=(), lo=.12, hi=.8):
    """Short anneals recombined arm by arm. Returns (count, parameters, history).

    Restarts differ far more than long and short anneals do, and the two arms
    barely interact, so splicing the best arms beats annealing for longer.
    """
    def ann(p, warm, n):
        a = rng.uniform(lo, .45) if not warm else lo
        b = min(hi, a + rng.uniform(.15, .4)) if not warm else hi
        return anneal(K, S, tol, max(tol, .03 if warm else .1), n, .4 if warm else .7, .1, int(rng.integers(2**31)),
                      np.zeros(NP) if p is None else p, warm, a, b)

    P = [ann(None, False, iters) for _ in range(pop)]
    P += [(int(count_many(K, S, np.array([p], float), tol)[0]), np.asarray(p, float)) for p in start]
    hist = [max(c for c, _ in P)]
    for _ in range(rounds):
        par = [p for _, p in P]
        both = par + [mirror(p) for p in par]
        Q = np.array([splice(p, q, S) for p in both for q in both if p is not q])
        ok = (Q[:, 10] > 1) & (Q[:, 11] > 1) & (Q[:, 10] < S - 2) & (Q[:, 11] < S - 2)
        soft = np.where(ok, count_many(K, S, Q, max(tol, .015)) + count_many(K, S, Q, tol), -1)
        kids = []
        for k in np.argsort(-soft, kind="stable"):
            if all(np.abs(Q[k] - Q[j]).max() > .02 for j in kids):
                kids.append(k)
            if len(kids) == pop // 2:
                break
        P += [ann(Q[k], True, iters) for k in kids]
        P.sort(key=lambda z: -z[0])
        P = P[:pop]
        hist.append(P[0][0])
    return P[0][0], P[0][1], hist
