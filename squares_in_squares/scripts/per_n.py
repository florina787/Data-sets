"""Per-puzzle table of an exported submission: side, score, source, certificate.

    python scripts/per_n.py results/submission.csv [--known sides.csv]

--known: optional CSV (n,L) of published sides, for the gap column only.
"""
import argparse
import csv
import math
import sys
from pathlib import Path

ROOT = Path(__file__).parents[1]
sys.path.insert(0, str(ROOT))
import pandas as pd  # noqa: E402

from sis.bank import Bank  # noqa: E402
from sis.geometry import container_side  # noqa: E402
from sis.score import puzzle_score  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("submission")
ap.add_argument("--known")
ap.add_argument("--out", default=ROOT / "results" / "per_n.csv")
a = ap.parse_args()
known = {int(r["n"]): float(r["L"]) for r in csv.DictReader(open(a.known))} if a.known else {}
bank = Bank(ROOT / "results" / "bank")
rows = []
for n, g in pd.read_csv(a.submission).groupby("n"):
    P = g[["x", "y", "angle"]].to_numpy()
    L, k = container_side(P), math.isqrt(n - 1) + 1
    rec = bank.record(n) if n in bank.ns() and abs(bank.side(n) - L) < 1e-6 else {}
    rows.append(dict(n=n, side=round(L, 12), score=round(puzzle_score(n, L), 9), grid_score=round(puzzle_score(n, k), 9),
                     source=rec.get("algorithm", "grid" if L > k - 1e-9 else "composition"), seed=rec.get("seed", ""),
                     tilted=int((abs(P[:, 2]) > 1e-3).sum()),
                     gap_to_known=round(puzzle_score(n, L) - puzzle_score(n, known[n]), 9) if n in known else ""))
with open(a.out, "w", newline="") as f:
    w = csv.DictWriter(f, rows[0])
    w.writeheader()
    w.writerows(rows)
d = pd.DataFrame(rows)
print("total", d.score.sum())
print(d.groupby("source").agg(puzzles=("n", "size"), score=("score", "sum")))
if known:
    d["range"] = pd.cut(d.n, [0, 50, 120, 300, 500, 750, 1000])
    print(d.groupby("range", observed=True)[["score", "gap_to_known"]].sum())
    print("30 largest gaps:", d.sort_values("gap_to_known", ascending=False).head(30).n.tolist())
