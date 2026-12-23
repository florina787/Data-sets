"""Tables from results/*.jsonl and the bank.

    python scripts/report.py bench50 [--records records.csv]

records.csv (optional, columns n,L) holds published record sides. They are only
compared against here; no search ever reads them.
"""
import argparse
import csv
import json
import statistics as st
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).parents[1]
sys.path.insert(0, str(ROOT))
from sis.bank import Bank  # noqa: E402
from sis.constructions import structured_table  # noqa: E402
from sis.score import default_score, grid_side, puzzle_score  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("name")
ap.add_argument("--records")
a = ap.parse_args()
rec = {int(r["n"]): float(r["L"]) for r in csv.DictReader(open(a.records))} if a.records else {}
runs = [json.loads(x) for x in open(ROOT / "results" / f"{a.name}.jsonl")]
by = defaultdict(list)
for r in runs:
    by[r["algorithm"], r["n"]].append(r["L"])
algos = sorted({k[0] for k in by})
ns = sorted({k[1] for k in by})
print(f"{len(runs)} runs, {sum(r['certified'] for r in runs)} certified\n")
print("Best side over seeds (median in brackets)\n")
print("| n | grid | " + " | ".join(algos) + " | record |")
print("|" + "---|" * (len(algos) + 3))
for n in ns:
    best = min(min(by[g, n]) for g in algos if (g, n) in by)
    cells = []
    for g in algos:
        v = by.get((g, n))
        if not v:
            cells.append("")
            continue
        t = f"{min(v):.4f} ({st.median(v):.4f})"
        cells.append(f"**{t}**" if min(v) < best + 1e-7 else t)
    print(f"| {n} | {grid_side(n)} | " + " | ".join(cells) + f" | {rec.get(n, float('nan')):.4f} |")
print("\nPer strategy over these puzzles\n\n| strategy | sum of median scores | sum of best scores | puzzles where best run ties the overall best | runs reaching record (1e-7) |\n|---|---|---|---|---|")
for g in sorted(algos, key=lambda g: sum(puzzle_score(n, st.median(by[g, n])) for n in ns if (g, n) in by)):
    have = [n for n in ns if (g, n) in by]
    med = sum(puzzle_score(n, st.median(by[g, n])) for n in have)
    bst = sum(puzzle_score(n, min(by[g, n])) for n in have)
    ties = sum(min(by[g, n]) < min(min(by[h, n]) for h in algos if (h, n) in by) + 1e-7 for n in have)
    hit = sum(L < rec.get(n, 0) + 1e-7 for n in have for L in by[g, n])
    print(f"| {g} | {med:.5f} | {bst:.5f} | {ties}/{len(have)} | {hit}/{sum(len(by[g, n]) for n in have)} |")

bank = Bank(ROOT / "results" / "bank")
T = structured_table(1000)
S = structured_table(1000, {n: bank.side(n) for n in bank.ns()})
print("\nScore by range\n\n| range | grid | closed forms | + bank | record |\n|---|---|---|---|---|")
for lo, hi in ((1, 50), (51, 300), (301, 1000), (1, 1000)):
    R = range(lo, hi + 1)
    r = sum(puzzle_score(n, rec[n]) for n in R) if rec else float("nan")
    print(f"| {lo}-{hi} | {sum(map(default_score, R)):.4f} | {sum(puzzle_score(n, T[n][0]) for n in R):.4f} | "
          f"{sum(puzzle_score(n, S[n][0]) for n in R):.4f} | {r:.4f} |")
print("\nbank audit:", bank.audit() or "all packings re-certified")
if rec:
    print("bank vs record:", {n: round(bank.side(n) - rec[n], 9) for n in bank.ns() if n in ns})
