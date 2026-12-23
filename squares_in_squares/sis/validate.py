"""Rigorous feasibility certificate, independent of the optimiser and of
``geometry.py``.

Coordinates are taken as exact decimals (what the CSV holds) and all
arithmetic is done on integers scaled by 2**BITS.  Only cos/sin are rounded;
their error is bounded and carried explicitly, so ``certify`` returning True
is a proof of non-overlap (given a correct mpmath cos/sin to 2 ulp).
An angle written as exactly 0 has exact cos = 1, sin = 0, so exactly touching
grid squares are accepted.
"""
from fractions import Fraction

import mpmath

BITS = 240
ONE = 1 << BITS
TRIG_ERR = 4  # |stored - true| for cos/sin, in units of 2**-BITS


def _fix(text):
    """Decimal text -> (nearest scaled integer, error bound in ulps)."""
    f = Fraction(text) * ONE
    v = round(f)
    return v, 0 if f == v else 1


class _Sq:
    __slots__ = ("x", "y", "c", "s", "et", "exy")

    def __init__(self, x, y, a):
        self.x, ex = _fix(x)
        self.y, ey = _fix(y)
        self.exy = max(ex, ey)
        fa = Fraction(a)
        if fa == 0:
            self.c, self.s, self.et = ONE, 0, 0
        else:
            with mpmath.workprec(BITS + 40):
                t = mpmath.mpf(fa.numerator) / fa.denominator
                self.c = int(mpmath.nint(mpmath.ldexp(mpmath.cos(t), BITS)))
                self.s = int(mpmath.nint(mpmath.ldexp(mpmath.sin(t), BITS)))
            self.et = TRIG_ERR


def _separated(p, q):
    """True: proven disjoint. False: proven overlapping. None: undecided."""
    dx, dy = q.x - p.x, q.y - p.y
    ed = p.exy + q.exy
    et = max(p.et, q.et)
    # 2*h(phi) scaled by 2**(2*BITS)
    two_h = abs(p.c * q.c + p.s * q.s) + abs(p.c * q.s - p.s * q.c)
    err_h = 4 * et * (ONE + et) * 2
    undecided = False
    for s in (p, q):
        for ux, uy in ((s.c, s.s), (-s.s, s.c)):
            proj = abs(dx * ux + dy * uy)
            err_p = et * (abs(dx) + abs(dy) + 2 * ed) + 2 * ed * ONE
            twice_gap = 2 * proj - ONE * ONE - two_h
            err = 2 * err_p + err_h
            if twice_gap >= err:
                return True
            if twice_gap >= -err:
                undecided = True
    return None if undecided else False


def certify(rows):
    """rows: iterable of (x, y, angle) decimal strings. -> (ok, reason)."""
    sq = [_Sq(*r) for r in rows]
    order = sorted(range(len(sq)), key=lambda k: sq[k].x)
    reach = 3 * ONE // 2  # > sqrt(2)
    for a, i in enumerate(order):
        for j in order[a + 1:]:
            if sq[j].x - sq[i].x > reach:
                break
            if abs(sq[j].y - sq[i].y) > reach:
                continue
            r = _separated(sq[i], sq[j])
            if r is not True:
                word = "overlap" if r is False else "undecided"
                return False, f"squares {min(i, j)},{max(i, j)}: {word}"
    return True, "ok"


def to_strings(P):
    """Shortest round-trip decimals, as written to the submission CSV."""
    return [tuple(repr(float(v) + 0.0) for v in row) for row in P]


def as_kaggle_reads(rows):
    """The decimals the metric sees: the CSV goes through pandas' default float
    parser, which can be off by a few units in the last place."""
    import io

    import pandas as pd
    text = "x,y,angle\n" + "\n".join(",".join(r) for r in rows)
    return to_strings(pd.read_csv(io.StringIO(text), dtype=float).to_numpy())


def certify_submission(rows):
    """Certify the decimals as written and as Kaggle will read them."""
    ok, why = certify(rows)
    if not ok:
        return ok, why
    read = as_kaggle_reads(rows)
    if read == list(rows):
        return ok, why
    ok, why = certify(read)
    return ok, why if ok else why + " after CSV parsing"


def certify_array(P):
    return certify_submission(to_strings(P))


def exact_side(rows, digits=50):
    """Container side in high precision (mpmath), from decimal strings."""
    with mpmath.workdps(digits + 10):
        lo, hi = [None, None], [None, None]
        for x, y, a in rows:
            t = mpmath.mpf(a)
            h = (abs(mpmath.cos(t)) + abs(mpmath.sin(t))) / 2
            for k, v in enumerate((mpmath.mpf(x), mpmath.mpf(y))):
                lo[k] = v - h if lo[k] is None else min(lo[k], v - h)
                hi[k] = v + h if hi[k] is None else max(hi[k], v + h)
        return +max(hi[0] - lo[0], hi[1] - lo[1])


def make_certified(P, max_dilation=1e-9):
    """Smallest tried dilation of the centres that passes ``certify``.

    Returns (packing, dilation) or (None, None).
    """
    import numpy as np

    from .geometry import normalize_angles, to_origin
    Q = np.array(P, dtype=float)
    Q[:, 2] = normalize_angles(Q[:, 2])
    Q = to_origin(Q)
    eps = 0.0
    while eps <= max_dilation:
        R = Q.copy()
        R[:, :2] *= 1.0 + eps
        if certify_array(R)[0]:
            return R, eps
        eps = 2e-15 if eps == 0.0 else eps * 2
    return None, None
