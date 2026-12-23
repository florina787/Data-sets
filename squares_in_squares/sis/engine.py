"""Numba kernels: penalty energy, neighbour lists, L-BFGS quench, annealing.

Energy at fixed container side L (box [0, L]^2):
    E = sum over pairs max(0, -gap)^2 + sum over walls max(0, wall overlap)^2
E = 0 iff the packing is feasible in the box.
"""
import math

import numpy as np
from numba import njit

R2 = 2.0  # squared centre distance beyond which unit squares cannot overlap


@njit(cache=True, fastmath=False)
def pair_gap(dx, dy, ci, si, cj, sj):
    """Return (gap, axis) where axis 0,1 are normals of i and 2,3 of j."""
    cp = ci * cj + si * sj
    sp = ci * sj - si * cj
    h = 0.5 * (abs(cp) + abs(sp)) + 0.5
    a0 = abs(dx * ci + dy * si)
    a1 = abs(-dx * si + dy * ci)
    a2 = abs(dx * cj + dy * sj)
    a3 = abs(-dx * sj + dy * cj)
    m, k = a0, 0
    if a1 > m:
        m, k = a1, 1
    if a2 > m:
        m, k = a2, 2
    if a3 > m:
        m, k = a3, 3
    return m - h, k


@njit(cache=True)
def build_pairs(X, n, reach2):
    cnt = 0
    for i in range(n):
        for j in range(i + 1, n):
            dx = X[3 * j] - X[3 * i]
            dy = X[3 * j + 1] - X[3 * i + 1]
            if dx * dx + dy * dy < reach2:
                cnt += 1
    I = np.empty(cnt, np.int32)
    J = np.empty(cnt, np.int32)
    k = 0
    for i in range(n):
        for j in range(i + 1, n):
            dx = X[3 * j] - X[3 * i]
            dy = X[3 * j + 1] - X[3 * i + 1]
            if dx * dx + dy * dy < reach2:
                I[k] = i
                J[k] = j
                k += 1
    return I, J


@njit(cache=True)
def energy_grad(X, n, L, I, J, G, C, S):
    for i in range(3 * n):
        G[i] = 0.0
    E = 0.0
    for i in range(n):
        t = X[3 * i + 2]
        c, s = math.cos(t), math.sin(t)
        C[i], S[i] = c, s
        h = 0.5 * (abs(c) + abs(s))
        dh = 0.5 * ((-s if c > 0 else s) + (c if s > 0 else -c))
        for k in range(2):
            x = X[3 * i + k]
            v = h - x
            if v > 0:
                E += v * v
                G[3 * i + k] -= 2 * v
                G[3 * i + 2] += 2 * v * dh
            v = x + h - L
            if v > 0:
                E += v * v
                G[3 * i + k] += 2 * v
                G[3 * i + 2] += 2 * v * dh
    for p in range(len(I)):
        i, j = I[p], J[p]
        dx = X[3 * j] - X[3 * i]
        dy = X[3 * j + 1] - X[3 * i + 1]
        if dx * dx + dy * dy >= R2:
            continue
        g, k = pair_gap(dx, dy, C[i], S[i], C[j], S[j])
        if g >= 0:
            continue
        E += g * g
        w = k // 2
        c, s = (C[i], S[i]) if w == 0 else (C[j], S[j])
        if k % 2 == 0:
            ux, uy, vx, vy = c, s, -s, c
        else:
            ux, uy, vx, vy = -s, c, -c, -s
        q = dx * ux + dy * uy
        sg = 1.0 if q >= 0 else -1.0
        dq = sg * (dx * vx + dy * vy)  # derivative w.r.t. the axis owner's angle
        cp = C[i] * C[j] + S[i] * S[j]
        sp = C[i] * S[j] - S[i] * C[j]
        dh = 0.5 * ((-sp if cp > 0 else sp) + (cp if sp > 0 else -cp))
        f = 2 * g  # dE/dg
        G[3 * j] += f * sg * ux
        G[3 * j + 1] += f * sg * uy
        G[3 * i] -= f * sg * ux
        G[3 * i + 1] -= f * sg * uy
        G[3 * j + 2] -= f * dh
        G[3 * i + 2] += f * dh
        if w == 0:
            G[3 * i + 2] += f * dq
        else:
            G[3 * j + 2] += f * dq
    return E


