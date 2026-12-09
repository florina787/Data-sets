"""Command line: python -m simplify.cli {calibrate|export|train|benchmark|all}

Every output is reproducible: seed 2027 for the org and ML, seed 7 for Monte Carlo.
"""
from __future__ import annotations

import json
import os
import sys
import time

import numpy as np
import pandas as pd

from . import baseline as B, orgmetrics as O, service as S

OUT = S.EXPORT


def calibrate() -> pd.DataFrame:
    """Compare the synthetic current state (layers and spans DERIVED from manager_id) with the targets."""
    b = B.load()
    d = O.derive(b["df"][["employee_id", "manager_id", "unit"]].copy()).merge(
        b["df"][["employee_id", "total_comp_usd", "is_officer", "gender", "age", "tenure_years", "country"]], on="employee_id")
    m = d[d.is_manager]
    spans = m.direct_reports
    ics = d[~d.is_manager]
    rows = [
        ("Headcount", 194369, len(d), "F01 (Researched)", 0),
        ("Managers as share of employees", 0.158, d.is_manager.mean(), "Case fact sheet (Given)", 0.002),
        ("Span 1-3 share of managers", 0.34, spans.between(1, 3).mean(), "Given", 0.005),
        ("Span 4-7 share", 0.37, spans.between(4, 7).mean(), "Given", 0.005),
        ("Span 8-14 share", 0.22, spans.between(8, 14).mean(), "Given", 0.005),
        ("Span 15+ share", 0.07, (spans >= 15).mean(), "Given", 0.005),
        ("Median layer", 8, d.layer.median(), "Given", 0),
        ("Maximum layer", 16, d.layer.max(), "Given", 0),
        ("Share at layer 10+", 0.23, (d.layer >= 10).mean(), "Given", 0.002),
        ("Share below layer 7 (layer > 7)", 0.69, (d.layer > 7).mean(), "Given", 0.002),
        ("VP+ officers share", 0.29, d.is_officer.mean(), "Given", 0.002),
        ("Officers who manage", 0.44, (d.is_officer & d.is_manager).sum() / d.is_officer.sum(), "Given", 0.03),
        ("Median employee pay ($)", 82044, d.total_comp_usd.median(), "F14 (Researched)", 1),
        ("Manager mean pay / median (excl. CEO)", 2.1, m[m.manager_id != ""].total_comp_usd.mean() / 82044, "Given", 0.01),
        ("Women among managers", 0.44, (m.gender == "F").mean(), "Given", 0.01),
        ("Manager median age", 46, m.age.median(), "Given", 1),
        ("IC median age", 38, ics.age.median(), "Given", 1),
        ("Manager median tenure", 11, m.tenure_years.median(), "Given", 1),
        ("IC median tenure", 5, ics.tenure_years.median(), "Given", 1),
    ]
    out = pd.DataFrame(rows, columns=["metric", "target", "simulated", "source", "tolerance"])
    out["abs_gap"] = (out.simulated.astype(float) - out.target.astype(float)).abs()
    out["within_tolerance"] = out.abs_gap <= out.tolerance + 1e-9
    out["derived_from_reporting_lines"] = out.metric.str.contains("Span|layer|Managers as|manage", case=False)
    os.makedirs(OUT, exist_ok=True)
    out.round(4).to_csv(os.path.join(OUT, "calibration_table.csv"), index=False)
    return out


def main(argv: list[str]) -> None:
    cmd = argv[1] if len(argv) > 1 else "all"
    t0 = time.time()
    if cmd in ("calibrate", "all"):
        print(calibrate().to_string(index=False))
    if cmd in ("export", "all"):
        print(json.dumps(S.export_csvs(), indent=1))
    if cmd in ("train", "all"):
        from . import ml
        r = ml.train_all()
        print("models:", [(x["model"], x["status"]) for x in r["registry"]])
    if cmd == "reset-demo":
        from . import changes
        changes.reset_demo()
        print("demo change history cleared; V0 recreated")
    if cmd in ("benchmark", "all"):
        from . import benchmark
        benchmark.main()
    print(f"done in {time.time() - t0:.1f}s")


if __name__ == "__main__":
    main(sys.argv)
