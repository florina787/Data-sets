"""Contact-graph walks on our packings (best for n below about 300).

    python scripts/flips.py --name flips1 --n 51-300 --minutes 60 [--workers 4]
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
from sis.grow import flip_walk  # noqa: E402
from sis.score import puzzle_score, total_score  # noqa: E402

A = NAME = None


def job(a):
    n, seed, budget = a
    t, bank, L0 = time.time(), Bank(ROOT / "results" / "bank"), A.side[n]
    offer = lambda X, L: bank.offer(X, algorithm="flips", seed=seed, experiment=NAME, warm=True)  # noqa: E731
    r = dict(algorithm="flips", n=n, L0=L0, seed=seed)
    try:
        _, L, st = flip_walk(A.packs[n], L0, np.random.default_rng(seed), budget, offer, patience=budget * .6)
    except Exception as e:
        return {**r, "L": L0, "gain": 0.0, "error": f"{type(e).__name__}: {e}"}
    return {**r, "L": L, "gain": puzzle_score(n, L0) - puzzle_score(n, L), "walk": st, "runtime_s": round(time.time() - t, 1)}


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--name", required=True)
    ap.add_argument("--n", type=parse_range, default=list(range(51, 301)))
    ap.add_argument("--minutes", type=float, default=60)
    ap.add_argument("--budget", type=float, default=60)
    ap.add_argument("--seed-base", type=int, default=0, help="distinct per machine")
    ap.add_argument("--workers", type=int, default=os.cpu_count())
    a = ap.parse_args()
    NAME, t0, out = a.name, time.time(), ROOT / "results" / f"{a.name}.jsonl"
    tried, seed, bank = defaultdict(int), a.seed_base, Bank(ROOT / "results" / "bank")
    for f in (ROOT / "results").glob("*.jsonl"):
        for x in f.read_text().splitlines():
            r = json.loads(x)
            if r.get("algorithm") == "flips":
                tried[r["n"], round(r["L0"], 6)] += 1
                seed += 1
    while time.time() - t0 < 60 * a.minutes:
        A = gadget_table(bank, base=A, pool=ROOT / "results" / "pool")
        print(f"{time.time() - t0:.0f}s total {total_score(A.side):.6f}", flush=True)
        # skip sizes whose side is only a larger packing with squares removed
        ns = [n for n in a.n if n < 1000 and A.side[n + 1] > A.side[n] + 1e-9 and np.any(np.abs(A.packs[n][:, 2]) > .03)]
        ns.sort(key=lambda n: tried[n, round(A.side[n], 6)] + .15 * math.sqrt(n / 100))
        jobs = [(n, seed + i, a.budget) for i, n in enumerate(ns[:6 * a.workers])]
        seed += len(jobs)
        with mp.get_context("fork").Pool(a.workers) as p, open(out, "a") as fh:
            for r in p.imap_unordered(job, jobs):
                tried[r["n"], round(r["L0"], 6)] += 1
                fh.write(json.dumps(r, default=float) + "\n")
                fh.flush()
    A = gadget_table(bank, base=A, pool=ROOT / "results" / "pool")
    print(f"{time.time() - t0:.0f}s final {total_score(A.side):.6f}", flush=True)
