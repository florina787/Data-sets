"""AI adoption economics by job family and task. ILLUSTRATIVE TASK LIBRARY (Assumed).

Task shares, AI classes and token profiles below are my assumptions; no public
source gives them for this bank. They are editable inputs, tagged Assumed.

Formulas (calculation registry ids in brackets):
  token_cost_per_request  = in_tok/1e6 * price_in + out_tok/1e6 * price_out      [AI-01]
  monthly_token_cost      = cost_per_request * requests_per_day * 21              [AI-02]
  capacity_released_hours = task_hours * ai_saving * adoption * (1 - review)      [AI-03]
  ai_total_cost           = tokens + platform + infrastructure + governance       [AI-04]
  (human review time is NOT added as cost; it is subtracted from released capacity)
Released capacity is never counted as cash unless converted through
non-backfill of attrition (finance.py).
"""
from __future__ import annotations
import numpy as np
import pandas as pd
from .evidence import MODEL_PRICES

HOURS_PER_FTE = 1800
WORKDAYS_PER_MONTH = 21
CLASSES = ["Human-led", "AI-assisted", "AI-automated", "Eliminated / redesigned", "Not suitable for AI"]

# family -> list of (task, share_of_time, class, ai_time_saving, requests_per_day, in_tokens, out_tokens, complexity)
TASKS = {
    "Contact Centre": [("Answer routine account queries", .35, "AI-automated", .60, 40, 1500, 300, "simple"),
                       ("Complex complaint handling", .25, "AI-assisted", .25, 8, 4000, 800, "medium"),
                       ("Post-call notes and wrap-up", .15, "AI-automated", .70, 40, 2500, 400, "simple"),
                       ("Fraud escalation decisions", .10, "Human-led", .05, 2, 3000, 500, "complex"),
                       ("Coaching and team huddles", .15, "Not suitable for AI", 0, 0, 0, 0, "-")],
    "Operations Processing": [("Document intake and data entry", .30, "AI-automated", .65, 60, 3000, 500, "simple"),
                              ("Reconciliations and exceptions", .25, "AI-assisted", .35, 20, 5000, 800, "medium"),
                              ("Quality checks", .15, "AI-assisted", .30, 20, 3000, 400, "simple"),
                              ("Manual re-keying between systems", .10, "Eliminated / redesigned", .90, 0, 0, 0, "-"),
                              ("Approvals and sign-off", .20, "Human-led", .05, 5, 2000, 300, "medium")],
    "Software Engineering": [("Writing and reviewing code", .40, "AI-assisted", .30, 30, 8000, 1500, "complex"),
                             ("Tests and documentation", .20, "AI-assisted", .45, 20, 6000, 1500, "medium"),
                             ("Design and architecture", .20, "Human-led", .10, 5, 10000, 2000, "complex"),
                             ("Meetings and coordination", .20, "Not suitable for AI", .05, 0, 0, 0, "-")],
    "Compliance": [("Alert review and triage", .30, "AI-assisted", .35, 30, 4000, 600, "medium"),
                   ("Policy and regulation research", .20, "AI-assisted", .40, 10, 12000, 1500, "complex"),
                   ("Testing and evidence collection", .25, "AI-assisted", .30, 10, 5000, 800, "medium"),
                   ("Independent judgement and challenge", .25, "Human-led", 0, 0, 0, 0, "-")],
    "Credit & Underwriting": [("Spreading financials", .25, "AI-automated", .60, 10, 10000, 1500, "medium"),
                              ("Drafting credit memos", .25, "AI-assisted", .45, 5, 15000, 3000, "complex"),
                              ("Credit decisions", .30, "Human-led", .05, 0, 0, 0, "-"),
                              ("Client calls", .20, "Not suitable for AI", 0, 0, 0, 0, "-")],
    "Branch Banking": [("Customer service at counter", .40, "Not suitable for AI", .05, 0, 0, 0, "-"),
                       ("Account opening paperwork", .20, "AI-assisted", .40, 10, 2000, 300, "simple"),
                       ("Sales conversations", .25, "Human-led", .05, 0, 0, 0, "-"),
                       ("Branch administration", .15, "AI-assisted", .35, 8, 1500, 300, "simple")],
    "default": [("Reporting and analysis", .25, "AI-assisted", .35, 10, 6000, 1000, "medium"),
                ("Email, summarising and drafting", .20, "AI-assisted", .40, 25, 2500, 500, "simple"),
                ("Meetings and stakeholder work", .30, "Not suitable for AI", .05, 0, 0, 0, "-"),
                ("Judgement and decisions", .25, "Human-led", .05, 0, 0, 0, "-")],
}
ROUTING = {"simple": "claude-haiku-5-5", "medium": "claude-sonnet-5-5", "complex": "claude-opus-5-5"}


def price_table(overrides: dict | None = None) -> dict:
    t = {m["model"]: dict(m) for m in MODEL_PRICES}
    for k, v in (overrides or {}).items():
        t.setdefault(k, dict(model=k, provider="user", status="USER-ENTERED")).update(v)
    return t


def qwen_cost_per_mtok(q: dict) -> float:
    """Local inference is not free: (depreciation + power + ops) / tokens produced."""
    annual = q["capex"] / q["life_years"] + q["kw"] * 24 * 365 * q["usd_per_kwh"] + q["ops_per_year"]
    tokens = q["tokens_per_sec"] * 3600 * 24 * 365 * q["utilisation"]
    return annual / tokens * 1e6


