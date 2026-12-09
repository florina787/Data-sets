"""ML factory: trained on public / synthetic datasets only (see lake.DATASETS).

Use cases
  ATT  attrition classifier (IBM)        LR / RF / LightGBM, stratified 5-fold CV, calibration, SHAP (pred_contrib)
  SEG  workforce segmentation (hopesb)   KMeans / Agglomerative / GMM, silhouette
  SURV time-to-exit (MFG 10-year)        Kaplan-Meier + discrete-time logistic hazard
  MOB  job-change propensity (arashnic)  LightGBM, CV AUC

How it is used in the decision engine
  The models are *population-level* evidence (e.g. the attrition uplift after restructuring, the shape of
  the survival curve). They never score real employees and are never used to pick who leaves:
  design.select_keepers uses no protected attribute and no model score. The model registry has an
  approval gate; a model that fails evaluation is recorded as REJECTED and is not promoted.
"""
from __future__ import annotations

import json
import os
import time
import warnings

import numpy as np
import pandas as pd
from sklearn.calibration import calibration_curve
from sklearn.cluster import AgglomerativeClustering, KMeans
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss, roc_auc_score, silhouette_score
from sklearn.mixture import GaussianMixture
from sklearn.model_selection import StratifiedKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from . import lake

warnings.filterwarnings("ignore")
SEED = 2027
MODELS = os.path.join(lake.ROOT, "models")
REGISTRY = os.path.join(MODELS, "registry.json")

GATE = dict(min_auc=0.75, max_ece=0.08, min_impact_ratio=0.80)


def _ece(y, p, bins=10):
    q = np.clip((p * bins).astype(int), 0, bins - 1)
    return float(sum(abs(y[q == b].mean() - p[q == b].mean()) * (q == b).mean() for b in range(bins) if (q == b).any()))


def _prep(num, cat):
    return ColumnTransformer([("n", StandardScaler(), num), ("c", OneHotEncoder(handle_unknown="ignore"), cat)])


# ----------------------------------------------------------------------------- attrition
ATT_DROP = ["attrition", "employee_number"]


def attrition(n_splits: int = 5) -> dict:
    import lightgbm as lgb
    df = pd.read_parquet(os.path.join(lake.GOLD, "feat_attrition.parquet"))
    y = df["attrition"].values
    X = df.drop(columns=ATT_DROP)
    # protected attributes are excluded from features; kept aside only for the fairness screen
    protected = X[["gender", "age", "marital_status"]].copy()
    X = X.drop(columns=["gender", "marital_status"])  # age kept? -> no: excluded too
    X = X.drop(columns=["age"])
    cat = [c for c in X.columns if not pd.api.types.is_numeric_dtype(X[c])]
    num = [c for c in X.columns if c not in cat]
    skf = StratifiedKFold(n_splits, shuffle=True, random_state=SEED)
    cands = {
        "logistic_regression": lambda: Pipeline([("p", _prep(num, cat)), ("m", LogisticRegression(max_iter=2000, C=0.5))]),
        "random_forest": lambda: Pipeline([("p", _prep(num, cat)), ("m", RandomForestClassifier(400, min_samples_leaf=3, random_state=SEED, n_jobs=-1))]),
        "lightgbm": lambda: Pipeline([("p", _prep(num, cat)), ("m", lgb.LGBMClassifier(n_estimators=300, learning_rate=0.03, num_leaves=15,
                                                                                       min_child_samples=20, subsample=0.8, subsample_freq=1,
                                                                                       colsample_bytree=0.8, random_state=SEED, verbose=-1))]),
    }
    results = {}
    for name, mk in cands.items():
        oof = np.zeros(len(y))
        aucs = []
        for tr, te in skf.split(X, y):
            m = mk().fit(X.iloc[tr], y[tr])
            oof[te] = m.predict_proba(X.iloc[te])[:, 1]
            aucs.append(roc_auc_score(y[te], oof[te]))
        frac, mean = calibration_curve(y, oof, n_bins=10, strategy="quantile")
        # fairness on OOF "flagged high risk" (top 20%) -- would the flag fall disproportionately on a group?
        flag = oof >= np.quantile(oof, 0.8)
        fair = []
        for col, grp in (("gender", protected["gender"]), ("age_40_plus", np.where(protected["age"] >= 40, "40+", "<40"))):
            g = pd.Series(grp)
            rates = pd.Series(flag).groupby(g.values).mean()
            fair.append(dict(attribute=col, flag_rates={k: round(float(v), 3) for k, v in rates.items()},
                             impact_ratio=round(float(rates.min() / rates.max()), 3) if rates.max() > 0 else 1.0))
        results[name] = dict(cv_auc_mean=round(float(np.mean(aucs)), 4), cv_auc_sd=round(float(np.std(aucs)), 4),
                             brier=round(float(brier_score_loss(y, oof)), 4), ece=round(_ece(y, oof), 4),
                             calibration=dict(pred=[round(float(v), 3) for v in mean], obs=[round(float(v), 3) for v in frac]),
                             fairness=fair, base_rate=round(float(y.mean()), 4))
    # SHAP-style attributions from LightGBM pred_contrib (exact TreeSHAP), fitted on all data
    best = max(results, key=lambda k: results[k]["cv_auc_mean"])
    lgbm = cands["lightgbm"]().fit(X, y)
    Xt = lgbm.named_steps["p"].transform(X)
    contrib = lgbm.named_steps["m"].booster_.predict(Xt.toarray() if hasattr(Xt, "toarray") else Xt, pred_contrib=True)
    names = list(lgbm.named_steps["p"].get_feature_names_out()) + ["bias"]
    imp = pd.Series(np.abs(contrib).mean(0), index=names).drop("bias").sort_values(ascending=False).head(15)
    shap = [dict(feature=k.replace("n__", "").replace("c__", ""), mean_abs_shap=round(float(v), 4)) for k, v in imp.items()]
    return dict(use_case="ATT", dataset="ibm_attrition (Kaggle, fictional)", n=int(len(y)), features=len(num) + len(cat),
                excluded_features=["gender", "age", "marital_status", "employee_number"], candidates=results,
                best=best, shap_top=shap,
                note="Population evidence only. Not used to select individuals; protected attributes excluded from features and used only to screen the risk flag.")


