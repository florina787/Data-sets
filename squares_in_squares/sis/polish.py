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


def _frozen(Q, tol=2e-3):
    """Upright squares whose neighbours are all upright: they gain nothing from
    turning, so they lose their angle variable (most squares at large n)."""
    up = np.abs(Q[:, 2]) < tol
    i, j = close_pairs(Q, SQRT2 + 0.1)
    bad = ~up
    out = bad.copy()
    out[i[bad[j]]] = True
    out[j[bad[i]]] = True
    return ~out


def _weld(Q, fz):
    """Representative of each rigid block of edge-to-edge frozen squares."""
    from scipy.sparse import csr_matrix
    from scipy.sparse.csgraph import connected_components
    i, j = close_pairs(Q, 1.01)
    d = np.sort(np.abs(Q[j, :2] - Q[i, :2]), axis=1)
    t = fz[i] & fz[j] & (d[:, 0] < 1e-7) & (np.abs(d[:, 1] - 1) < 1e-7)
    n = len(Q)
    lab = connected_components(csr_matrix((np.ones(t.sum()), (i[t], j[t])), shape=(n, n)), directed=False)[1]
    first = np.full(n, n)
    np.minimum.at(first, lab, np.arange(n))
    return first[lab]


def polish(P, max_iter=60, r0=0.05, time_limit=None, give_up_above=None, weld=False):
    """Return (packing, L, max violation) at a local minimum of L.

    give_up_above: stop early once the remaining progress looks too small to get
    below this side.
    weld: move edge-to-edge upright squares as rigid blocks (much faster for
    large n, slightly less freedom).
    """
    import time
    t_end = None if time_limit is None else time.time() + time_limit
    Q = np.array(P, dtype=float)
    Q[:, 2] = normalize_angles(Q[:, 2])
    fz = _frozen(Q)
    Q[fz, 2] = 0.0
    Q = to_origin(Q)
    n = len(Q)
    rep = _weld(Q, fz) if weld else np.arange(n)
    vmap = np.append((3 * rep[:, None] + np.arange(3)).ravel(), [3 * n, 3 * n + 1])
    L = container_side(Q)
    # Dilating centres by (1+v) removes a violation v at a cost of about L*v, so
    # a weight slightly above L is already exact; larger weights stall progress.
    w_el = 1.2 * L + 2.0
    r = r0
    i, j = close_pairs(Q, SQRT2 + 4 * r)
    viol = _violation(Q, L, i, j)
    merit = L + w_el * viol
    failures, lp_limit = 0, 1.0 + n / 50
    trail = []
    for _ in range(max_iter):
        if t_end and time.time() > t_end:
            break
        i, j = close_pairs(Q, SQRT2 + 4 * r)
        t = rep[i] != rep[j]
        i, j = i[t], j[t]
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
        for b, (val, der, act) in enumerate(_branches(Q[:, 2], r)):
            act = act & (~fz | (b == 0))  # frozen squares need one branch only
            a = k[act]
            for ax in (0, 1):
                e = a[Q[a, ax] < 0.8 + 6 * r]  # a square moves at most r, L at most 4 r
                add([(3 * e + ax, -1.0), (3 * e + 2, der[e])], (Q[e, ax] - val[e]) / r)
                e = a[Q[a, ax] > L - 0.8 - 6 * r]
                add([(3 * e + ax, 1.0), (3 * e + 2, der[e]), (3 * n, -1.0)],
                    (L - Q[e, ax] - val[e]) / r)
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
            both = fz[i] & fz[j]
            for b, (val, der, act) in enumerate(_branches(phi, 2 * r)):
                act = act & (~both | (b == 0))
                g = np.abs(q[act]) - 0.5 - val[act]
                near = g < 8 * r
                e = np.flatnonzero(act)[near]
                add([(3 * j[e], -sg[e] * u[e, 0]), (3 * j[e] + 1, -sg[e] * u[e, 1]),
                     (3 * i[e], sg[e] * u[e, 0]), (3 * i[e] + 1, sg[e] * u[e, 1]),
                     (3 * own[e] + 2, -dq[e]),
                     (3 * j[e] + 2, der[e]), (3 * i[e] + 2, -der[e])], g[near] / r)
        A = coo_matrix((np.concatenate(vals), (np.concatenate(rows), vmap[np.concatenate(cols)])),
                       shape=(nr, 3 * n + 2)).tocsr()
        cost = np.zeros(3 * n + 2)
        cost[3 * n], cost[3 * n + 1] = 1.0, w_el
        bnd = np.zeros((3 * n + 2, 2))
        bnd[:3 * n] = (-1.0, 1.0)
        bnd[3 * np.flatnonzero(fz) + 2] = 0.0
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
        z = res.x[vmap]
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
        trail.append(merit)
        if give_up_above is not None and len(trail) > 8 and merit - 4 * (trail[-6] - merit) > give_up_above:
            break
    # A leftover violation v goes away when the centres are dilated by about
    # 1 + 2v (centres of touching squares are at least 1 apart along the axis).
    for _ in range(3):
        if not 1e-13 < viol < 1e-4:
            break
        Q[:, :2] *= 1 + 2.5 * viol
        L = container_side(Q)
        Q = to_origin(Q)
        i, j = close_pairs(Q)
        viol = max(0.0, -pair_gaps(Q, i, j).min()) if len(i) else 0.0
    return Q, container_side(Q), viol
