"""Enterprise connector layer: SYNTHETIC Workday, Jira and Confluence adapters.

No live integration exists. Every adapter reads local public/synthetic data and labels
its records `synthetic=True`. The interface (auth provider, RBAC check, audit, health) is the
shape a real connector would plug into; credentials would come from a secrets manager at
run time, never from source code, logs or the browser bundle.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import os
import random
import re
import time

import pandas as pd

from . import lake

# ----------------------------------------------------------------------------- security abstractions
ROLES = {  # role -> permissions
    "executive": {"approve:scenario", "read:aggregate", "read:scenario", "run:scenario"},
    "people_analytics": {"approve:scenario", "ingest:document", "read:aggregate", "read:scenario", "run:scenario", "read:record", "read:lineage", "run:connector"},
    "hr_business_partner": {"ingest:document", "read:aggregate", "read:scenario", "read:record"},
    "auditor": {"read:aggregate", "read:scenario", "read:lineage", "read:audit"},
}


def authorise(role: str, perm: str) -> bool:
    return perm in ROLES.get(role, set())


class AuthProvider:
    """OAuth2 client-credentials abstraction. In this prototype mode='synthetic' and no token is
    ever requested. A real deployment would read client id/secret from AWS Secrets Manager via
    env-injected ARN; the token is held in memory and never logged."""

    def __init__(self, system: str):
        self.system = system
        self.mode = "synthetic"

    def token(self) -> str | None:
        return None

    def describe(self) -> dict:
        secret_ref = os.environ.get(f"{self.system.upper()}_SECRET_ARN")
        return dict(system=self.system, mode=self.mode, secret_reference="configured" if secret_ref else "not configured",
                    note="no credentials in code, logs or frontend")


def _redact(s: str) -> str:
    return re.sub(r"(?i)(token|secret|password|api[_-]?key)\s*[:=]\s*\S+", r"\1=***", s)


# ----------------------------------------------------------------------------- Workday (synthetic)
def _workday_raw() -> pd.DataFrame:
    df = lake.silver("hopesb_messy").copy()
    df["worker_id"] = "WD-" + df["employee_id"].astype(str)
    return df


def entity_resolution() -> dict:
    """Resolve the free-text `supervisor` name to a worker record.

    Rule: a supervisor link is accepted only with a corroborating key (an email/AD match). A
    name-only match is flagged NAME_ONLY (never auto-accepted); multiple candidates are AMBIGUOUS;
    none is UNRESOLVED. We never guess."""
    df = _workday_raw()
    df["full_name"] = (df["first_name"].str.strip() + " " + df["last_name"].str.strip()).str.lower()
    by_name = df.groupby("full_name")["worker_id"].apply(list).to_dict()
    email_local = df["ademail"].astype(str).str.split("@").str[0].str.lower()
    by_email = dict(zip(email_local, df["worker_id"]))
    out = []
    for r in df[["worker_id", "supervisor"]].itertuples():
        sup = str(r.supervisor).strip().lower() if pd.notna(r.supervisor) else ""
        cands = by_name.get(sup, [])
        guess_email = sup.replace(" ", ".")
        if not sup:
            st, m = "MISSING", None
        elif guess_email in by_email and len(cands) == 1 and by_email[guess_email] == cands[0]:
            st, m = "MATCHED_CORROBORATED", cands[0]
        elif len(cands) == 1:
            st, m = "NAME_ONLY", None
        elif len(cands) > 1:
            st, m = "AMBIGUOUS", None
        else:
            st, m = "UNRESOLVED", None
        out.append(dict(worker_id=r.worker_id, supervisor_text=r.supervisor, status=st, matched_worker_id=m, candidates=len(cands)))
    res = pd.DataFrame(out)
    counts = res["status"].value_counts().to_dict()
    return dict(counts=counts, total=len(res), sample=res.head(25).to_dict("records"),
                rule="Accept only corroborated matches (name + email key). Name-only, ambiguous and unresolved links are flagged for data-steward review; never guessed.",
                finding=f"{counts.get('UNRESOLVED', 0):,} of {len(res):,} supervisor names do not correspond to any worker in the extract: the dataset cannot support a reporting-line graph, so the org twin uses the synthetic generator instead.")


# ----------------------------------------------------------------------------- Jira (synthetic)
def jira_issues(seed: int = 2027) -> pd.DataFrame:
    from .decisions import TASKS, feasibility
    rnd = random.Random(seed)
    f = {t["id"]: t for t in feasibility()["tasks"]}
    rows = []
    today = dt.date(2026, 12, 9)
    for tid, name, weeks, deps, owner in TASKS:
        n = max(3, weeks // 2)
        for i in range(n):
            start = dt.date.fromisoformat(f[tid]["start"])
            due = start + dt.timedelta(weeks=(i + 1) * weeks / n)
            status = "Done" if due < today else ("In Progress" if start <= today else "To Do")
            rows.append(dict(key=f"SIMP-{len(rows) + 101}", epic=tid, summary=f"{name} - item {i + 1}", owner=owner,
                             status=status, story_points=rnd.choice([1, 2, 3, 5, 8]), due=str(due),
                             blocked=rnd.random() < 0.06, synthetic=True))
    return pd.DataFrame(rows)


def jira_analytics() -> dict:
    j = jira_issues()
    by = j.groupby("epic").agg(issues=("key", "count"), points=("story_points", "sum"),
                               done=("status", lambda s: (s == "Done").sum()), blocked=("blocked", "sum")).reset_index()
    return dict(epics=by.to_dict("records"), issues=len(j), blocked=int(j["blocked"].sum()),
                status=j["status"].value_counts().to_dict(),
                note="Synthetic issues generated from the transformation plan (decisions.TASKS); seed 2027.")


# ----------------------------------------------------------------------------- Confluence (synthetic)
DOCS = os.path.join(os.path.dirname(lake.ROOT), "docs")


def confluence_pages() -> list[dict]:
    pages = []
    if os.path.isdir(DOCS):
        for f in sorted(os.listdir(DOCS)):
            if f.endswith(".md"):
                txt = open(os.path.join(DOCS, f), encoding="utf-8").read()
                pages.append(dict(id="CONF-" + hashlib.md5(f.encode()).hexdigest()[:6], title=f[:-3].replace("_", " "),
                                  space="SIMPLIFY", body=txt, source=f"docs/{f}", synthetic=True))
    return pages


# ----------------------------------------------------------------------------- health
def health() -> list[dict]:
    rows = []
    for system, fn in (("workday", lambda: len(_workday_raw())), ("jira", lambda: len(jira_issues())),
                       ("confluence", lambda: len(confluence_pages()))):
        t0 = time.time()
        try:
            n, err = fn(), None
        except Exception as e:  # pragma: no cover
            n, err = 0, _redact(str(e))
        rows.append(dict(system=system, mode="SYNTHETIC (no live integration)", records=n,
                         latency_ms=round((time.time() - t0) * 1000, 1), last_sync=dt.datetime.now().isoformat(timespec="seconds"),
                         status="OK" if err is None else "ERROR", error=err, auth=AuthProvider(system).describe()))
    return rows
