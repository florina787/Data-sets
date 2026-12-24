"""Best certified packing per n, one JSON file each, with provenance."""
import fcntl
import json
import os
import time
from pathlib import Path

import numpy as np

from .geometry import normalize_angles
from .validate import certify_submission, exact_side, make_certified, to_strings


class Bank:
    def __init__(self, root):
        self.root = Path(root)
        self.root.mkdir(parents=True, exist_ok=True)

    def _path(self, n):
        return self.root / f"n{n:04d}.json"

    def record(self, n):
        try:
            return json.loads(self._path(n).read_text())
        except FileNotFoundError:
            return None

    def get(self, n):
        r = self.record(n)
        return None if r is None else np.array(r["squares"], dtype=float)

    def side(self, n):
        r = self.record(n)
        return np.inf if r is None else r["L"]

    def ns(self):
        return sorted(int(p.stem[1:]) for p in self.root.glob("n*.json"))

    def offer(self, P, origin="own", **provenance):
        """Store P if it certifies and beats the stored side. Returns L or None.

        origin: "own" for packings produced by this code from scratch or from
        closed-form constructions; anything else must name the source.
        """
        n = len(P)
        Q, eps = make_certified(P)
        if Q is None:
            return None
        text = to_strings(Q)
        L = float(exact_side(text))
        with open(self.root / ".lock", "w") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            if L >= self.side(n) - 1e-13:
                return None
            old, pool = self.get(n), self.root.parent / "pool"
            if old is not None and pool.is_dir():  # its corners may still be the best gadgets
                np.save(pool / f"n{n:04d}_old{time.time_ns()}.npy", old)
            tmp = self._path(n).with_suffix(".tmp")
            tmp.write_text(json.dumps(dict(
                n=n, L=L, origin=origin, provenance=provenance, dilation=eps,
                saved=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                squares=[[float(v) for v in r] for r in text])))
            os.replace(tmp, self._path(n))
        return L

    def library(self):
        """Further own packings kept only as gadget sources: {name: packing}."""
        try:
            with np.load(self.root.parent / "library.npz") as z:
                return {k: z[k] for k in z.files}
        except FileNotFoundError:
            return {}

    def audit(self):
        """Re-certify everything from disk; {n: reason} for failures."""
        bad = {}
        for n in self.ns():
            r = self.record(n)
            text = to_strings(r["squares"])
            ok, why = certify_submission(text)
            if len(text) != n or r["n"] != n:
                bad[n] = "wrong count"
            elif not ok:
                bad[n] = why
            elif abs(float(exact_side(text)) - r["L"]) > 1e-12:
                bad[n] = "side mismatch"
        return bad