# ----------------------------------------------------------------------------- segmentation
def segmentation(k: int = 4) -> dict:
    df = pd.read_parquet(os.path.join(lake.GOLD, "feat_segments.parquet"))
    cols = ["engagement_score", "satisfaction_score", "work_life_balance_score", "current_employee_rating", "age", "tenure_years"]
    X = StandardScaler().fit_transform(df[cols].astype(float))
    algos = {
        "kmeans": KMeans(k, n_init=10, random_state=SEED).fit_predict(X),
        "hierarchical_ward": AgglomerativeClustering(k).fit_predict(X),
        "gmm": GaussianMixture(k, random_state=SEED).fit(X).predict(X),
    }
    out = {}
    for n, lab in algos.items():
        sil = silhouette_score(X, lab, sample_size=min(2000, len(X)), random_state=SEED)
        prof = df[cols].assign(seg=lab).groupby("seg").mean().round(2)
        prof["size"] = pd.Series(lab).value_counts().sort_index()
        out[n] = dict(silhouette=round(float(sil), 4), profiles=prof.reset_index().to_dict("records"))
    best = max(out, key=lambda a: out[a]["silhouette"])
    return dict(use_case="SEG", dataset="hopesb_clean (Kaggle, synthetic)", n=len(df), k=k, algorithms=out, best=best,
                note="Low silhouette values mean segments are weakly separated in this synthetic data; treat as descriptive.")


# ----------------------------------------------------------------------------- survival
def kaplan_meier(t: np.ndarray, e: np.ndarray, grid: np.ndarray) -> np.ndarray:
    order = np.argsort(t)
    t, e = t[order], e[order]
    uniq = np.unique(t[e == 1])
    s, surv_at = 1.0, {}
    for u in uniq:
        at_risk = (t >= u).sum()
        d = ((t == u) & (e == 1)).sum()
        s *= 1 - d / at_risk
        surv_at[u] = s
    keys = np.array(sorted(surv_at))
    vals = np.array([surv_at[k] for k in keys])
    return np.array([vals[keys <= g][-1] if (keys <= g).any() else 1.0 for g in grid])


