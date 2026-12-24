"""Evolve fault-line packings over box size K and eps = K - S.

    python scripts/fault_search.py --name fault1 --minutes 60 [--k 12-32]

An archive keeps the best parameters per (K, eps bin, tolerance); a job starts
from a neighbour in the archive (or from scratch), anneals, and polishes when
the result could beat our side for that count. n is an output, not an input.
Restartable: the archive is rebuilt from results/<any>.jsonl with fault rows.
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
sys.path.insert(0, str(ROOT / "scripts"))
import numpy as np  # noqa: E402

from experiment import parse_range  # noqa: E402
from sis.bank import Bank  # noqa: E402
from sis.fault import NP, anneal, crossover, realise  # noqa: E402
from sis.gadgets import gadget_table  # noqa: E402
from sis.grow import grow  # noqa: E402
from sis.geometry import container_side, min_gap  # noqa: E402
from sis.polish import polish  # noqa: E402
from sis.score import puzzle_score, total_score  # noqa: E402

A = NAME = None
TOLS = (1e-10, 1e-10, .01, .02, .03)
REPAIR = 1.6  # typical (polished side - S) / tol
CLOSE = 3.2   # squares behind our own side that growth may still make up
GROW = 60.0   # seconds of growth per start


def job(a):
    K, eps, tol, start, warm, iters, seed = a
    t = time.time()
    S = K - eps
    rng = np.random.default_rng(seed)
    lo = rng.uniform(.12, .5)
    if start is None:
        start, lo_hi = np.zeros(NP), (lo, min(.8, lo + rng.uniform(.15, .4)))
    else:
        start, lo_hi = crossover(K, S, start, max(tol, .01)), (.1, .8)
    c, p = anneal(K, S, tol, max(tol, .05 if warm else .1), iters, .4 if warm else .7, .1,
                  int(rng.integers(2**31)), start, warm, *lo_hi)
    n = min(c, 1000)
    r = dict(algorithm="fault", K=K, eps=eps, tol=tol, seed=seed, warm=warm, iters=iters, n=n, surplus=c - (K - 1) ** 2,
             params=[round(x, 9) for x in p], angles_deg=[round(math.degrees(p[0]), 2), round(math.degrees(p[5]), 2)],
             gain=0.0, L=None, polished=None)
    # distance to our side in squares; close enough results are polished and grown
    behind = (S + (REPAIR * tol if tol > 1e-9 else -.0075) - A.side[n]) * 2 * S if n > (K - 1) ** 2 else 99
    if behind < CLOSE:
        P = realise(K, S, p, tol)[:n]
        bank = Bank(ROOT / "results" / "bank")

        def offer(X, L):
            m = len(X)
            if L < A.side[m] - 1e-9:
                x = bank.offer(X, algorithm="fault+grow", seed=seed, experiment=NAME, warm=warm)
                if x:
                    r["gain"] += max(0.0, puzzle_score(m, A.side[m]) - puzzle_score(m, x))
                    r["banked"].append((m, A.side[m], x))

        r["banked"] = []
        if tol < 1e-9 and min_gap(P) > -1e-9:
            offer(P, container_side(P))
        Q, L, v = polish(P, max_iter=40, r0=.02, weld=True, time_limit=45)
        r["polished"] = L
        if v < 1e-9:
            offer(Q, L)
            if (L - A.side[n]) * 2 * L < CLOSE:
                Q, L, r["grow"] = grow(Q, L, rng, GROW, offer)
                r["n"], r["L"] = len(Q), L
    r["runtime_s"] = round(time.time() - t, 1)
    return r


def main():
    global A, NAME
    ap = argparse.ArgumentParser()
    ap.add_argument("--name", required=True)
    ap.add_argument("--minutes", type=float, default=60)
    ap.add_argument("--k", type=parse_range, default=list(range(12, 33)))
    ap.add_argument("--iters", type=int, default=60000)
    ap.add_argument("--workers", type=int, default=os.cpu_count())
    ap.add_argument("--round", type=int, default=60)
    a = ap.parse_args()
    NAME, t0 = a.name, time.time()
    out = ROOT / "results" / f"{a.name}.jsonl"
    arch, seed = {}, 0

    def learn(r):
        k = (r["K"], round(r["eps"] * 50), r["tol"])
        # value: counts at slightly different eps are compared at equal waste
        v = r["surplus"] + 2 * r["K"] * r["eps"] * .5
        if k not in arch or v > arch[k][0]:
            arch[k] = (v, r["eps"], r["params"])

    for f in (ROOT / "results").glob("*.jsonl"):
        for x in f.read_text().splitlines():
            r = json.loads(x)
            if r.get("algorithm") == "fault":
                learn(r)
                seed += 1
    rng = np.random.default_rng(seed)
    bank = Bank(ROOT / "results" / "bank")
    while time.time() - t0 < 60 * a.minutes:
        A = gadget_table(bank, base=A)
        print(f"{time.time() - t0:.0f}s total {total_score(A.side):.6f} archive {len(arch)} bank {len(bank.ns())}", flush=True)
        jobs = []
        for _ in range(a.round):
            K = int(rng.choice(a.k))
            eps, tol = round(rng.uniform(.01, .55) if rng.random() < .8 else rng.uniform(.01, .2), 5), float(rng.choice(TOLS))
            near = [(abs(k[0] - K) + abs(v[1] - eps) / .03 + abs(k[2] - tol) / .02 + rng.exponential(1.0), v)
                    for k, v in arch.items() if abs(k[0] - K) <= 3 and abs(v[1] - eps) < .08]
            start = None
            if near and rng.random() < .75:
                near.sort(key=lambda z: z[0] - .5 * z[1][0])
                start = [z[1][2] for z in near[:8]]
            jobs.append((K, eps, tol, start, start is not None, a.iters * (1 if start else 2), seed))
            seed += 1
        with mp.get_context("fork").Pool(a.workers) as pool, open(out, "a") as fh:
            for r in pool.imap_unordered(job, jobs):
                learn(r)
                fh.write(json.dumps(r, default=float) + "\n")
                fh.flush()
    A = gadget_table(bank, base=A)
    print(f"{time.time() - t0:.0f}s final {total_score(A.side):.6f}", flush=True)


if __name__ == "__main__":
    main()
