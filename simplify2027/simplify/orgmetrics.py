"""Organisation metrics derived ONLY from reporting lines (employee_id -> manager_id).

layer(e)          = 1 + number of managers above e  (CEO = 1), by walking parents
direct_reports(m) = number of rows whose manager_id == m
manager           = direct_reports >= 1
average span      = total direct reports / number of managers  (= (N-1)/M in a tree)
"""
from __future__ import annotations
import numpy as np
import pandas as pd
import networkx as nx


def derive(df: pd.DataFrame) -> pd.DataFrame:
    """Return df with layer, direct_reports, is_manager recomputed from manager_id."""
    ids = df["employee_id"].to_numpy()
    pos = pd.Series(np.arange(len(ids)), index=ids)
    mgr = df["manager_id"].fillna("").to_numpy()
    parent = np.full(len(ids), -1, int)
    has = mgr != ""
    parent[has] = pos.reindex(mgr[has]).to_numpy()
    if (parent[has] < 0).any() or np.isnan(pos.reindex(mgr[has]).to_numpy().astype(float)).any():
        raise ValueError("manager_id refers to an unknown employee")
    roots = np.where(parent < 0)[0]
    if len(roots) != 1:
        raise ValueError(f"expected exactly one root (CEO), found {len(roots)}")
    # Walk every employee up one manager per pass (vectorised); the number of
    # passes before reaching the CEO is the layer. 200 passes = cycle guard.
    layer = np.ones(len(ids), int)
    cur = parent.copy()
    for _ in range(200):
        live = cur >= 0
        if not live.any():
            break
        layer[live] += 1
        cur[live] = parent[cur[live]]
    else:
        raise ValueError("cycle detected in reporting lines")
    out = df.copy()
    out["layer"] = layer
    nrep = np.bincount(parent[parent >= 0], minlength=len(ids))
    out["direct_reports"] = nrep
    out["is_manager"] = nrep > 0
    return out


def validate_graph(df: pd.DataFrame) -> dict:
    """NetworkX check that reporting lines form a single rooted tree."""
    g = nx.DiGraph()
    g.add_nodes_from(df.employee_id)
    e = df[df.manager_id.fillna("") != ""]
    g.add_edges_from(zip(e.manager_id, e.employee_id))
    return dict(nodes=g.number_of_nodes(), edges=g.number_of_edges(),
                is_tree=nx.is_arborescence(g), weakly_connected=nx.is_weakly_connected(g))


SPAN_BUCKETS = [("1-3", 1, 3), ("4-7", 4, 7), ("8-14", 8, 14), ("15+", 15, 10 ** 9)]


def summary(d: pd.DataFrame, scope: pd.Series | None = None) -> dict:
    """Headline structure metrics. `scope` optionally restricts the population."""
    x = d if scope is None else d[scope]
    m = x[x.is_manager]
    n = len(x)
    spans = m.direct_reports.to_numpy()
    out = dict(
        employees=n, managers=int(len(m)), manager_share=len(m) / n if n else 0,
        avg_span=float(spans.mean()) if len(spans) else 0.0,
        median_layer=float(np.median(x.layer)), max_layer=int(x.layer.max()),
        share_gt7=float((x.layer > 7).mean()), share_ge10=float((x.layer >= 10).mean()),
        employees_below_7=int((x.layer > 7).sum()),
        span_buckets={b: float(((spans >= lo) & (spans <= hi)).mean()) for b, lo, hi in SPAN_BUCKETS},
        managers_below_6=int((spans < 6).sum()),
    )
    return out


def by_unit(d: pd.DataFrame) -> pd.DataFrame:
    g = d.groupby("unit")
    t = pd.DataFrame({
        "employees": g.size(),
        "managers": g.is_manager.sum(),
        "max_layer": g.layer.max(),
        "median_layer": g.layer.median(),
        "below_layer_7": g.layer.apply(lambda s: int((s > 7).sum())),
    })
    mg = d[d.is_manager].groupby("unit")
    t["avg_span"] = mg.direct_reports.mean()
    t["managers_span_lt6"] = mg.direct_reports.apply(lambda s: int((s < 6).sum()))
    t["manager_cost_usd"] = mg.loaded_cost_usd.sum() if "loaded_cost_usd" in d else np.nan
    return t.fillna(0)


def layer_distribution(d: pd.DataFrame) -> pd.Series:
    return d.layer.value_counts().sort_index()
