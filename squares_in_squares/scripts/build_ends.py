"""Fill the band-end library in parallel (restartable).

    python scripts/build_ends.py --b 6-13 --eps 0.02:0.5:0.02 [--hops 1200] [--again]
"""
import argparse
import multiprocessing as mp
import os
import sys
import time
from pathlib import Path

for v in ("OMP_NUM_THREADS", "NUMBA_NUM_THREADS", "OPENBLAS_NUM_THREADS"):
    os.environ.setdefault(v, "1")
ROOT = Path(__file__).parents[1]
sys.path.insert(0, str(ROOT))
import numpy as np  # noqa: E402

from sis.ends import EndLibrary  # noqa: E402

DIR = ROOT / "results" / "ends"


def job(a):
    b, e, hops, seed = a
    t = time.time()
    lib = EndLibrary(DIR)
    old = {m: v[0] for m, v in lib.data.get((b, e), {}).items()}
    sol = lib.compute(b, e, hops=hops, seed=seed)
    return b, e, len(sol), sum(old[m] - sol[m][0] for m in old), time.time() - t


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--b", default="6-13")
    ap.add_argument("--eps", default="0.02:0.5:0.02")
    ap.add_argument("--hops", type=int, default=1200)
    ap.add_argument("--seed", type=int, default=0)
    ap.add_argument("--again", action="store_true", help="improve existing entries too")
    a = ap.parse_args()
    lo, hi = map(int, a.b.split("-"))
    x, y, d = map(float, a.eps.split(":"))
    have = EndLibrary(DIR).data
    jobs = [(b, round(float(e), 3), a.hops, a.seed) for e in np.arange(x, y + 1e-9, d) for b in range(lo, hi + 1)
            if b * (1 - np.cos(1.0)) - np.sin(1.0) > e]
    jobs = [j for j in jobs if a.again or j[:2] not in have]
    print(len(jobs), "band shapes", flush=True)
    with mp.get_context("fork").Pool(os.cpu_count()) as pool:
        for r in pool.imap_unordered(job, jobs):
            print("b=%d eps=%.3f m=%d lowered=%.3f %.0fs" % r, flush=True)