def token_cost(in_tok, out_tok, model, prices):
    p = prices[model]
    if p.get("input_per_mtok") is None:
        return np.nan
    return in_tok / 1e6 * p["input_per_mtok"] + out_tok / 1e6 * p["output_per_mtok"]


def task_table(params: dict) -> pd.DataFrame:
    prices = price_table(params.get("model_prices"))
    q = qwen_cost_per_mtok(params["qwen"])
    prices["qwen-local"].update(input_per_mtok=q, output_per_mtok=q)
    routing = params.get("routing", "routed")
    rows = []
    for fam, tasks in TASKS.items():
        for (name, share, cls, saving, rpd, tin, tout, cx) in tasks:
            if routing == "routed":
                model = ROUTING.get(cx, params["ai_model"])
            elif routing == "hybrid":
                model = "qwen-local" if cx == "simple" else ROUTING.get(cx, params["ai_model"])
            else:
                model = params["ai_model"]
            c_req = token_cost(tin, tout, model, prices) if rpd else 0.0
            rows.append(dict(job_family=fam, task=name, share=share, ai_class=cls, ai_saving=saving,
                             requests_per_day=rpd, input_tokens=tin, output_tokens=tout, complexity=cx,
                             model=model if rpd else "-", cost_per_request=c_req,
                             monthly_token_cost_per_user=c_req * rpd * WORKDAYS_PER_MONTH if rpd else 0.0))
    return pd.DataFrame(rows)


def family_tasks(fam: str) -> str:
    return fam if fam in TASKS else "default"


def economics(df: pd.DataFrame, params: dict) -> dict:
    """Capacity and cost by unit x family for in-scope ICs."""
    tt = task_table(params)
    adoption = params["ai_adoption"]; review = params["ai_review_share"]
    ic = df[(~df.is_manager) & df.in_scope & (df.unit != "CEO")]
    g = ic.groupby(["unit", "job_family"]).agg(n=("employee_id", "size"), cost=("loaded_cost_usd", "mean")).reset_index()
    per_fam = {}
    for fam in set(g.job_family):
        t = tt[tt.job_family == family_tasks(fam)]
        sav = float((t.share * t.ai_saving).sum())
        tok = float(t.monthly_token_cost_per_user.sum())
        per_fam[fam] = (sav, tok, float((t.requests_per_day * (t.input_tokens + t.output_tokens)).sum()))
    g["addressable_share"] = g.job_family.map(lambda f: per_fam[f][0])
    g["users"] = g.n * adoption
    g["capacity_fte"] = g.n * g.addressable_share * adoption * (1 - review)
    g["capacity_hours"] = g.capacity_fte * HOURS_PER_FTE
    g["capacity_value_usd"] = g.capacity_fte * g.cost          # VALUE OF TIME, not cash
    g["token_cost_year"] = g.users * g.job_family.map(lambda f: per_fam[f][1]) * 12 * params.get("token_price_multiplier", 1.0)
    g["tokens_per_user_day"] = g.job_family.map(lambda f: per_fam[f][2])
    platform = params.get("ai_platform_per_seat_month", 30.0)
    g["platform_cost_year"] = g.users * platform * 12
    g["governance_cost_year"] = 0.15 * (g.token_cost_year + g.platform_cost_year)
    g["ai_cost_year"] = g.token_cost_year + g.platform_cost_year + g.governance_cost_year
    return dict(table=g, tasks=tt, qwen_cost_per_mtok=qwen_cost_per_mtok(params["qwen"]))


def nonbackfill_share(g: pd.DataFrame, df: pd.DataFrame, params: dict) -> pd.Series:
    """Share of IC openings in each (unit, family) NOT refilled because AI absorbed the work.
    Bounded by released capacity x conversion share and by the openings themselves."""
    f = 1 - (1 - params["att_ic"]) ** (15 / 12)
    open_ = g.n * f * params["backfill_share"]
    absorbable = g.capacity_fte * params["ai_capacity_to_cash"]
    share = np.where(open_ > 0, np.minimum(1.0, absorbable / open_), 0.0)
    return pd.Series(share, index=pd.MultiIndex.from_frame(g[["unit", "job_family"]]))


def three_way(params: dict, df: pd.DataFrame) -> pd.DataFrame:
    """Human-only vs AI-assisted vs highly automated cost per FTE-year of work, by family."""
    tt = task_table(params)
    ic = df[(~df.is_manager) & (df.unit != "CEO")]
    cost = ic.groupby("job_family").loaded_cost_usd.mean()
    rows = []
    for fam, c in cost.items():
        t = tt[tt.job_family == family_tasks(fam)]
        sav = float((t.share * t.ai_saving).sum())
        tok = float(t.monthly_token_cost_per_user.sum()) * 12
        plat = params.get("ai_platform_per_seat_month", 30.0) * 12
        review = params["ai_review_share"]
        assisted_human = c * (1 - sav * (1 - review))
        auto_sav = float((t.share * np.minimum(1, t.ai_saving * 1.4)).sum())
        auto_human = c * (1 - auto_sav * (1 - review * 1.5))
        rows.append(dict(job_family=fam, human_only=c, ai_assisted=assisted_human + (tok + plat) * 1.15,
                         highly_automated=auto_human + (tok * 2.5 + plat) * 1.15,
                         hybrid=(assisted_human + auto_human) / 2 + (tok * 1.75 + plat) * 1.15))
    return pd.DataFrame(rows)
