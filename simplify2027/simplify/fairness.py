"""Adverse-impact SCREENING (not a legal conclusion).

For each characteristic we compare the rate of the favourable outcome
(retained in role / not exited) between groups:
   impact_ratio = lowest group's retention rate / highest group's retention rate
   flag if impact_ratio < 0.8 (29 CFR 1607.4(D), fact F24)
       or the difference is statistically significant (Fisher exact p < 0.05)
Age is tested 40+ vs under 40 (ADEA protects 40+). Race uses the only
categories the 10-K publishes (F04), US employees only.
Protected characteristics are never inputs to selection (design.select_keepers).
"""
from __future__ import annotations
import numpy as np
import pandas as pd
from scipy.stats import fisher_exact


def screen(pool: pd.DataFrame, adverse: pd.Series, label: str) -> list[dict]:
    out = []
    tests = [("Gender", pool.gender.map({"F": "Women", "M": "Men"})),
             ("Age", np.where(pool.age_40_plus, "40 and over", "Under 40")),
             ("US race/ethnicity (10-K categories)", pool.us_race_group.replace({"": np.nan, "Not declared": np.nan}))]
    for name, grp in tests:
        g = pd.Series(grp, index=pool.index)
        valid = g.notna()
        t = pd.DataFrame({"g": g[valid], "adv": adverse[valid]})
        if t.g.nunique() < 2:
            continue
        rates = t.groupby("g").adv.agg(["size", "sum"])
        rates["adverse_rate"] = rates["sum"] / rates["size"]
        rates["retention_rate"] = 1 - rates.adverse_rate
        hi, lo = rates.retention_rate.idxmax(), rates.retention_rate.idxmin()
        ir = rates.retention_rate.min() / rates.retention_rate.max()
        a = rates.loc[[lo, hi]]
        table = [[int(a.loc[lo, "sum"]), int(a.loc[lo, "size"] - a.loc[lo, "sum"])],
                 [int(a.loc[hi, "sum"]), int(a.loc[hi, "size"] - a.loc[hi, "sum"])]]
        p = float(fisher_exact(table)[1]) if min(map(sum, table)) > 0 else 1.0
        sel_ratio = (rates.adverse_rate.max() / rates.adverse_rate.min()) if rates.adverse_rate.min() > 0 else np.inf
        out.append(dict(population=label, characteristic=name,
                        groups={k: dict(n=int(v["size"]), adverse=int(v["sum"]), adverse_rate=round(float(v.adverse_rate), 4))
                                for k, v in rates.iterrows()},
                        disadvantaged_group=lo, impact_ratio=round(float(ir), 4),
                        adverse_rate_ratio=round(float(sel_ratio), 3), fisher_p=round(p, 4),
                        flag_four_fifths=bool(ir < 0.8), flag_significant=bool(p < 0.05 and sel_ratio > 1.1),
                        note="Screening flag for counsel review, not a legal finding."))
    return out
