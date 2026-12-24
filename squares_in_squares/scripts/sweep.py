"""Long-running, restartable improvement loop over all n.

    python scripts/sweep.py --name sweep1 --minutes 100 [--n 51-1000] [--budget 40]

Each round (1) rebuilds the composition table from the bank, so every new
packing lifts all larger n it can be joined into, (2) picks puzzles by expected
score gain per attempt, and (3) searches them in parallel. The expectation is
the score still available from collision-free joints, discounted after each
failure; it uses only our own packings, never published records. All state is
in the bank and results/<name>.jsonl, so it can be stopped at any time.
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

from experiment import parse_range  # noqa: E402
from sis.bank import Bank  # noqa: E402
from sis.gadgets import gadget_table  # noqa: E402
from sis.score import puzzle_score, total_score  # noqa: E402
from sis.search import STRATEGIES  # noqa: E402

A = None  # gadget table, inherited by forked workers


def job(a):
    name, algo, n, seed, budget = a
    t = time.time()
    init = A.packs[n]
    kw = {"gadgets": A} if algo == "joins" else {"donors": [A.packs[k] for k in (n, n + 1)]} if algo in ("warm", "adaptive") else {}
    s = STRATEGIES[algo](n, seed, init=init, **kw)
    L0 = s.best_L
    s.run(budget)
    L = None
    if s.best_L < L0 - 1e-9:
        L = Bank(ROOT / "results" / "bank").offer(s.best, algorithm=algo, seed=seed, experiment=name, warm=True)
    return dict(n=n, algorithm=algo, seed=seed, L0=L0, L=L, gain=0.0 if L is None else puzzle_score(n, L0) - puzzle_score(n, L),
                runtime_s=round(time.time() - t, 1), quenches=s.quenches, polishes=s.hits, last_gain_s=round(s.last_gain, 1))


def main():
    global A
    ap = argparse.ArgumentParser()
    ap.add_argument("--name", required=True)
    ap.add_argument("--minutes", type=float, default=60)
    ap.add_argument("--n", type=parse_range, default=list(range(51, 1001)))
    ap.add_argument("--budget", type=float, default=40)
    ap.add_argument("--per-round", type=int, default=24)
    ap.add_argument("--workers", type=int, default=os.cpu_count())
    a = ap.parse_args()
    out = ROOT / "results" / f"{a.name}.jsonl"
    bank = Bank(ROOT / "results" / "bank")
    tries, value = defaultdict(int), {}
    past = [json.loads(x) for x in out.read_text().splitlines()] if out.exists() else []
    for r in past:
        tries[r["algorithm"], r["n"]] += 1
    seed0 = len(past)
    ns = [n for n in a.n if math.isqrt(n) ** 2 != n]
    t_end = time.time() + 60 * a.minutes
    rnd = 0
    while time.time() < t_end - a.budget:
        A = gadget_table(bank, base=A)
        side = A.side
        print(f"round {rnd} total {total_score(side):.6f}", flush=True)
        cand = []
        for n in ns:
            k = math.isqrt(n - 1)
            f = side[n] - k
            # score available if joints were free, plus a small floor for new gadgets
            room = max(0.0, f - A.naive.get(n, 1.0))
            if f < 1 - 1e-9 or room > 0:
                cand.append(((room + 0.002) / math.sqrt(n) * 0.45 ** tries["joins", n], "joins", n))
            if n <= 200 and (f < 1 - 1e-9 or n - k * k < 1.1 * k):
                cand.append((0.004 / math.sqrt(n) * 0.6 ** tries["adaptive", n], "adaptive", n))
        cand.sort(reverse=True)
        jobs, seen = [], set()
        for v, algo, n in cand:
            if n not in seen:
                seen.add(n)
                jobs.append((a.name, algo, n, seed0 + len(jobs), a.budget))
                tries[algo, n] += 1
                if len(jobs) == a.per_round:
                    break
        seed0 += len(jobs)
        with mp.get_context("fork").Pool(a.workers) as pool, open(out, "a") as fh:
            for r in pool.imap_unordered(job, jobs):
                if r["gain"] > 0:  # a success is worth repeating
                    tries[r["algorithm"], r["n"]] = max(0, tries[r["algorithm"], r["n"]] - 2)
                fh.write(json.dumps(r) + "\n")
                fh.flush()
                print(f"  {r['algorithm']} n={r['n']} gain {r['gain']:.6f} in {r['runtime_s']}s", flush=True)
        rnd += 1


if __name__ == "__main__":
    main()
