"""CSV export with independent validation, and the bridge to the official metric."""
import csv
import importlib.util
import os
from pathlib import Path

from .score import total_score
from .validate import as_kaggle_reads, certify_submission, exact_side, to_strings

HEADER = ["id", "n", "square_id", "x", "y", "angle"]


def write_submission(path, packings):
    """packings: {n: array}. Any subset of 1..1000. Refuses uncertified ones."""
    rows, sides, k = [], {}, 0
    for n in sorted(packings):
        if not (isinstance(n, int) and 1 <= n <= 1000):
            raise ValueError(f"invalid puzzle id {n!r}")
        P = packings[n]
        if len(P) != n:
            raise ValueError(f"n={n}: packing has {len(P)} squares")
        text = to_strings(P)
        ok, why = certify_submission(text)
        if not ok:
            raise ValueError(f"n={n}: not certified ({why})")
        sides[n] = float(exact_side(as_kaggle_reads(text)))
        for sid, r in enumerate(text):
            rows.append([k, n, sid, *r])
            k += 1
    with open(path, "w", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(HEADER)
        w.writerows(rows)
    return total_score(sides)


def load_official_metric(path=None):
    """Import the official metric source fetched by scripts/fetch_metric.py."""
    path = Path(path or os.environ.get("SIS_METRIC", Path(__file__).parents[1] / "external" / "metric.py"))
    if not path.exists():
        return None
    spec = importlib.util.spec_from_file_location("official_metric", path)
    mod = importlib.util.module_from_spec(spec)
    import sys
    sys.modules["official_metric"] = mod  # dataclasses and Pool need it importable
    spec.loader.exec_module(mod)
    return mod


def official_results(csv_path, metric=None):
    """(total, {n: (score, L_text, reason)}) from the official code.

    The file is read with pandas defaults first, as Kaggle does: that parser
    is not round-trip exact, so contacts must survive it.
    """
    import pandas as pd
    metric = metric or load_official_metric()
    sub = pd.read_csv(csv_path).drop(columns=["id"])
    puzzles = metric._parse_submission_csv(sub.to_csv(index=False))
    total, res = metric._evaluate_puzzles_parallel(puzzles, set(range(1, 1001)))
    return total, {n: (s, L, why) for n, s, L, why in res}
