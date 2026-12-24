"""Contact graph of a packing: nodes are squares, edges are touching pairs.

Each edge records the separating axis (which square's edge direction does the
separating). ``flip`` is a graph mutation: a touching pair is moved so that a
different axis separates it, after which the LP finds the nearest packing.
"""
import math

import numpy as np

from .geometry import close_pairs, container_side, pair_gaps, to_origin


def graph(P, tol=1e-7):
    """dict with pairs, axes (0-3), wall contacts and degrees."""
    P = to_origin(np.asarray(P, float))
    L = container_side(P)
    i, j = close_pairs(P)
    t = pair_gaps(P, i, j) < tol
    i, j = i[t], j[t]
    d = P[j, :2] - P[i, :2]
    c, s = np.cos(P[:, 2]), np.sin(P[:, 2])
    pr = np.abs(np.stack([d[:, 0] * c[i] + d[:, 1] * s[i], -d[:, 0] * s[i] + d[:, 1] * c[i],
                          d[:, 0] * c[j] + d[:, 1] * s[j], -d[:, 0] * s[j] + d[:, 1] * c[j]]))
    # squares meeting only corner to corner are separated by two axes at once
    phi = np.abs(np.mod(P[j, 2] - P[i, 2] + math.pi / 4, math.pi / 2) - math.pi / 4)
    corner = (phi < 1e-6) & (pr[:2].min(axis=0) > 1 - tol)
    i, j, pr = i[~corner], j[~corner], pr[:, ~corner]
    h = .5 * (np.abs(c) + np.abs(s))
    walls = [(int(k), w) for w, m in enumerate((P[:, 0] - h < tol, P[:, 1] - h < tol, P[:, 0] + h > L - tol, P[:, 1] + h > L - tol))
             for k in np.flatnonzero(m)]
    deg = np.bincount(np.concatenate([i, j, [k for k, _ in walls]]).astype(int), minlength=len(P))
    return dict(i=i, j=j, axis=pr.argmax(axis=0), walls=walls, degree=deg, L=L)


def summary(P, tol=1e-7):
    """Edges between equally oriented squares carry a torque as well as a force,
    so they count twice in the constraint total."""
    g = graph(P, tol)
    phi = np.abs(np.mod(P[g["j"], 2] - P[g["i"], 2] + math.pi / 4, math.pi / 2) - math.pi / 4)
    flat = int((phi < 1e-6).sum())
    return dict(n=len(P), L=g["L"], pairs=len(g["i"]), face_to_face=flat, walls=len(g["walls"]),
                loose=int((g["degree"] <= 1).sum()), freedoms=3 * len(P) + 1,
                constraints=len(g["i"]) + flat + len(g["walls"]))


def flip(P, rng, tol=1e-6):
    """Make one mixed-orientation contact separate along another axis."""
    P = to_origin(np.asarray(P, float))
    g = graph(P, tol)
    phi = np.abs(np.mod(P[g["j"], 2] - P[g["i"], 2] + math.pi / 4, math.pi / 2) - math.pi / 4)
    mixed = np.flatnonzero(phi > .02)
    if len(mixed) == 0:
        return None
    e = int(rng.choice(mixed))
    i, j = int(g["i"][e]), int(g["j"][e])
    if rng.random() < .5:
        i, j = j, i
    d = P[j, :2] - P[i, :2]
    c, s = np.cos(P[[i, j], 2]), np.sin(P[[i, j], 2])
    U = np.array([[c[0], s[0]], [-s[0], c[0]], [c[1], s[1]], [-s[1], c[1]]])
    p = U @ d
    need = .5 + .5 * (abs(c[0] * c[1] + s[0] * s[1]) + abs(c[0] * s[1] - s[0] * c[1]))
    lack = need - np.abs(p)
    k = int(rng.choice(np.argsort(lack)[1:3]))
    Q = P.copy()
    Q[j, :2] += np.sign(p[k]) * lack[k] * U[k]
    return Q
