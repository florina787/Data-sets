"""Baseline (current state) loader with a parquet cache.

The baseline is a pure function of (headcount, seed, parameter version):
the same inputs always give the same 194,369 rows.
"""
from __future__ import annotations
import hashlib, json, os
from functools import lru_cache
import numpy as np
import pandas as pd
from . import generate as G, orgmetrics as O, assumptions as A

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
GOLD = os.path.join(DATA, "gold")


def baseline_id(headcount: int, seed: int) -> str:
    raw = json.dumps(dict(hc=headcount, seed=seed, pv=A.PARAM_VERSION), sort_keys=True)
    return "BL-" + hashlib.sha256(raw.encode()).hexdigest()[:10]


@lru_cache(maxsize=4)
def load(headcount: int | None = None, seed: int = 2027) -> dict:
    headcount = headcount or A.get("R-HC")
    bid = baseline_id(headcount, seed)
    os.makedirs(GOLD, exist_ok=True)
    path = os.path.join(GOLD, f"org_current_{bid}.parquet")
    cpath = os.path.join(GOLD, f"contingent_{bid}.parquet")
    if os.path.exists(path):
        df = pd.read_parquet(path)
        cont = pd.read_parquet(cpath)
    else:
        tree = G.build_tree(headcount, seed)
        df = O.derive(G.attributes(tree, seed))
        assert (df.layer.to_numpy() == tree["layer_built"]).all()
        cont = G.contingent_workers(df, seed)
        df.to_parquet(path, index=False)
        cont.to_parquet(cpath, index=False)
    return dict(id=bid, df=df, contingent=cont, headcount=headcount, seed=seed)


def unit_stats(df: pd.DataFrame) -> pd.DataFrame:
    """Per-unit inputs to the optimiser (in-scope units only, CEO excluded)."""
    x = df[(df.unit != "CEO")]
    g = x.groupby("unit")
    m = x[x.is_manager].groupby("unit")
    t = pd.DataFrame({"H": g.size(), "M0": m.size(), "mgr_cost": m.loaded_cost_usd.sum(),
                      "ic_cost_avg": x[~x.is_manager].groupby("unit").loaded_cost_usd.mean(),
                      "max_layer0": g.layer.max()})
    t["c"] = t.mgr_cost / t.M0
    t["in_scope"] = t.index != "AUDIT"
    return t.loc[[u for u in A.UNIT_KEYS if u in t.index]]
