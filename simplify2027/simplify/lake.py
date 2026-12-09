"""Bronze -> Silver -> Gold data lake for the public / synthetic HR datasets.

Bronze: files exactly as downloaded (hash-pinned in data/bronze/MANIFEST.json).
Silver: typed, de-duplicated, standardised column names, data-quality checked.
Gold:   modelling feature tables (one per use case) + a catalog with lineage.

Nothing here touches a real employer system. All datasets are public Kaggle data,
user-supplied public-derived files (licence unverified), or synthetic.
"""
from __future__ import annotations

import hashlib
import json
import os
import re

import numpy as np
import pandas as pd

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
BRONZE, SILVER, GOLD = (os.path.join(ROOT, z) for z in ("bronze", "silver", "gold"))

DATASETS = {
    "ibm_attrition": dict(
        path="kaggle/ibm_hr_attrition/WA_Fn-UseC_-HR-Employee-Attrition.csv",
        source="https://www.kaggle.com/datasets/pavansubhasht/ibm-hr-analytics-attrition-dataset",
        licence="ODbL / DbCL (as shown on Kaggle page)", kind="public, fictional (IBM data scientists)",
        key="EmployeeNumber", use="attrition classifier (supervised)"),
    "job_change": dict(
        path="kaggle/job_change_ds/aug_train.csv",
        source="https://www.kaggle.com/datasets/arashnic/hr-analytics-job-change-of-data-scientists",
        licence="CC0", kind="public, anonymised", key="enrollee_id", use="mobility / job-change propensity"),
    "hopesb_clean": dict(
        path="kaggle/hopesb_hr/Cleaned_HR_Data_Analysis.csv",
        source="https://www.kaggle.com/datasets/hopesb/hr-analytics-dataset",
        licence="Apache 2.0", kind="public, synthetic", key="Employee ID", use="segmentation, engagement"),
    "hopesb_messy": dict(
        path="kaggle/hopesb_hr/Messy_HR_Dataset_Detailed.csv",
        source="https://www.kaggle.com/datasets/hopesb/hr-analytics-dataset",
        licence="Apache 2.0", kind="public, synthetic", key="Employee ID", use="Workday-like connector; entity resolution"),
    "hr_analytics_deriv": dict(
        path="user_uploads/hr_analytics_ibm_derivative/HR_Analytics.csv",
        source="user upload archive_2.zip (derivative of IBM dataset)", licence="unverified (user-supplied)",
        kind="user-supplied", key="EmpID", use="data-quality demo only (duplicates IBM; not co-trained)"),
    "mfg_termination": dict(
        path="user_uploads/mfg_10yr_termination/MFG10YearTerminationData.csv",
        source="user upload archive_3.zip", licence="unverified (user-supplied)", kind="user-supplied, fictional",
        key="EmployeeID", use="survival analysis (time to termination)"),
}


def _snake(c: str) -> str:
    c = re.sub(r"[^0-9a-zA-Z]+", "_", c.strip().lstrip("﻿"))
    c = re.sub(r"([a-z0-9])([A-Z])", r"\1_\2", c)
    return c.strip("_").lower()


def sha(path: str) -> str:
    return hashlib.sha256(open(path, "rb").read()).hexdigest()


def read_bronze(name: str) -> pd.DataFrame:
    return pd.read_csv(os.path.join(BRONZE, DATASETS[name]["path"]), encoding="utf-8-sig", low_memory=False)


# ----------------------------------------------------------------------------- data quality
def dq_checks(name: str, raw: pd.DataFrame, clean: pd.DataFrame, key: str | None) -> list[dict]:
    out = []

    def chk(rule, passed, detail, severity="warn"):
        out.append(dict(dataset=name, rule=rule, passed=bool(passed), detail=detail, severity=severity))

    chk("non_empty", len(raw) > 0, f"{len(raw):,} raw rows", "error")
    dups = int(raw.duplicated().sum())
    chk("no_exact_duplicates", dups == 0, f"{dups} exact duplicate rows (removed in silver)")
    if key:
        k = _snake(key)
        kd = int(clean[k].duplicated().sum()) if k in clean else -1
        chk("unique_key", kd == 0, f"key `{k}`: {kd} duplicates after de-dup", "error" if kd > 0 and name != "mfg_termination" else "warn")
    nulls = clean.isna().mean()
    worst = nulls.sort_values(ascending=False).head(3)
    chk("null_rate_below_50pct", (nulls < 0.5).all(), "; ".join(f"{c}={v:.0%}" for c, v in worst.items()))
    if "age" in clean:
        a = pd.to_numeric(clean["age"], errors="coerce")
        chk("age_in_range_16_80", a.dropna().between(16, 80).all(), f"min {a.min()}, max {a.max()}")
    for c in clean.columns:
        if not pd.api.types.is_numeric_dtype(clean[c]) and clean[c].astype(str).str.match(r"^\s|.*\s$").mean() > 0.05:
            chk(f"trimmed_{c}", False, "leading/trailing whitespace found (trimmed in silver)")
            break
    return out


def _clean(name: str, df: pd.DataFrame) -> pd.DataFrame:
    df = df.drop_duplicates().copy()
    df.columns = [_snake(c) for c in df.columns]
    df = df.loc[:, ~df.columns.str.startswith("unnamed")]
    for c in df.columns:
        if not pd.api.types.is_numeric_dtype(df[c]) and not pd.api.types.is_datetime64_any_dtype(df[c]):
            df[c] = df[c].astype(str).str.strip().replace({"nan": np.nan, "": np.nan})
    if name == "ibm_attrition":
        df["attrition"] = (df["attrition"] == "Yes").astype(int)
        df = df.drop(columns=["employee_count", "over18", "standard_hours"])
    if name == "hr_analytics_deriv":
        df["attrition"] = (df["attrition"] == "Yes").astype(int)
        df = df.drop_duplicates(subset=["emp_id"])
    if name == "job_change":
        df["target"] = df["target"].astype(int)
    if name == "mfg_termination":
        for c in ("recorddate_key", "birthdate_key", "orighiredate_key", "terminationdate_key"):
            df[c] = pd.to_datetime(df[c], errors="coerce", format="mixed")
    if name in ("hopesb_clean", "hopesb_messy"):
        if "employee_id" in df:
            df = df.drop_duplicates(subset=["employee_id"])
    return df


