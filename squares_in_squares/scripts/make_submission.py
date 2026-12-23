"""Export a certified submission (closed forms + bank) and check it with the
official metric. This never contacts Kaggle.

    python scripts/make_submission.py [--no-official]
"""
import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).parents[1]
sys.path.insert(0, str(ROOT))
from sis.bank import Bank  # noqa: E402
from sis.constructions import realise, structured_table  # noqa: E402
from sis.score import N_MAX  # noqa: E402
from sis.submission import official_results, write_submission  # noqa: E402
from sis.validate import make_certified  # noqa: E402


def best_packings(bank, own_only=True):
    seeds = {n: bank.get(n) for n in bank.ns() if not own_only or bank.record(n)["origin"] == "own"}
    T = structured_table(N_MAX, {n: bank.side(n) for n in seeds})
    out = {}
    for n in range(1, N_MAX + 1):
        out[n], eps = make_certified(realise(n, T[n][1], seeds))
        if out[n] is None:
            raise RuntimeError(f"n={n}: recipe did not certify")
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
