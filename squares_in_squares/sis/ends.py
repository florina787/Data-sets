"""Best fillings of a band end: m unit squares in a trapezoid.

The slot is 0 <= x <= W with floor y = 0; the lower edge of the first full bar
(tilt th, lowest vertex at height Y) is the slanted lid. Y*(m) is the lowest lid
that leaves room for m squares. Every L-frame has four such ends, so one good
filling improves a whole range of n.
"""
import math

import numpy as np
from numba import njit

from .engine import pair_gap


@njit(cache=True)
def _energy(X, m, W, Y, th, G):
    G[:] = 0.0
    E = 0.0
    lc, ls = math.cos(th), math.sin(th)
    lid = lc * Y - ls * ls
    C, S = np.cos(X[2::3]), np.sin(X[2::3])
    for i in range(m):
        x, y, c, s = X[3 * i], X[3 * i + 1], C[i], S[i]
        h = .5 * (abs(c) + abs(s))
        dh = .5 * ((-s if c > 0 else s) + (c if s > 0 else -c))
        v = h - x
        if v > 0:
            E += v * v; G[3 * i] -= 2 * v; G[3 * i + 2] += 2 * v * dh
        v = x + h - W
        if v > 0:
            E += v * v; G[3 * i] += 2 * v; G[3 * i + 2] += 2 * v * dh
        v = h - y
        if v > 0:
            E += v * v; G[3 * i + 1] -= 2 * v; G[3 * i + 2] += 2 * v * dh
        c, s = c * lc + s * ls, s * lc - c * ls
        v = -ls * x + lc * y + .5 * (abs(c) + abs(s)) - lid
        if v > 0:
            dh = .5 * ((-s if c > 0 else s) + (c if s > 0 else -c))
            E += v * v; G[3 * i] -= 2 * v * ls; G[3 * i + 1] += 2 * v * lc; G[3 * i + 2] += 2 * v * dh
    for i in range(m):
        for j in range(i + 1, m):
            dx, dy = X[3 * j] - X[3 * i], X[3 * j + 1] - X[3 * i + 1]
            if dx * dx + dy * dy >= 2.0:
                continue
            g, k = pair_gap(dx, dy, C[i], S[i], C[j], S[j])
            if g >= 0:
                continue
            E += g * g
            o = i if k < 2 else j
            c, s = C[o], S[o]
            if k % 2:
                ux, uy, vx, vy = -s, c, -c, -s
            else:
                ux, uy, vx, vy = c, s, -s, c
            sg = 1.0 if dx * ux + dy * uy >= 0 else -1.0
            cp, sp = C[i] * C[j] + S[i] * S[j], C[i] * S[j] - S[i] * C[j]
            dh = .5 * ((-sp if cp > 0 else sp) + (cp if sp > 0 else -cp))
            f = 2 * g
            G[3 * j] += f * sg * ux; G[3 * j + 1] += f * sg * uy
            G[3 * i] -= f * sg * ux; G[3 * i + 1] -= f * sg * uy
            G[3 * j + 2] -= f * dh; G[3 * i + 2] += f * dh
            G[3 * o + 2] += f * sg * (dx * vx + dy * vy)
    return E


@njit(cache=True)
def _relax(X, m, W, Y, th, iters, tol, hopeless):
    """L-BFGS in place; gives up when the energy stalls above ``hopeless``."""
    N, M = 3 * m, 6
    G, G2 = np.empty(N), np.empty(N)
    s_h, y_h, rho, al = np.zeros((M, N)), np.zeros((M, N)), np.zeros(M), np.zeros(M)
    E = old = _energy(X, m, W, Y, th, G)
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
            E2 = _energy(X2, m, W, Y, th, G2)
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
def _squeeze(X, m, W, Y, th):
    """Lower the lid while the filling can follow. Returns the new lid height."""
    step = .02
    while step > 2e-7 and Y > 0:
        Z = X.copy()
        y = max(0.0, Y - step)
        if _relax(Z, m, W, y, th, 600, 1e-20, 1e-7) <= 1e-19:
            X[:], Y = Z, y
        else:
            step *= .3
    return Y


