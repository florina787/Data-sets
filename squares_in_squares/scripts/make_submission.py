"""Export a certified submission (closed forms + bank) and check it with the
official metric. This never contacts Kaggle.

    python scripts/make_submission.py [--no-official]
"""
import argparse
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

ROOT = Path(__file__).parents[1]
sys.path.insert(0, str(ROOT))
from sis.bank import Bank  # noqa: E402
from sis.gadgets import gadget_table  # noqa: E402
from sis.score import N_MAX  # noqa: E402
from sis.submission import official_results, write_submission  # noqa: E402
from sis.validate import make_certified  # noqa: E402


def _build(job):
    n, P = job
    return n, make_certified(P, max_dilation=5e-9)[0]


def best_packings(bank, own_only=True):
    """Best composition of closed forms and banked packings, certified, for every n."""
    if own_only:
        other = [n for n in bank.ns() if bank.record(n)["origin"] != "own"]
        if other:
            raise RuntimeError(f"bank holds packings of other origin: {other}")
    T = gadget_table(bank)
    with ProcessPoolExecutor() as ex:
        out = dict(ex.map(_build, [(n, T.packs[n]) for n in range(N_MAX, 0, -1)], chunksize=4))
    bad = [n for n in out if out[n] is None]
    if bad:
        raise RuntimeError(f"packings did not certify: {bad}")
    return out


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=ROOT / "results" / "submission.csv")
    ap.add_argument("--no-official", action="store_true")
    a = ap.parse_args()
    ours = write_submission(a.out, best_packings(Bank(ROOT / "results" / "bank")))
    print(f"local score    {ours:.12f}")
    if not a.no_official:
        theirs, res = official_results(a.out)
        bad = {n: r[2] for n, r in res.items() if r[2] != "ok"}
        print(f"official score {theirs:.12f}  rejected puzzles: {len(bad)} {dict(list(bad.items())[:5])}")
        sys.exit(1 if bad or abs(ours - theirs) > 1e-9 else 0)
