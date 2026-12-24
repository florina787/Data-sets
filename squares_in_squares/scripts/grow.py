"""Grow our packings one square at a time.

    python scripts/grow.py --name grow1 --minutes 60 [--n 60-1000]

A job takes our packing of n squares, forces an extra square into a joint of
the tilted part (sis/region.py) and lets the global LP spread the overlap. If
the result beats our side for n + 1 it is banked and the job continues from it.
The scheduler learns where to spend time: the value of a start is the score
available, side[n+1] - side[n], times a success rate estimated from history.
"""
import argparse
import json
import math
import multiprocessing as mp
import os
import sys
import time
from collections import defaultdict
from pathlib import Path

for v in ("OMP_NUM_THREADS", "NUMBA_NUM_THREADS", "OPENBLAS_NUM_THREADS"):
    os.environ.setdefault(v, "1")
ROOT = Path(__file__).parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "scripts"))
import numpy as np  # noqa: E402

from experiment import parse_range  # noqa: E402
from sis.bank import Bank  # noqa: E402
from sis.gadgets import gadget_table  # noqa: E402
from sis.geometry import min_gap, to_origin  # noqa: E402
from sis.polish import polish  # noqa: E402
from sis.region import insert  # noqa: E402
from sis.score import puzzle_score, total_score  # noqa: E402

A = NAME = None


def job(a):
    n0, seed, budget = a
    t0 = time.time()
    rng = np.random.default_rng(seed)
    bank = Bank(ROOT / "results" / "bank")
    n, P, L = n0, to_origin(A.packs[n0]), A.side[n0]
    tries = polishes = 0
    steps, gain = [], 0.0
    while time.time() - t0 < budget and n < 1000:
        tries += 1
        room = A.side[n + 1] - L
        if room < 1e-6:
            break
        Q, E = insert(P, L + rng.uniform(0, .5) * min(room, .03), rng, hops=int(rng.choice([300, 800])))
        if E > .006 or min_gap(Q) < -.12:
            continue
        polishes += 1
        Q, L2, v = polish(Q, max_iter=40, r0=.03, weld=n > 150, time_limit=20, give_up_above=A.side[n + 1])
        if v < 1e-9 and L2 < A.side[n + 1] - 1e-7:
            x = bank.offer(Q, algorithm="grow", seed=seed, experiment=NAME, warm=True)
            if x:
                gain += puzzle_score(n + 1, A.side[n + 1]) - puzzle_score(n + 1, x)
                steps.append((n + 1, A.side[n + 1], x))
            n, P, L = n + 1, to_origin(Q), L2
    return dict(algorithm="grow", n0=n0, L0=A.side[n0], n=n, seed=seed, tries=tries, polishes=polishes, steps=steps, gain=gain,
                runtime_s=round(time.time() - t0, 1))


def main():
    global A, NAME
    ap = argparse.ArgumentParser()
    ap.add_argument("--name", required=True)
    ap.add_argument("--minutes", type=float, default=60)
    ap.add_argument("--n", type=parse_range, default=list(range(50, 1000)))
    ap.add_argument("--budget", type=float, default=40)
    ap.add_argument("--round", type=int, default=20)
    ap.add_argument("--workers", type=int, default=os.cpu_count())
    a = ap.parse_args()
    NAME, t0 = a.name, time.time()
    out = ROOT / "results" / f"{a.name}.jsonl"
    bank = Bank(ROOT / "results" / "bank")
    fails, seed = defaultdict(int), 0
    for f in (ROOT / "results").glob("*.jsonl"):
        for x in f.read_text().splitlines():
            r = json.loads(x)
            if r.get("algorithm") == "grow":
                seed += 1
                if not r["steps"]:
                    fails[r["n0"], round(r["L0"], 6)] += 1
    while time.time() - t0 < 60 * a.minutes:
        A = gadget_table(bank, base=A)
        print(f"{time.time() - t0:.0f}s total {total_score(A.side):.6f} bank {len(bank.ns())}", flush=True)
        val = []
        for n in a.n:
            if n >= 1000:
                continue
            t = np.abs(np.mod(A.packs[n][:, 2] + math.pi / 4, math.pi / 2) - math.pi / 4)
            if not np.any(t > .03):
                continue
            # 45 degree designs have hardly ever grown so far
            odd = 1.0 if np.mean(t[t > .03] < .75) > .5 else .02
            room = min(A.side[n + 1] - A.side[n], .05)
            val.append((room / math.sqrt(n) * odd * .5 ** fails[n, round(A.side[n], 6)], n))
        val.sort(reverse=True)
        jobs = [(n, seed + i, a.budget) for i, (_, n) in enumerate(val[:a.round])]
        seed += len(jobs)
        with mp.get_context("fork").Pool(a.workers) as pool, open(out, "a") as fh:
            for r in pool.imap_unordered(job, jobs):
                if not r["steps"]:
                    fails[r["n0"], round(r["L0"], 6)] += 1
                fh.write(json.dumps(r, default=float) + "\n")
                fh.flush()
    A = gadget_table(bank, base=A)
    print(f"{time.time() - t0:.0f}s final {total_score(A.side):.6f}", flush=True)


if __name__ == "__main__":
    main()