@njit(cache=True)
def search(X, m, W, Y, th, hops, seed, feasible):
    """Basin hopping below the incumbent lid Y. Returns (best X, best Y)."""
    np.random.seed(seed)
    best, Yb = X.copy(), Y
    if feasible:
        Yb = _squeeze(best, m, W, Y, th)
    cur, Ecur, Yt, idle = best.copy(), 1e9, Yb - .02, 0
    tan = math.tan(th)
    for _ in range(hops):
        if Yb <= 0:
            break
        if idle > 60:   # new target, back to the incumbent
            Yt = max(0.0, Yb - math.exp(np.random.uniform(math.log(.002), math.log(.25))))
            cur[:] = best
            Ecur, idle = 1e9, 0
        Z = cur.copy()
        r = np.random.random()
        if r < .55:     # move one or two squares elsewhere
            for _ in range(1 + np.random.randint(2)):
                i = np.random.randint(m)
                x = np.random.uniform(.5, W - .5)
                Z[3 * i] = x
                Z[3 * i + 1] = np.random.uniform(.4, max(.6, Yt + x * tan))
                q = np.random.randint(4)
                Z[3 * i + 2] = 0.0 if q == 0 else th if q == 1 else np.random.uniform(0, math.pi / 2)
        elif r < .9:    # shake a neighbourhood
            i = np.random.randint(m)
            rad, a = np.random.uniform(1, 3), np.random.uniform(.05, .6)
            x, y = cur[3 * i], cur[3 * i + 1]
            for j in range(m):
                if (cur[3 * j] - x) ** 2 + (cur[3 * j + 1] - y) ** 2 < rad * rad:
                    for k in range(3):
                        Z[3 * j + k] += a * np.random.normal()
        else:           # turn a neighbourhood to one common angle
            i = np.random.randint(m)
            rad = np.random.uniform(1, 3)
            t = 0.0 if np.random.random() < .4 else th if np.random.random() < .6 else np.random.uniform(0, math.pi / 2)
            x, y = cur[3 * i], cur[3 * i + 1]
            for j in range(m):
                if (cur[3 * j] - x) ** 2 + (cur[3 * j + 1] - y) ** 2 < rad * rad:
                    Z[3 * j + 2] = t
        E = _relax(Z, m, W, Yt, th, 500, 1e-20, 1e-4)
        idle += 1
        if E <= 1e-19:
            best[:] = Z
            Yb = _squeeze(best, m, W, Yt, th)
            idle = 1000
        elif E < Ecur * (1 + .15 * np.random.random()):
            if E < .99 * Ecur:
                idle = 0
            cur[:], Ecur = Z, E
    return best, Yb


@njit(cache=True)
def settle(X, m, W, Y, th, cap):
    """Make a filling carried over from another shape feasible, then squeeze it.
    Returns the lid height, or a huge value if none below ``cap`` works."""
    y = Y
    for step in (0.0, .003, .01, .03, .08, .2):
        y = Y + step
        if y > cap:
            return 1e9
        Z = X.copy()
        if _relax(Z, m, W, y, th, 600, 1e-20, 1e-6) <= 1e-19:
            X[:] = Z
            return _squeeze(X, m, W, y, th)
    return 1e9


