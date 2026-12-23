"""Reproducible, resumable experiments.

    python scripts/experiment.py --name bench50 --n 5,10-11 --algos hybrid,evolution --seeds 0-2 --budget 10

Every finished (algorithm, n, seed) is one line in results/<name>.jsonl and is
skipped on restart. Unfinished runs are checkpointed (full search state and
RNG) every 30 s under results/checkpoints/ and resume where they stopped.
Budgets are wall-clock per run, one core each, so histories replay the same
random stream but can stop at a different point on a different machine.
"""
import argparse
import json
import math
import os
import pickle
import sys
import time
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path

for v in ("OMP_NUM_THREADS", "NUMBA_NUM_THREADS", "OPENBLAS_NUM_THREADS"):
    os.environ.setdefault(v, "1")
ROOT = Path(__file__).parents[1]
sys.path.insert(0, str(ROOT))

from sis.bank import Bank  # noqa: E402
from sis.constructions import realise, structured_table  # noqa: E402
from sis.geometry import collision_count  # noqa: E402
from sis.score import puzzle_score  # noqa: E402
from sis.search import STRATEGIES  # noqa: E402
from sis.validate import make_certified  # noqa: E402

DONOR_ALGOS = {"warm", "adaptive"}


def donors_for(n, bank=None):
    """Closed forms for n and n + 1; with a bank, also its neighbours and the
    best border/drop composition of anything stored in it (first in the list)."""
    if bank is None:
        T = structured_table(max(60, n + 1))
        return [realise(k, T[k][1]) for k in (n, n + 1)]
    seeds = {k: bank.get(k) for k in bank.ns()}
    T = structured_table(max(60, n + 1), {k: bank.side(k) for k in seeds})
    D = [realise(k, T[k][1], seeds) for k in (n, n + 1)]
    return D + [seeds[k] for k in range(n - 1, n + 4) if k in seeds]


def run_one(name, algo, n, seed, budget, use_bank):
    bank = Bank(ROOT / "results" / "bank")
    ck = ROOT / "results" / "checkpoints" / f"{name}_{algo}_{n}_{seed}.pkl"
    ck.parent.mkdir(parents=True, exist_ok=True)
    if ck.exists():
        s = pickle.loads(ck.read_bytes())
    else:
        donors = donors_for(n, bank if use_bank else None)
        kw = {"donors": donors} if algo in DONOR_ALGOS else {}
        init = donors[0] if use_bank else None
        s = STRATEGIES[algo](n, seed, init=init, **kw)

    def save(state):
        tmp = ck.with_suffix(".tmp")
        tmp.write_bytes(pickle.dumps(state))
        os.replace(tmp, ck)

    t = time.time()
    s.run(budget, checkpoint=save)
    P, eps = make_certified(s.best)
    L = None
    if P is not None:
        from sis.geometry import container_side
        L = container_side(P)
        bank.offer(s.best, algorithm=algo, seed=seed, experiment=name, warm=use_bank or algo in DONOR_ALGOS)
    rec = dict(n=n, algorithm=algo, init="bank" if use_bank else ("structured" if algo in DONOR_ALGOS else "random"),
               seed=seed, budget_s=budget, runtime_s=round(time.time() - t, 2), iterations=s.iterations,
               quenches=s.quenches, polishes=s.hits, L=L, score=None if L is None else puzzle_score(n, L),
               certified=P is not None, collisions=collision_count(s.best), dilation=eps,
               density=n / s.best_L ** 2, last_gain_s=round(s.last_gain, 2),
               history=[[round(a, 3), b] for a, b in s.history if math.isfinite(a)])
    ck.unlink(missing_ok=True)
    return rec


def parse_range(text):
    out = []
    for part in text.split(","):
        a, _, b = part.partition("-")
        out += range(int(a), int(b or a) + 1)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--name", required=True)
    ap.add_argument("--n", type=parse_range, required=True)
    ap.add_argument("--algos", required=True)
    ap.add_argument("--seeds", type=parse_range, default=[0])
    ap.add_argument("--budget", type=float, default=10)
    ap.add_argument("--workers", type=int, default=os.cpu_count())
    ap.add_argument("--use-bank", action="store_true", help="start from the stored best packings")
    a = ap.parse_args()
    out = ROOT / "results" / f"{a.name}.jsonl"
    out.parent.mkdir(exist_ok=True)
    done = set()
    if out.exists():
        done = {(r["algorithm"], r["n"], r["seed"]) for r in map(json.loads, out.read_text().splitlines())}
    jobs = [(g, n, s) for s in a.seeds for n in a.n for g in a.algos.split(",") if (g, n, s) not in done]
    print(f"{len(jobs)} runs to do, {len(done)} already done", flush=True)
    with ProcessPoolExecutor(a.workers) as ex, open(out, "a") as f:
        fut = {ex.submit(run_one, a.name, g, n, s, a.budget, a.use_bank): (g, n, s) for g, n, s in jobs}
        for k in as_completed(fut):
            r = k.result()
            f.write(json.dumps(r) + "\n")
            f.flush()
            print(r["algorithm"], r["n"], r["seed"], r["L"], flush=True)


if __name__ == "__main__":
    main()
