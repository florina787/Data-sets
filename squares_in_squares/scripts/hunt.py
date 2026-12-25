"""Main search for n > 100: evolve fault lines, polish, grow, compress, repeat.

    python scripts/hunt.py --name hunt1 --minutes 100 [--k 12-32]

Three kinds of job share the cores:
  new     pick a box (K, eps), evolve fault-line parameters (sis/fault.py),
          polish, then grow and compress (sis/grow.py);
  stretch carry a good packing to another box size (sis/stretch.py), then polish,
          grow and compress;
  comp    grow/compress a composition or closed form, by how many sizes use it;
  refine  continue growing/compressing a stored packing, ours or a near miss.
Refinement picks by a bandit score: how far a packing is behind our side, in
squares, minus the progress past refinements of similar packings made.
Every packing met on the way is offered to the bank, which certifies it.
Each round rebuilds the composition table, so gains spread to larger n.
Restartable; near misses live in results/pool (git-ignored).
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
from sis.fault import evolve, realise  # noqa: E402
from sis.gadgets import gadget_table  # noqa: E402
from sis.geometry import container_side  # noqa: E402
from sis.grow import compress, grow  # noqa: E402
from sis.polish import polish  # noqa: E402
from sis.score import puzzle_score, total_score  # noqa: E402
from sis.stretch import splice, stretch  # noqa: E402

A = NAME = None
MATES = {}  # name -> (packing, side): partners for splicing, loaded before each fork
GATE = 1.9  # squares behind ours at which a polished seed is not grown
STRETCH_GATE = .5  # the same for stretched seeds: beyond this, 71 of 154 jobs gave 1% of the gain
WIDTHS = (.006, .006, .015)  # largest difference in eps between spliced packings (.03 gave half as much)
MAX_MATES = 150
MAX_VISITS = 2  # refinements of one packing
POOL = ROOT / "results" / "pool"
FAULT_TOLS = (1e-10, .005, .01, .015, .02)


def behind(n, L):
    """Distance to our side for n, in units of squares."""
    return (L - A.side[n]) * 2 * L


def job(a):
    kind, seed, arg = a
    t, rng, bank = time.time(), np.random.default_rng(seed), Bank(ROOT / "results" / "bank")
    r = dict(algorithm="hunt", kind=kind, seed=seed, gain=0.0, banked=[])

    def offer(X, L):
        m = len(X)
        if L < A.side[m] - 1e-8:
            x = bank.offer(X, algorithm=f"hunt/{kind}", seed=seed, experiment=NAME, warm=kind == "refine")
            if x:
                r["gain"] += max(0.0, puzzle_score(m, A.side[m]) - puzzle_score(m, x))
                r["banked"].append((m, A.side[m], x))

    budget = 50.0
    if kind == "new":
        K, eps, tol, start, lo, hi = arg
        c, p, hist = evolve(K, K - eps, tol, rng, pop=10 if eps > .25 else 6, rounds=6 if eps > .25 else 3, iters=8000, start=start, lo=lo, hi=hi)
        n = min(c, 1000)
        r.update(K=K, eps=eps, tol=tol, surplus=c - (K - 1) ** 2, params=[round(x, 9) for x in p],
                 angles_deg=[round(math.degrees(p[0]), 2), round(math.degrees(p[5]), 2)], history=hist)
        r["seed_s"] = round(time.time() - t, 1)
        if n <= (K - 1) ** 2 or behind(n, K - eps) > 4.5:
            return {**r, "n": n, "L": K - eps, "runtime_s": round(time.time() - t, 1)}
        P, L, v = polish(realise(K, K - eps, p, tol)[:n], max_iter=40, r0=.02, weld=True, time_limit=60)
        if v > 1e-9:
            return {**r, "n": n, "L": L, "runtime_s": round(time.time() - t, 1), "error": f"violation {v}"}
        offer(P, L)
    elif kind == "stretch":
        P0, r["source"] = arg
        L0 = container_side(P0)
        # yield does not fall with the difference in eps up to .006, and equal eps mostly gives copies
        r["width"] = width = float(rng.choice(WIDTHS))
        mates = [(k, Q) for k, (Q, L) in MATES.items() if abs(L % 1 - L0 % 1) < width and k != r["source"]
                 and (abs(L % 1 - L0 % 1) > .0003 or rng.random() < .2)]
        if len(mates) > MAX_MATES:
            mates = [mates[i] for i in rng.choice(len(mates), MAX_MATES, replace=False)]
        r.update(n0_source=len(P0), L_source=L0, mates=len(mates))
        # growth paid 0.02-0.03 per CPU-hour at n = 100-300 and 0.004 above 500
        size = lambda n: 1.0 if n < 100 else .12 * max(0.0, math.log2(n / 200))
        S = [(behind(min(n, 1000), L) + size(n) + rng.gumbel(0, .35), n, L, X, i)
             for n, L, X, i in stretch(P0, rng, tries=3000, tol=float(rng.choice([.01, .02, .03])))
             + splice(P0, mates, rng, tries=400, tol=max(.02, width + .01))
             if n > (i["m"] + math.floor(L0 + 1e-9)) ** 2]
        S.sort(key=lambda z: z[0])
        got, seen = [], set()
        for _, n, L, X, i in S:
            if (i["m"], "partner" in i) in seen or len(seen) == 8 or behind(min(n, 1000), L) > 1.8:
                continue
            seen.add((i["m"], "partner" in i))
            Q, L2, v = polish(X[:1000], max_iter=40, r0=.02, weld=True, time_limit=40)
            if v < 1e-9:
                offer(Q, L2)
                got.append((behind(len(Q), L2), len(got), Q, L2, dict(i, behind_seed=behind(len(Q), L))))
        r["seeds"] = [(len(g[2]), g[3], g[0], g[4]["m"], g[4]["value"], g[4].get("partner")) for g in got]
        got = [g for g in got if not 0 <= round(g[0], 3) < .004]  # one of our packings again
        if not got:
            return {**r, "n": len(P0), "L": r["L_source"], "runtime_s": round(time.time() - t, 1)}
        _, _, P, L, r["stretch"] = min(got, key=lambda g: g[0] + size(len(g[2])))
        for b, k, Q, L2, _ in got:  # runners-up may still be good parents
            if Q is not P and .004 < b < .15:
                np.save(POOL / f"n{len(Q):04d}_{seed}_{k}.npy", Q)
        r["seed_s"] = round(time.time() - t, 1)
    else:
        P, L = arg
        r.update(n0=len(P), L0=L)
    r["behind0"] = behind(len(P), L)
    if kind != "refine" and r["behind0"] > (GATE + .5 * (r.get("eps", 0) > .25) if kind == "new" else STRETCH_GATE):  # growing these gave a tenth of the yield (docs/05)
        return {**r, "n": len(P), "L": L, "runtime_s": round(time.time() - t, 1)}
    P, L, r["grow"] = grow(P, L, rng, budget, offer, patience=35)
    if behind(len(P), L) < 2.5:
        P, L, r["compress"] = compress(P, L, rng, budget, offer, patience=35)
    r.update(n=len(P), L=L, behind=behind(len(P), L), runtime_s=round(time.time() - t, 1))
    if r["behind"] < 2.2:
        tmp = POOL / f".{seed}.npy"
        np.save(tmp, P)
        os.replace(tmp, POOL / f"n{len(P):04d}_{seed}.npy")
        r["pool"] = f"n{len(P):04d}_{seed}.npy"
    return r


def leverage(n):
    """Score gained over all sizes if n's packing were one square better."""
    K = math.isqrt(n - 1)
    f, D, g = A.side[n] - K, n - K * K, 0.0
    for k in range(K, A.K + 1):
        m = k * k + D
        if m <= 1000 and A.side[m] > k + f - 1e-8:
            g += 1 / (2 * A.side[m] * math.sqrt(m))
    return g


