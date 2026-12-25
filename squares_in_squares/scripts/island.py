"""Set up an independent search that starts from a random part of the bank.

    python scripts/island.py DIR SEED [SHARE]
    python DIR/scripts/hunt.py --name NAME --stretch .95 --refine .05 ...
    python scripts/merge_bank.py DIR/results

DIR gets a copy of the code, SHARE (default .35) of the banked packings and the sides
of results/submission.csv as floor, so that only sizes beaten there count as a gain.
"""
import csv
import json
import shutil
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).parents[1]
sys.path.insert(0, str(ROOT))
import numpy as np  # noqa: E402

from sis.validate import exact_side  # noqa: E402

d, rng = Path(sys.argv[1]), np.random.default_rng(int(sys.argv[2]))
share = float(sys.argv[3]) if len(sys.argv) > 3 else .35
if d.exists():
    raise SystemExit(f"{d} exists")
for x in ("sis", "scripts"):
    shutil.copytree(ROOT / x, d / x, ignore=shutil.ignore_patterns("__pycache__"))
for x in ("bank", "pool"):
    (d / "results" / x).mkdir(parents=True)
files = sorted((ROOT / "results" / "bank").glob("n*.json"))
part = [f for f in files if rng.random() < share]
for f in part:
    shutil.copy(f, d / "results" / "bank")
rows = defaultdict(list)
with open(ROOT / "results" / "submission.csv") as f:
    for r in csv.DictReader(f):
        rows[int(r["n"])].append((r["x"], r["y"], r["angle"]))
(d / "results" / "floor.json").write_text(json.dumps([float(exact_side(rows[n])) for n in range(1, 1001)]))
print(f"{len(part)} of {len(files)} packings")
