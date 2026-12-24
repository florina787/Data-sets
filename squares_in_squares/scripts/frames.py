"""Build L-frames from the band-end library, polish the promising ones and bank
every improvement.

    python scripts/frames.py --name frames1 [--step 0.004] [--minutes 30]
"""
import argparse
import json
import math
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

from sis.bank import Bank  # noqa: E402
from sis.ends import EndLibrary  # noqa: E402
from sis.frames import Frames  # noqa: E402
from sis.gadgets import gadget_table  # noqa: E402
from sis.geometry import container_side, min_gap  # noqa: E402
from sis.polish import polish  # noqa: E402
from sis.score import puzzle_score, total_score  # noqa: E402

LIB = F = A = NAME = None


def between(k):
    return k, LIB.between(*k)


def job(a):
    n, side, shape = a
    t = time.time()
    P = F.seed(*shape)
    gap = min_gap(P)
    r = dict(n=n, algorithm="frame", K=shape[0], b1=shape[1], b2=shape[2], eps=shape[3], L_seed=side, seed_gap=gap, L0=A.side[n])
    if len(P) < n or gap < -1e-8:
        return {**r, "error": "infeasible seed", "gain": 0.0}
    P = P[:n]
    best = (container_side(P), P)
    Q, L, v = polish(P, max_iter=30, r0=0.01, time_limit=60, weld=True)
    if v < 1e-9 and L < best[0]:
        best = (L, Q)
    L = None
    if best[0] < A.side[n] - 1e-9:
        L = Bank(ROOT / "results" / "bank").offer(best[1], algorithm="frame", seed=0, experiment=NAME, warm=True)
    return {**r, "L": L, "gain": 0.0 if L is None else puzzle_score(n, r["L0"]) - puzzle_score(n, L), "runtime_s": round(time.time() - t, 1)}


def main():
    global LIB, F, A, NAME
    ap = argparse.ArgumentParser()
    ap.add_argument("--name", required=True)
    ap.add_argument("--step", type=float, default=0.004)
    ap.add_argument("--minutes", type=float, default=30)
    ap.add_argument("--per-n", type=int, default=1)
    ap.add_argument("--dry", action="store_true")
    a = ap.parse_args()
    NAME, t0 = a.name, time.time()
    LIB = EndLibrary(ROOT / "results" / "ends")
    keys = [(b, round(i * a.step, 6)) for b in sorted({b for b, _ in LIB.data}) for i in range(1, round(.6 / a.step))]
    with mp.get_context("fork").Pool(os.cpu_count()) as pool:
        sols = {k: s for k, s in pool.imap_unordered(between, keys, chunksize=2) if s}
    F = Frames(sols)
    T = F.table(keep=a.per_n)
    print(f"{len(sols)} shapes, {len(T)} sizes, {time.time() - t0:.0f}s", flush=True)
    A = gadget_table(Bank(ROOT / "results" / "bank"))
    side = dict(A.side)
    for n, c in T.items():
        side[n] = min(side[n], c[0][0])
    for n in range(999, 0, -1):
        side[n] = min(side[n], side[n + 1])
    print(f"before {total_score(A.side):.6f}; with unpolished frames {total_score(side):.6f}; {time.time() - t0:.0f}s", flush=True)
    if a.dry:
        return
    jobs = [(n, s, k) for n, c in T.items() for s, *k in c if s < A.side[n] + 0.003]
    jobs.sort(key=lambda j: puzzle_score(j[0], j[1]) - puzzle_score(j[0], A.side[j[0]]))
    print(len(jobs), "frames to polish", flush=True)
    done = 0
    with mp.get_context("fork").Pool(os.cpu_count()) as pool, open(ROOT / "results" / f"{a.name}.jsonl", "a") as fh:
        for r in pool.imap_unordered(job, jobs):
            fh.write(json.dumps(r, default=float) + "\n")
            fh.flush()
            done += 1
            if done % 50 == 0:
                print(done, f"{time.time() - t0:.0f}s", flush=True)
            if time.time() - t0 > 60 * a.minutes:
                pool.terminate()
                break
    A = gadget_table(Bank(ROOT / "results" / "bank"), base=A)
    print(f"after {total_score(A.side):.6f}; {time.time() - t0:.0f}s", flush=True)


if __name__ == "__main__":
    main()
