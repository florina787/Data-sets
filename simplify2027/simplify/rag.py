"""Hybrid retrieval over the product's own knowledge: fact base, assumption register,
calculation registry and docs. BM25 (lexical) + TF-IDF/LSA (dense-ish) fused by reciprocal rank.

Every passage carries a citation id. If the best fused score is below threshold the assistant
must say the knowledge base does not support an answer, rather than guess.
"""
from __future__ import annotations

import math
import os
import re
from collections import Counter
from functools import lru_cache

import numpy as np
from sklearn.decomposition import TruncatedSVD
from sklearn.feature_extraction.text import TfidfVectorizer

from . import assumptions as A, calc_registry as CR, evidence as EV

TOK = re.compile(r"[a-z0-9][a-z0-9\.\-%$]*")
STOP = set("the a an of to and or in on for is are be by with at as from that this it what how why which who does do we our wells fargo wfc company bank".split())
SYN = {"cfo": "chief financial officer cfo", "cro": "chief risk officer cro", "chro": "human resources hr chro",
       "ceo": "chief executive ceo", "coo": "chief operating officer coo", "cib": "corporate investment banking cib",
       "severance": "severance separation pay redundancy", "layoff": "layoff mass warn redundancy", "headcount": "headcount employees"}


def tokens(s: str) -> list[str]:
    out = []
    for t in TOK.findall(s.lower()):
        t = t.strip(".")
        if t in STOP:
            continue
        if len(t) > 4 and t.endswith("s") and not t.endswith("ss") and t not in SYN:
            t = t[:-1]  # light stemming: layers -> layer
        out += SYN[t].split() if t in SYN else [t]
    return out


def corpus() -> list[dict]:
    docs = []
    for f in EV.FACTS:
        per = f" ({f['period']})" if f.get("period") else ""
        txt = f"{f['claim']}: {f.get('value')} {f.get('units', '')}{per}. {f.get('notes', '')}".strip()
        docs.append(dict(id=f["fact_id"], kind="fact", title=f["claim"], text=txt, status=f["status"],
                         cite=f"{f['fact_id']} - {f.get('source_title', '')} {f.get('location', '')}".strip()))
    for a in A.ASSUMPTIONS:
        docs.append(dict(id=a["id"], kind="assumption", title=a["name"], status=a["tag"],
                         text=f"{a['name']}: {a['value']} [{a['tag']}] {a['source']} sensitivity {a['sensitivity']}", cite=f"{a['id']} ({a['tag']})"))
    for c in CR.CALCS:
        docs.append(dict(id=c["id"], kind="calculation", title=c["name"], status="CALC",
                         text=f"{c['name']}. Formula: {c['formula']}. Inputs: {', '.join(c['inputs'])}. Function {c['function']}", cite=c["id"]))
    ddir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "docs")
    if os.path.isdir(ddir):
        for fn in sorted(os.listdir(ddir)):
            if not fn.endswith(".md"):
                continue
            txt = open(os.path.join(ddir, fn), encoding="utf-8").read()
            for i, chunk in enumerate(re.split(r"\n(?=#{1,3} )", txt)):
                if len(chunk.strip()) > 80:
                    title = chunk.strip().splitlines()[0].lstrip("# ")[:80]
                    docs.append(dict(id=f"DOC:{fn}#{i}", kind="doc", title=title, text=chunk[:2500], status="DOC", cite=f"docs/{fn} - {title}"))
    return docs


class Index:
    def __init__(self, docs: list[dict]):
        self.docs = docs
        self.toks = [tokens(d["title"] + " " + d["text"]) for d in docs]
        self.df = Counter(t for ts in self.toks for t in set(ts))
        self.N = len(docs)
        self.avgdl = sum(map(len, self.toks)) / max(1, self.N)
        self.tf = [Counter(ts) for ts in self.toks]
        self.vec = TfidfVectorizer(sublinear_tf=True, ngram_range=(1, 2), min_df=1)
        X = self.vec.fit_transform([d["title"] + " " + d["text"] for d in docs])
        k = min(128, X.shape[1] - 1, X.shape[0] - 1)
        self.svd = TruncatedSVD(k, random_state=2027).fit(X)
        Z = self.svd.transform(X)
        self.Z = Z / (np.linalg.norm(Z, axis=1, keepdims=True) + 1e-9)

    def bm25(self, q: list[str], k1=1.5, b=0.75) -> np.ndarray:
        s = np.zeros(self.N)
        for t in q:
            if t not in self.df:
                continue
            idf = math.log(1 + (self.N - self.df[t] + 0.5) / (self.df[t] + 0.5))
            for i, tf in enumerate(self.tf):
                f = tf.get(t)
                if f:
                    s[i] += idf * f * (k1 + 1) / (f + k1 * (1 - b + b * len(self.toks[i]) / self.avgdl))
        return s

    def dense(self, q: str) -> np.ndarray:
        z = self.svd.transform(self.vec.transform([q]))
        z = z / (np.linalg.norm(z) + 1e-9)
        return (self.Z @ z.T).ravel()

    def search(self, q: str, k: int = 5, mode: str = "hybrid") -> list[dict]:
        bm = self.bm25(list(dict.fromkeys(tokens(q))))
        dn = self.dense(q)
        if mode == "bm25":
            order, score = np.argsort(-bm), bm
        elif mode == "dense":
            order, score = np.argsort(-dn), dn
        else:
            rb = np.argsort(np.argsort(-bm))
            rd = np.argsort(np.argsort(-dn))
            score = 1 / (60 + rb) + 1 / (60 + rd)
            score = np.where(bm > 0, score, score * 0.5)
            order = np.argsort(-score)
        out = []
        for i in order[:k]:
            d = self.docs[i]
            out.append(dict(id=d["id"], kind=d["kind"], title=d["title"], status=d["status"], cite=d["cite"],
                            text=d["text"][:600], bm25=round(float(bm[i]), 3), dense=round(float(dn[i]), 3), score=round(float(score[i]), 5)))
        return out


@lru_cache(maxsize=1)
def index() -> Index:
    return Index(corpus())


def extract(text: str, q: str, n: int = 3) -> str:
    """Line-level reranking: keep the n lines of a passage that share most terms with the question."""
    qt = set(tokens(q))
    lines = [l.strip() for l in re.split(r"\n+|(?<=[.;])\s+(?=[A-Z])", text) if len(l.strip()) > 20 and not set(l.strip()) <= set("|-: ")]
    if len(lines) <= n:
        return " ".join(lines)
    scored = sorted(range(len(lines)), key=lambda i: -len(qt & set(tokens(lines[i]))))[:n]
    return " ... ".join(lines[i] for i in sorted(scored))


def supported(hits: list[dict], min_bm25: float = 3.0, min_dense: float = 0.45) -> bool:
    """Lexical evidence is required: a dense match alone (no shared terms) is not support."""
    return bool(hits) and (hits[0]["bm25"] >= min_bm25 or (hits[0]["dense"] >= min_dense and hits[0]["bm25"] > 0))
