"""Does a learned model pick better candidates than the simple rule?

Every grown fault-line seed in results/*.jsonl gives one example: features known
before the expensive stage, and how many squares behind our side it finished.
The rule ranks by the distance before growth. The model is a ridge regression on
quadratic features. Both are scored by leave-one-out / 5-fold ranking quality.
"""
import json
from pathlib import Path

import numpy as np

ROOT = Path(__file__).parents[1]
X, y = [], []
for f in (ROOT / "results").glob("*.jsonl"):
    for line in f.read_text().splitlines():
        r = json.loads(line)
        if r.get("kind") == "new" and "behind" in r:
            a = sorted(abs(v) for v in r["angles_deg"])
            X.append([r["behind0"], r["K"] / 20, r["eps"] * 5, r["tol"] * 50, a[0] / 45, a[1] / 45, (a[1] - a[0]) / 45])
            y.append(r["behind"])
X, y = np.array(X), np.array(y)
print(len(y), "examples; mean behind before", X[:, 0].mean().round(2), "after", y.mean().round(2))
if len(y) < 40:
    raise SystemExit("too few examples")


def ranks(v):
    return np.argsort(np.argsort(v))


def report(name, p):
    k = max(1, len(y) // 4)
    print(f"{name:34s} rank corr {np.corrcoef(ranks(p), ranks(y))[0, 1]:.2f}   mean result of best quarter {y[np.argsort(p)[:k]].mean():.2f}")


def quad(Z):
    i, j = np.triu_indices(Z.shape[1])
    return np.column_stack([np.ones(len(Z)), Z, Z[:, i] * Z[:, j]])


def cv(F, lam, reps=20):
    p = np.zeros(len(y))
    for s in range(reps):
        fold = np.random.default_rng(s).permutation(len(y)) % 5
        for k in range(5):
            t = fold != k
            m, d = F[t].mean(axis=0), F[t].std(axis=0) + 1e-9
            G = (F - m) / d
            w = np.linalg.solve(G[t].T @ G[t] + lam * np.eye(G.shape[1]), G[t].T @ (y[t] - y[t].mean()))
            p[~t] += (G[~t] @ w + y[t].mean()) / reps
    return p


report("rule: distance before growth", X[:, 0])
for lam in (3.0, 30.0):
    report(f"linear model, lambda {lam:g}", cv(X, lam))
    report(f"quadratic model, lambda {lam:g}", cv(quad(X), lam))
print(f"{'no ranking':34s} rank corr 0.00   mean result {y.mean():.2f}")
