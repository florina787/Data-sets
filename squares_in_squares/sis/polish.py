"""Sequential linear programming: minimise L exactly over positions and angles.

Each step linearises, for every close pair, the constraint "square q lies
beyond an edge of square p" for the currently best separating axis.  The
half-extent |cos|+|sin| is a max of smooth functions, so both branches are kept
as separate constraints near its kinks.  The LP is solved in units of the trust
radius r, which lets it converge to ~1e-15 although HiGHS works to 1e-10.
"""
import numpy as np
from scipy.optimize import linprog
from scipy.sparse import coo_matrix

from .geometry import SQRT2, close_pairs, container_side, normalize_angles, pair_gaps, to_origin




def _violation(Q, L, i, j):
    c, s = np.abs(np.cos(Q[:, 2])), np.abs(np.sin(Q[:, 2]))
    h = 0.5 * (c + s)
    w = max((h - Q[:, 0]).max(), (h - Q[:, 1]).max(), (Q[:, 0] + h - L).max(), (Q[:, 1] + h - L).max())
    return max(0.0, w, -pair_gaps(Q, i, j).min() if len(i) else 0.0)


def _branches(phi, r):
    """Pieces (value, derivative) of h(phi) that can be active within +-2r."""
    c, s = np.cos(phi), np.sin(phi)
    out = []
    for a in (1, -1):
        for b in (1, -1):
            val = 0.5 * (a * c + b * s)
            der = 0.5 * (-a * s + b * c)
            out.append((val, der, (a * c > -2 * r - 1e-9) & (b * s > -2 * r - 1e-9)))
    return out


def polish(P, max_iter=60, r0=0.05, freeze_angles=False, time_limit=None):
    """Return (packing, L, max violation) at a local minimum of L."""
    import time
    t_end = None if time_limit is None else time.time() + time_limit
    Q = np.array(P, dtype=float)
    Q[:, 2] = normalize_angles(Q[:, 2])
    Q = to_origin(Q)
    n = len(Q)
    L = container_side(Q)
    # Dilating centres by (1+v) removes a violation v at a cost of about L*v, so
    # a weight slightly above L is already exact; larger weights stall progress.
    w_el = 1.2 * L + 2.0
    r = r0
    i, j = close_pairs(Q, SQRT2 + 4 * r)
    viol = _violation(Q, L, i, j)
    merit = L + w_el * viol
    failures, lp_limit = 0, 1.0 + n / 50
    for _ in range(max_iter):
        if t_end and time.time() > t_end:
            break
        i, j = close_pairs(Q, SQRT2 + 4 * r)
        rows, cols, vals, rhs = [], [], [], []
        nr = 0

        def add(coefs, b):  # sum coef*z <= b, with elastic column 3n+1
            nonlocal nr
            m = len(b)
            idx = nr + np.arange(m)
            for col, v in coefs:
                rows.append(idx)
                cols.append(np.broadcast_to(col, (m,)))
                vals.append(np.broadcast_to(v, (m,)).astype(float))
            rows.append(idx)
            cols.append(np.full(m, 3 * n + 1))
            vals.append(np.full(m, -1.0))
            rhs.append(b)
            nr += m

        k = np.arange(n)
        for val, der, act in _branches(Q[:, 2], r):
            a = k[act]
            for ax in (0, 1):
                add([(3 * a + ax, -1.0), (3 * a + 2, der[act])], (Q[act, ax] - val[act]) / r)
                add([(3 * a + ax, 1.0), (3 * a + 2, der[act]), (3 * n, -1.0)],
                    (L - Q[act, ax] - val[act]) / r)
        if len(i):
            c, s = np.cos(Q[:, 2]), np.sin(Q[:, 2])
            dx, dy = Q[j, 0] - Q[i, 0], Q[j, 1] - Q[i, 1]
            ax_u = np.stack([np.stack([c[i], s[i]]), np.stack([-s[i], c[i]]),
                             np.stack([c[j], s[j]]), np.stack([-s[j], c[j]])])
            proj = ax_u[:, 0] * dx + ax_u[:, 1] * dy
            best = np.abs(proj).argmax(axis=0)
            p = np.arange(len(i))
            u = ax_u[best, :, p]
            q = proj[best, p]
            sg = np.where(q >= 0, 1.0, -1.0)
            dq = sg * (-u[:, 1] * dx + u[:, 0] * dy)  # d|d.u|/d(owner angle)
            own = np.where(best < 2, i, j)
            phi = Q[j, 2] - Q[i, 2]
            for val, der, act in _branches(phi, 2 * r):
                g = np.abs(q[act]) - 0.5 - val[act]
                near = g < 8 * r
                e = np.flatnonzero(act)[near]
                add([(3 * j[e], -sg[e] * u[e, 0]), (3 * j[e] + 1, -sg[e] * u[e, 1]),
                     (3 * i[e], sg[e] * u[e, 0]), (3 * i[e] + 1, sg[e] * u[e, 1]),
                     (3 * own[e] + 2, -dq[e]),
                     (3 * j[e] + 2, der[e]), (3 * i[e] + 2, -der[e])], g[near] / r)
        A = coo_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))),
                       shape=(nr, 3 * n + 2)).tocsr()
        cost = np.zeros(3 * n + 2)
        cost[3 * n], cost[3 * n + 1] = 1.0, w_el
        bnd = np.zeros((3 * n + 2, 2))
        bnd[:3 * n] = (-1.0, 1.0)
        if freeze_angles:
            bnd[2:3 * n:3] = 0.0
        bnd[3 * n] = (-4.0, 4.0)
        bnd[3 * n + 1] = (0.0, np.inf)
        res = linprog(cost, A_ub=A, b_ub=np.concatenate(rhs), bounds=bnd, method="highs",
                      options=dict(primal_feasibility_tolerance=1e-10, dual_feasibility_tolerance=1e-9,
                                   time_limit=lp_limit))
        if res.x is None or res.status != 0:
            # HiGHS can cycle forever on degenerate steps, hence the time limit.
            failures += 1
            r *= 0.25
            if r < 1e-15 or failures >= 3:
                break
            continue
        z = res.x
        Q2 = Q + r * z[:3 * n].reshape(n, 3)
        L2 = L + r * z[3 * n]
        i2, j2 = close_pairs(Q2)
        v2 = _violation(Q2, L2, i2, j2)
        m2 = L2 + w_el * v2
        gain, step = merit - m2, r * np.abs(z[:3 * n]).max()
        pred = merit - (L + r * z[3 * n] + w_el * r * z[3 * n + 1])  # LP model
        if gain > 0:
            Q, L, viol, merit = Q2, L2, v2, m2
            if step > 0.9 * r and gain > 0.7 * pred:
                r = min(0.2, r * 2)
            elif gain < 0.3 * pred or step < 0.3 * r:
                r *= 0.4
        else:
            r *= 0.4
        if r < 1e-13 or 0 <= pred < 1e-15:
            break
    return Q, container_side(Q), viol