def build(force: bool = False) -> dict:
    """Materialise silver + gold; return the catalog (lineage, hashes, DQ)."""
    os.makedirs(SILVER, exist_ok=True)
    os.makedirs(GOLD, exist_ok=True)
    cat_path = os.path.join(GOLD, "catalog.json")
    if os.path.exists(cat_path) and not force:
        return json.load(open(cat_path))
    catalog, dq = [], []
    for name, meta in DATASETS.items():
        bp = os.path.join(BRONZE, meta["path"])
        if not os.path.exists(bp):
            catalog.append(dict(name=name, status="MISSING", **meta))
            continue
        raw = read_bronze(name)
        clean = _clean(name, raw)
        dq += dq_checks(name, raw, clean, meta.get("key"))
        sp = os.path.join(SILVER, f"{name}.parquet")
        clean.to_parquet(sp, index=False)
        catalog.append(dict(name=name, status="OK", bronze=meta["path"], bronze_sha256=sha(bp), rows_bronze=len(raw),
                            rows_silver=len(clean), columns=list(clean.columns), silver=os.path.relpath(sp, ROOT),
                            **{k: v for k, v in meta.items() if k != "path"}))
    # gold feature tables
    g = gold_tables()
    for gname, gdf in g.items():
        gdf.to_parquet(os.path.join(GOLD, f"{gname}.parquet"), index=False)
        catalog.append(dict(name=gname, status="OK", layer="gold", rows_silver=len(gdf), columns=list(gdf.columns),
                            lineage=GOLD_LINEAGE[gname], kind="derived"))
    drift = psi_report()
    out = dict(catalog=catalog, dq=dq, drift=drift)
    json.dump(out, open(cat_path, "w"), indent=1, default=str)
    return out


def silver(name: str) -> pd.DataFrame:
    p = os.path.join(SILVER, f"{name}.parquet")
    if not os.path.exists(p):
        build(force=True)
    return pd.read_parquet(p)


GOLD_LINEAGE = {
    "feat_attrition": "silver.ibm_attrition -> one-hot categoricals, tenure ratios",
    "feat_survival": "silver.mfg_termination -> one row per employee: duration (years), event (voluntary exit)",
    "feat_segments": "silver.hopesb_clean -> numeric engagement/satisfaction/rating/age/tenure",
}


def gold_tables() -> dict[str, pd.DataFrame]:
    out = {}
    ibm = silver("ibm_attrition")
    f = ibm.copy()
    f["tenure_ratio"] = f["years_at_company"] / f["total_working_years"].clip(lower=1)
    f["promo_gap"] = f["years_since_last_promotion"] / f["years_at_company"].clip(lower=1)
    out["feat_attrition"] = f
    m = silver("mfg_termination")
    last = m.sort_values("status_year").groupby("employee_id").tail(1).copy()
    end = pd.Timestamp("2015-12-31")
    term = last["terminationdate_key"].where(last["terminationdate_key"].dt.year > 1901)
    stop = term.fillna(end)
    last["duration_years"] = ((stop - last["orighiredate_key"]).dt.days / 365.25).clip(lower=0.01)
    last["event_voluntary"] = (last["termtype_desc"] == "Voluntary").astype(int)
    last["event_any"] = (last["status"] == "TERMINATED").astype(int)
    out["feat_survival"] = last[["employee_id", "department_name", "business_unit", "gender_short", "age",
                                 "duration_years", "event_voluntary", "event_any", "termreason_desc"]]
    h = silver("hopesb_clean")
    s = h.copy()
    s["start_date"] = pd.to_datetime(s["start_date"], format="%d-%b-%y", errors="coerce")
    s["tenure_years"] = (pd.Timestamp("2024-01-01") - s["start_date"]).dt.days / 365.25
    keep = ["employee_id", "business_unit", "department_type", "engagement_score", "satisfaction_score",
            "work_life_balance_score", "current_employee_rating", "age", "tenure_years", "training_cost", "employee_status"]
    out["feat_segments"] = s[[c for c in keep if c in s]].dropna()
    return out


def psi(a: pd.Series, b: pd.Series, bins: int = 10) -> float:
    q = np.unique(np.quantile(a.dropna(), np.linspace(0, 1, bins + 1)))
    pa = np.histogram(a.dropna(), q)[0] / max(1, a.notna().sum()) + 1e-6
    pb = np.histogram(b.dropna(), q)[0] / max(1, b.notna().sum()) + 1e-6
    return float(np.sum((pa - pb) * np.log(pa / pb)))


def psi_report() -> list[dict]:
    """Drift between IBM (training) and the user-supplied derivative, as a demonstration of monitoring."""
    a, b = silver("ibm_attrition"), silver("hr_analytics_deriv")
    rows = []
    for c in ("age", "monthly_income", "years_at_company", "distance_from_home"):
        v = psi(a[c], b[c])
        rows.append(dict(feature=c, psi=round(v, 4), band="stable" if v < 0.1 else "moderate" if v < 0.25 else "shift",
                         reference="ibm_attrition", comparison="hr_analytics_deriv"))
    return rows