def safe(a):
    try:
        return job(a)
    except Exception as e:  # one bad job must not stop the search
        import traceback
        return dict(algorithm="hunt", kind=a[0], seed=a[1], gain=0.0, banked=[], runtime_s=0.0,
                    error=f"{type(e).__name__}: {e}", trace=traceback.format_exc()[-600:])


def main():
    global A, NAME
    ap = argparse.ArgumentParser()
    ap.add_argument("--name", required=True)
    ap.add_argument("--minutes", type=float, default=60)
    ap.add_argument("--k", type=parse_range, default=list(range(11, 33)))
    ap.add_argument("--round", type=int, default=24)
    ap.add_argument("--refine", type=float, default=.4, help="share of refinement jobs")
    ap.add_argument("--stretch", type=float, default=0, help="share of stretching jobs")
    ap.add_argument("--comp", type=float, default=0, help="share of jobs that refine compositions")
    ap.add_argument("--eps", type=float, nargs=2, help="range of K - side for new seeds")
    ap.add_argument("--seed-base", type=int, default=10 ** 6, help="distinct per machine")
    ap.add_argument("--workers", type=int, default=os.cpu_count())
    a = ap.parse_args()
    NAME, t0 = a.name, time.time()
    POOL.mkdir(exist_ok=True)
    out = ROOT / "results" / f"{a.name}.jsonl"
    arch, seed, tried, pool = [], a.seed_base, defaultdict(int), {}
    used = defaultdict(int)

    def learn(r):
        if r.get("params"):
            arch.append((r["K"], r["eps"], r["surplus"], r["params"]))
        if r.get("algorithm") == "hunt":
            if "source" in r:
                used[r["source"]] += 1
            if "n0" in r:
                tried[r["n0"], round(r["L0"], 6)] += 1
            if r.get("pool") and (POOL / r["pool"]).exists():
                pool[r["pool"]] = (r["n"], r["L"])

    for f in (ROOT / "results").glob("*.jsonl"):
        for x in f.read_text().splitlines():
            r = json.loads(x)
            learn(r)
            if r.get("algorithm") == "hunt":
                seed = max(seed, r["seed"] + 1) if r["seed"] // 10 ** 6 == seed // 10 ** 6 else seed
    rng = np.random.default_rng(seed)
    bank = Bank(ROOT / "results" / "bank")
    while time.time() - t0 < 60 * a.minutes:
        A = gadget_table(bank, base=A, pool=POOL)
        floor = ROOT / "results" / "floor.json"  # sides reached elsewhere, so that a remote run does not repeat them
        for n, L in enumerate(json.loads(floor.read_text()) if floor.exists() else [], 1):
            if L < A.side[n] - 1e-6:
                A.side[n] = L
        print(f"{time.time() - t0:.0f}s total {total_score(A.side):.6f} bank {len(bank.ns())} pool {len(pool)}", flush=True)
        jobs = []
        cand = [(behind(n, L) + 1.0 * tried[n, round(L, 6)] + rng.gumbel(0, .3), name, None) for name, (n, L) in pool.items()
                if tried[n, round(L, 6)] < MAX_VISITS and abs(L - round(L)) > 1e-6]
        for n in bank.ns():
            if n >= 100 and abs(bank.side(n) - A.side[n]) < 1e-7 and tried[n, round(A.side[n], 6)] < MAX_VISITS:
                t = np.abs(A.packs[n][:, 2])
                t = t[t > .03]
                if len(t) and np.mean(t < .75) > .5:
                    cand.append((1.0 * tried[n, round(A.side[n], 6)] + rng.gumbel(0, .3), None, n))
        cand.sort(key=lambda z: z[0])
        for _, name, n in cand[:round(a.round * a.refine)]:
            P = A.packs[n] if name is None else np.load(POOL / name)
            jobs.append(("refine", seed, (P, A.side[n] if name is None else pool[name][1])))
            seed += 1
        if a.comp:  # compositions and closed forms are in no bank file, so "refine" never saw them
            own = {n for n in bank.ns() if abs(bank.side(n) - A.side[n]) < 1e-7}
            C = [(1.5 * tried[n, round(A.side[n], 6)] - math.log2(leverage(n)) + rng.gumbel(0, .4), n) for n in range(60, 1001)
                 if n not in own and A.side[n] < math.isqrt(n - 1) + 1 - 1e-6 and tried[n, round(A.side[n], 6)] < 3]
            for _, n in sorted(C)[:round(a.round * a.comp)]:
                jobs.append(("comp", seed, (A.packs[n], A.side[n])))
                seed += 1
        # sources: a packing's distance behind ours, plus a charge for each earlier use
        src = [(behind(n, L) + .5 * used[name] + rng.gumbel(0, .4), name) for name, (n, L) in pool.items()
               if abs(L - round(L)) > 1e-6]
        src += [(.5 * used[f"bank{n}/{A.side[n]:.6f}"] + rng.gumbel(0, .4), n) for n in bank.ns()
                if n >= 60 and abs(bank.side(n) - A.side[n]) < 1e-7 and np.any(np.abs(A.packs[n][:, 2]) > .03)]
        src.sort(key=lambda z: z[0])
        if a.stretch:
            for f in POOL.glob("n*.npy"):
                if f.name not in MATES:
                    P = np.load(f)
                    MATES[f.name] = (P, container_side(P))
            for n in bank.ns():
                MATES[f"bank{n}"] = (bank.get(n), bank.side(n))
        for _, x in src[:round(a.round * a.stretch)]:
            key = x if isinstance(x, str) else f"bank{x}/{A.side[x]:.6f}"
            jobs.append(("stretch", seed, (np.load(POOL / x) if isinstance(x, str) else A.packs[x], key)))
            seed += 1
        while len(jobs) < a.round:
            K = int(rng.choice(a.k))
            eps = round(rng.uniform(*a.eps) if a.eps else rng.uniform(.005, .2) if rng.random() < .85 else rng.uniform(.2, .35), 5)
            near = sorted((abs(k - K) + abs(e - eps) / .02 - .4 * (s + k * e) + rng.exponential(.5), i)
                          for i, (k, e, s, _) in enumerate(arch) if abs(k - K) <= 3 and abs(e - eps) < .06)
            start = [arch[i][3] for _, i in near[:6]] if rng.random() < .7 else []
            lo = math.radians(rng.uniform(12, 24))
            jobs.append(("new", seed, (K, eps, float(rng.choice(FAULT_TOLS)), start, lo, min(.8, lo + math.radians(rng.uniform(6, 18))))))
            seed += 1
        with mp.get_context("fork").Pool(a.workers) as p, open(out, "a") as fh:
            for r in p.imap_unordered(safe, jobs):
                fh.write(json.dumps(r, default=float) + "\n")
                fh.flush()
                learn(json.loads(json.dumps(r, default=float)))
    A = gadget_table(bank, base=A, pool=POOL)
    print(f"{time.time() - t0:.0f}s final {total_score(A.side):.6f}", flush=True)


if __name__ == "__main__":
    main()