@njit(cache=True)
def quench(X, n, L, max_iter, tol):
    """L-BFGS minimisation of E in place. Returns (E, iterations)."""
    N, M = 3 * n, 8
    skin = 0.35
    reach2 = (math.sqrt(R2) + skin) ** 2
    G, G2 = np.empty(N), np.empty(N)
    C, S = np.empty(n), np.empty(n)
    I, J = build_pairs(X, n, reach2)
    ref = X.copy()
    E = energy_grad(X, n, L, I, J, G, C, S)
    s_h, y_h, rho = np.zeros((M, N)), np.zeros((M, N)), np.zeros(M)
    al = np.zeros(M)
    m = 0
    head = 0
    X2 = np.empty(N)
    Eold = E
    it = 0
    while it < max_iter and E > tol:
        it += 1
        d = -G
        for q in range(m):
            k = (head - 1 - q) % M
            al[k] = rho[k] * np.dot(s_h[k], d)
            d -= al[k] * y_h[k]
        if m > 0:
            k = (head - 1) % M
            d *= 1.0 / (rho[k] * np.dot(y_h[k], y_h[k]))
        else:
            d *= 0.25
        for q in range(m - 1, -1, -1):
            k = (head - 1 - q) % M
            d += (al[k] - rho[k] * np.dot(y_h[k], d)) * s_h[k]
        gd = np.dot(G, d)
        if gd >= 0:
            m = 0
            d = -0.25 * G
            gd = np.dot(G, d)
            if gd > -1e-32:
                break
        mx = np.max(np.abs(d))
        t = 1.0 if mx < 0.2 else 0.2 / mx
        ok = False
        for _ in range(25):
            for a in range(N):
                X2[a] = X[a] + t * d[a]
            disp = 0.0
            for a in range(n):
                u = (X2[3 * a] - ref[3 * a]) ** 2 + (X2[3 * a + 1] - ref[3 * a + 1]) ** 2
                if u > disp:
                    disp = u
            if disp > (0.5 * skin) ** 2:
                I, J = build_pairs(X2, n, reach2)
                ref[:] = X2
            E2 = energy_grad(X2, n, L, I, J, G2, C, S)
            if E2 <= E + 1e-4 * t * gd:
                ok = True
                break
            t *= 0.4
        if not ok:
            if m == 0:
                break
            m = 0
            continue
        sy = 0.0
        for a in range(N):
            s_h[head, a] = X2[a] - X[a]
            y_h[head, a] = G2[a] - G[a]
            sy += s_h[head, a] * y_h[head, a]
        if sy > 1e-300:
            rho[head] = 1.0 / sy
            head = (head + 1) % M
            m = min(m + 1, M)
        X[:] = X2
        G[:] = G2
        E = E2
        if it % 40 == 0:
            if Eold - E < 1e-3 * E:
                break
            Eold = E
    return E, it


@njit(cache=True)
def local_energy(X, n, L, i, x, y, t):
    """Energy terms involving square i if it were placed at (x, y, t)."""
    c, s = math.cos(t), math.sin(t)
    h = 0.5 * (abs(c) + abs(s))
    E = 0.0
    for v in (h - x, x + h - L, h - y, y + h - L):
        if v > 0:
            E += v * v
    for j in range(n):
        if j == i:
            continue
        dx, dy = X[3 * j] - x, X[3 * j + 1] - y
        if dx * dx + dy * dy < R2:
            g, _ = pair_gap(dx, dy, c, s, math.cos(X[3 * j + 2]), math.sin(X[3 * j + 2]))
            if g < 0:
                E += g * g
    return E


@njit(cache=True)
def anneal(X, n, L, T0, T1, sweeps, adaptive, seed):
    """Metropolis single-square annealing in place. Returns moves accepted.

    adaptive=False: geometric cooling from T0 to T1.
    adaptive=True: cooling is slowed while the acceptance rate is between 15%
    and 45% (the freezing region) and sped up outside it.
    """
    np.random.seed(seed)
    T, step = T0, 0.3
    acc_tot = 0
    rate = (T1 / T0) ** (1.0 / max(1, sweeps))
    for sw in range(sweeps):
        acc = 0
        for _ in range(n):
            i = np.random.randint(n)
            x0, y0, t0 = X[3 * i], X[3 * i + 1], X[3 * i + 2]
            r = np.random.random()
            if r < 0.02:
                x, y, t = np.random.random() * L, np.random.random() * L, np.random.random() * math.pi / 2
            else:
                x = x0 + step * (2 * np.random.random() - 1)
                y = y0 + step * (2 * np.random.random() - 1)
                t = t0 + step * (2 * np.random.random() - 1)
            dE = local_energy(X, n, L, i, x, y, t) - local_energy(X, n, L, i, x0, y0, t0)
            if dE <= 0 or np.random.random() < math.exp(-dE / T):
                X[3 * i], X[3 * i + 1], X[3 * i + 2] = x, y, t
                acc += 1
        a = acc / n
        acc_tot += acc
        step = min(0.6, step * 1.05) if a > 0.35 else max(1e-3, step * 0.95)
        if adaptive:
            T *= rate ** 0.6 if 0.15 <= a <= 0.45 else rate ** 1.6
            if T < T1:
                break
        else:
            T *= rate
    return acc_tot


@njit(cache=True)
def square_stress(X, n, L):
    """Energy attributed to each square."""
    e = np.empty(n)
    for i in range(n):
        e[i] = local_energy(X, n, L, i, X[3 * i], X[3 * i + 1], X[3 * i + 2])
    return e
