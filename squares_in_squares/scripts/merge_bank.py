"""Bring results from another machine into the bank.

    python scripts/merge_bank.py DIR [DIR ...]

DIR holds the ``results`` tree of a run made with this code. Every packing goes
through ``Bank.offer``, so it is certified again here before it counts; logs and
pool files are copied under names that are not taken yet.
"""
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).parents[1]
sys.path.insert(0, str(ROOT))
import numpy as np  # noqa: E402

from sis.bank import Bank  # noqa: E402

bank = Bank(ROOT / "results" / "bank")
for d in map(Path, sys.argv[1:]):
    if not any((d / "bank").glob("n*.json")):
        raise SystemExit(f"{d}: no packings there")
    better = 0
    for f in sorted((d / "bank").glob("n*.json")):
        r = json.loads(f.read_text())
        if r["origin"] != "own":
            raise SystemExit(f"{f}: origin {r['origin']}")
        if r["L"] < bank.side(r["n"]) - 1e-9:
            better += bank.offer(np.array(r["squares"], float), **r["provenance"]) is not None
    logs = 0
    for f in (x for x in d.glob("*.jsonl") if x.name != "archive.jsonl"):
        t = ROOT / "results" / f.name
        if not t.exists() or t.stat().st_size < f.stat().st_size and f.read_bytes().startswith(t.read_bytes()):
            shutil.copy(f, t)
            logs += 1
    pool = ROOT / "results" / "pool"
    pool.mkdir(exist_ok=True)
    for f in (d / "pool").glob("n*.npy"):
        if not (pool / f.name).exists():
            shutil.copy(f, pool / f.name)
    print(f"{d}: {better} packings improved, {logs} logs")