def survival() -> dict:
    df = pd.read_parquet(os.path.join(lake.GOLD, "feat_survival.parquet"))
    grid = np.arange(0, 31, 1.0)
    t, e = df["duration_years"].values, df["event_voluntary"].values
    km_all = kaplan_meier(t, e, grid)
    by = {}
    for g, d in df.groupby("business_unit"):
        by[g] = [round(float(v), 4) for v in kaplan_meier(d["duration_years"].values, d["event_voluntary"].values, grid)]
    # discrete-time hazard: person-year expansion, logistic on tenure band + unit
    rows = []
    for r in df.itertuples():
        yrs = int(np.ceil(r.duration_years))
        for y in range(1, min(yrs, 40) + 1):
            rows.append((min(y, 30), r.business_unit, int(r.event_voluntary and y == yrs)))
    pp = pd.DataFrame(rows, columns=["year", "bu", "event"])
    pp["band"] = pd.cut(pp["year"], [0, 2, 5, 10, 20, 40], labels=["0-2", "3-5", "6-10", "11-20", "21+"]).astype(str)
    Xh = pd.get_dummies(pp[["band", "bu"]], drop_first=True).astype(float)
    lr = LogisticRegression(max_iter=1000).fit(Xh, pp["event"])
    haz = pp.assign(p=lr.predict_proba(Xh)[:, 1]).groupby("band")["p"].mean().round(5).to_dict()
    return dict(use_case="SURV", dataset="MFG 10-year termination (user-supplied, fictional)", n=len(df),
                events_voluntary=int(e.sum()), grid_years=grid.tolist(), km_overall=[round(float(v), 4) for v in km_all],
                km_by_unit=by, hazard_by_tenure_band=haz, person_years=len(pp),
                note="Shape evidence for the attrition curve; the engine's rates come from the case fact sheet (7% / 12%).")


# ----------------------------------------------------------------------------- mobility
def mobility() -> dict:
    import lightgbm as lgb
    df = lake.silver("job_change")
    y = df["target"].values
    X = df.drop(columns=["target", "enrollee_id", "gender"]).copy()
    for c in X.columns:
        if not pd.api.types.is_numeric_dtype(X[c]):
            X[c] = X[c].astype("category")
    skf = StratifiedKFold(5, shuffle=True, random_state=SEED)
    oof = np.zeros(len(y))
    for tr, te in skf.split(X, y):
        m = lgb.LGBMClassifier(n_estimators=300, learning_rate=0.05, num_leaves=31, random_state=SEED, verbose=-1)
        m.fit(X.iloc[tr], y[tr])
        oof[te] = m.predict_proba(X.iloc[te])[:, 1]
    m = lgb.LGBMClassifier(n_estimators=300, learning_rate=0.05, num_leaves=31, random_state=SEED, verbose=-1).fit(X, y)
    imp = pd.Series(m.booster_.feature_importance("gain"), index=X.columns).sort_values(ascending=False).head(8)
    return dict(use_case="MOB", dataset="job_change (Kaggle, CC0)", n=len(y), cv_auc=round(float(roc_auc_score(y, oof)), 4),
                ece=round(_ece(y, oof), 4), base_rate=round(float(y.mean()), 4),
                top_features=[dict(feature=k, gain=round(float(v), 1)) for k, v in imp.items()],
                note="Propensity to move; informs the redeployment assumption narrative, not individual decisions.")


# ----------------------------------------------------------------------------- registry + gate
def evaluate_gate(att: dict) -> list[dict]:
    rows = []
    for name, r in att["candidates"].items():
        reasons = []
        if r["cv_auc_mean"] < GATE["min_auc"]:
            reasons.append(f"AUC {r['cv_auc_mean']} < {GATE['min_auc']}")
        if r["ece"] > GATE["max_ece"]:
            reasons.append(f"ECE {r['ece']} > {GATE['max_ece']}")
        for f in r["fairness"]:
            if f["impact_ratio"] < GATE["min_impact_ratio"]:
                reasons.append(f"{f['attribute']} flag impact ratio {f['impact_ratio']} < {GATE['min_impact_ratio']}")
        rows.append(dict(model=f"ATT-{name}", status="APPROVED_FOR_ANALYSIS" if not reasons else "REJECTED",
                         reasons=reasons or ["passes AUC, calibration and four-fifths screen"],
                         deploy="never auto-deployed; human sign-off required (model risk management)"))
    return rows


def train_all(save: bool = True) -> dict:
    t0 = time.time()
    lake.build()
    out = dict(attrition=attrition(), segmentation=segmentation(), survival=survival(), mobility=mobility())
    out["registry"] = evaluate_gate(out["attrition"])
    out["registry"].append(dict(model="MOB-lightgbm", status="APPROVED_FOR_ANALYSIS" if out["mobility"]["cv_auc"] >= GATE["min_auc"] else "REJECTED",
                                reasons=[f"AUC {out['mobility']['cv_auc']}"], deploy="never auto-deployed"))
    out["gate"] = GATE
    out["seed"] = SEED
    out["runtime_sec"] = round(time.time() - t0, 1)
    out["trained_at"] = time.strftime("%Y-%m-%dT%H:%M:%S")
    if save:
        os.makedirs(MODELS, exist_ok=True)
        json.dump(out, open(REGISTRY, "w"), indent=1, default=str)
    return out


def load_registry() -> dict:
    if not os.path.exists(REGISTRY):
        return train_all()
    return json.load(open(REGISTRY))