class EndLibrary:
    """Lids Y*(m) for band width b at sampled eps, stored one file per (b, eps)."""

    def __init__(self, root):
        from pathlib import Path
        self.root = Path(root)
        self.root.mkdir(parents=True, exist_ok=True)
        self.data = {}
        for p in self.root.glob("*.npz"):
            self._load(p)

    def path(self, b, eps):
        return self.root / f"b{b:02d}_e{round(eps * 1000):03d}.npz"

    def _load(self, p):
        z = np.load(p)
        b, e = int(p.stem[1:3]), int(p.stem[5:]) / 1000
        self.data[b, e] = {int(m): (float(y), z[f"x{m}"]) for m, y in zip(z["m"], z["y"])}

    def save(self, b, eps, sol):
        import os
        p = self.path(b, eps)
        tmp = p.with_name(f".{p.stem}.{os.getpid()}.npz")
        np.savez_compressed(tmp, m=list(sol), y=[sol[m][0] for m in sol], **{f"x{m}": sol[m][1] for m in sol})
        os.replace(tmp, p)
        self.data[b, eps] = sol

    def compute(self, b, eps, hops=1200, restarts=2, spans=2.0, seed=0):
        """Improve (or create) the entry for one band shape."""
        from .frames import QY, bar_squares, end_fill, tilt
        th = tilt(b, eps)
        W, p = b - eps, 1 / math.cos(th)
        rng = np.random.default_rng([seed, b, round(eps * 1000)])
        sol = dict(self.data.get((b, eps), {}))

        def offer(m, y, X):
            while m > 0 and (m not in sol or y < sol[m][0] - 1e-9):
                sol[m] = (y, X[:m].copy())
                m -= 1

        for r in range(math.ceil(spans)):
            for q in range(QY):
                y = q / QY * p
                A = end_fill(b, eps, q)
                offer(len(A) + r * b, y + r * p, np.vstack([A, bar_squares(b, th, y, range(r))]))
        top = max(m for m in sol if sol[m][0] <= spans * p)
        low = min(m for m in sol if sol[m][0] > 0) if any(v[0] > 0 for v in sol.values()) else 1
        for m in range(low, top + 1):
            for _ in range(restarts):
                y, X = sol[m]
                X1, y1 = search(X.ravel().copy(), m, W, y, th, hops, int(rng.integers(2**31)), True)
                offer(m, y1, X1.reshape(m, 3))
                # also from the next smaller filling plus one square
                if m - 1 in sol and m > 1:
                    Z = np.vstack([sol[m - 1][1], [[rng.uniform(.5, W - .5), rng.uniform(.5, 2), 0]]])
                    X1, y1 = search(Z.ravel().copy(), m, W, sol[m][0], th, hops, int(rng.integers(2**31)), False)
                    if y1 < sol[m][0]:
                        offer(m, y1, X1.reshape(m, 3))
            y, X = sol[m]
            offer(m + b, y + p, np.vstack([X, bar_squares(b, th, y, [0])]))
        self.save(b, eps, sol)
        return sol

    def between(self, b, eps, reach=0.0401):
        """Solution set at any eps, carried over from the nearest samples."""
        from .frames import bar_squares, tilt
        near = [e for c, e in self.data if c == b and abs(e - eps) <= reach]
        lo, hi = [e for e in near if e <= eps], [e for e in near if e >= eps]
        if not lo or not hi:
            return None
        th = tilt(b, eps)
        W, p = b - eps, 1 / math.cos(th)
        e0, e1 = max(lo), min(hi)
        A, B = self.data[b, e0], self.data[b, e1]
        t = 0.0 if e1 == e0 else (eps - e0) / (e1 - e0)
        sol = {}
        for m in sorted(set(A) & set(B)):
            guess = (1 - t) * A[m][0] + t * B[m][0]
            best = (1e9, None)
            if m - b in sol:
                y, X = sol[m - b]
                best = (y + p, np.vstack([X, bar_squares(b, th, y, [0])]))
            for e, (y, X) in ((e0, A[m]), (e1, B[m])):
                Z = X * [W / (b - e), guess / y if y > 1e-6 else 1.0, 1.0]
                z = Z.ravel().copy()
                y1 = settle(z, m, W, guess, th, best[0])
                if y1 < best[0]:
                    best = (y1, z.reshape(m, 3))
                if e0 == e1:
                    break
            if best[1] is not None:
                sol[m] = best
        for m in sorted(sol, reverse=True)[1:]:
            if m + 1 in sol and sol[m + 1][0] < sol[m][0]:
                sol[m] = (sol[m + 1][0], sol[m + 1][1][:m])
        return sol
