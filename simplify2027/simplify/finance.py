"""Financial model: monthly cash flows Oct 2026 - Sep 2031, bridge, NPV, ROI,
payback, Monte Carlo and tornado.

Benefit categories are kept SEPARATE and never added twice:
  cash_exits            loaded cost of manager roles removed whose holders exit      (realised cash)
  cash_redeploy_pay     pay realignment of redeployed managers after protection      (realised cash)
  cash_ai_nonbackfill   IC leavers not replaced because AI absorbed the work         (realised cash)
  avoid_external_hire   openings filled by redeployed managers instead of new hires  (cost avoidance vs plan)
  capacity_released     hours freed by AI and not converted to cash                  (NOT money; reported in FTE)
  revenue_scenario      hypothetical revenue growth                                  (scenario only; excluded from net)
Costs: severance, transition per exit, reskilling, programme cost (one-time); AI run cost (recurring).
Net operating benefit = cash + avoidance - one-time - AI run cost.
"""
from __future__ import annotations
import numpy as np
import pandas as pd

MONTHS = 60  # month 0 = Oct 2026
START = pd.Timestamp("2026-10-01")


def month_labels(n=MONTHS):
    return [(START + pd.DateOffset(months=i)).strftime("%Y-%m") for i in range(n)]


def quarter_months(q: int) -> list[int]:
    """2027 quarter q (1..4) -> month indices."""
    return [3 * q + k for k in range(3)]


def severance_usd(total_comp, tenure, country, sev: dict):
    weeks = np.clip(sev["per_year"] * np.asarray(tenure), sev["min"], sev["max"])
    base = np.asarray(total_comp) * sev["base_share"]
    pay = base / 52 * weeks
    # Philippines statutory floor for redundancy: one month per year of service (F28)
    ph = np.asarray(country) == "Philippines"
    floor = base / 12 * np.maximum(1, np.floor(np.asarray(tenure)))
    return np.where(ph, np.maximum(pay, floor), pay)


def cashflows(agg: dict, p: dict, delay_months: int = 0) -> pd.DataFrame:
    """agg holds arrays by exit/redeploy month (len MONTHS) produced by the engine."""
    n = MONTHS
    z = lambda: np.zeros(n)
    cf = {k: z() for k in ["cash_exits", "cash_redeploy_pay", "cash_ai_nonbackfill", "avoid_external_hire",
                           "severance", "transition", "reskilling", "programme", "ai_run_cost"]}
    shift = lambda a: np.concatenate([np.zeros(delay_months), a])[:n] if delay_months else a
    exit_cost_m = shift(agg["exit_annual_cost_by_month"]) / 12
    cf["cash_exits"] = np.cumsum(np.concatenate([[0], exit_cost_m[:-1]]))           # saving starts month after exit
    sev = shift(agg["severance_by_month"]); cf["severance"] = sev
    cf["transition"] = shift(agg["exits_by_month"]) * p["transition_per_exit"]
    red_m = shift(agg["redeploy_by_month"])
    cf["reskilling"] = red_m * p["reskill_per_redeploy"]
    hire = shift(agg["redeploy_opening_cost_by_month"]) / 12
    cf["avoid_external_hire"] = np.cumsum(np.concatenate([[0], hire[:-1]]))
    realign = shift(agg["redeploy_own_cost_by_month"]) / 12 * (1 - p["redeploy_pay_share"])
    lag = int(p["pay_protect_months"])
    realign_l = np.concatenate([np.zeros(lag + 1), realign])[:n]
    cf["cash_redeploy_pay"] = np.cumsum(realign_l)
    # programme cost spread Oct 2026 - Dec 2027
    cf["programme"][:15] = (p["program_cost"] + p.get("ai_implementation_investment", 0)) / 15  # A-AI-INV one-time AI investment (Assumed, default 0)
    # AI: ramps Jan-Dec 2027 then flat
    ramp = np.clip((np.arange(n) - 2) / 12, 0, 1)
    ramp = shift(ramp) if delay_months else ramp
    ai_lag = int(p.get("ai_delay_months", 0))  # AI adoption delayed independently of the org programme
    if ai_lag:
        ramp = np.concatenate([np.zeros(ai_lag), ramp])[:n]
    cf["cash_ai_nonbackfill"] = ramp * agg["ai_nonbackfill_cost_year"] / 12
    cf["ai_run_cost"] = ramp * agg["ai_cost_year"] / 12
    # optional reinvestment of realised savings in growth (scenario; assumed return)
    rs = p.get("reinvest_share", 0.0)
    cash_now = cf["cash_exits"] + cf["cash_redeploy_pay"] + cf["cash_ai_nonbackfill"]
    cf["reinvestment"] = rs * cash_now
    contrib = rs * cash_now * p.get("reinvest_revenue_multiple", 1.5) * p.get("contribution_margin", 0.37)
    cf["incremental_contribution"] = np.concatenate([np.zeros(6), contrib])[:n]
    df = pd.DataFrame(cf, index=month_labels(n))
    df["benefit_cash"] = df.cash_exits + df.cash_redeploy_pay + df.cash_ai_nonbackfill
    df["benefit_avoidance"] = df.avoid_external_hire
    df["one_time_cost"] = df.severance + df.transition + df.reskilling + df.programme
    df["net"] = (df.benefit_cash + df.benefit_avoidance - df.one_time_cost - df.ai_run_cost
                 - df.reinvestment + df.incremental_contribution)
    df["cumulative_net"] = df.net.cumsum()
    return df


def summarise(cf: pd.DataFrame, p: dict) -> dict:
    r = (1 + p["discount_rate"]) ** (1 / 12) - 1
    disc = 1 / (1 + r) ** np.arange(len(cf))
    yr = lambda y: cf[cf.index.str.startswith(str(y))]
    invest = float(cf.one_time_cost.sum())
    cum = cf.cumulative_net.to_numpy()
    neg = np.where(cum < 0)[0]
    # sustained payback: first month after which cumulative net never falls below zero again
    pay = (int(neg[-1]) + 1 if len(neg) else 0) if cum[-1] >= 0 else None
    last12 = cf.iloc[-12:]
    return dict(
        in_year_2027_cash=float(yr(2027).benefit_cash.sum()),
        in_year_2027_net=float(yr(2027).net.sum()),
        run_rate_cash_dec2027=float(cf.loc["2027-12", "benefit_cash"] * 12),
        run_rate_avoidance_dec2027=float(cf.loc["2027-12", "benefit_avoidance"] * 12),
        run_rate_ai_cost=float(cf.loc["2027-12", "ai_run_cost"] * 12),
        one_time_cost=invest,
        severance=float(cf.severance.sum()),
        net_3yr=float(cf.iloc[:36].net.sum()), net_5yr=float(cf.net.sum()),
        npv_5yr=float((cf.net.to_numpy() * disc).sum()),
        roi_5yr=float(cf.net.sum() / invest) if invest else None,
        payback_month=(cf.index[pay] if pay is not None else "not within horizon"),
        steady_state_annual_net=float(last12.net.sum()),
    )


def bridge(cf: pd.DataFrame) -> list[dict]:
    """Annualised run-rate bridge at Dec 2027 plus one-time costs (for the waterfall)."""
    m = cf.loc["2027-12"]
    items = [
        ("Manager roles removed (exits)", m.cash_exits * 12, "Realised cash", "FIN-01"),
        ("Redeployed pay realignment", m.cash_redeploy_pay * 12, "Realised cash", "FIN-02"),
        ("AI: attrition not backfilled", m.cash_ai_nonbackfill * 12, "Realised cash", "FIN-03"),
        ("External hires avoided (redeployment)", m.avoid_external_hire * 12, "Cost avoidance", "FIN-04"),
        ("AI run cost (tokens, platform, governance)", -m.ai_run_cost * 12, "Recurring cost", "AI-04"),
        ("Severance (one-time)", -cf.severance.sum(), "One-time cost", "FIN-05"),
        ("Transition & reskilling (one-time)", -(cf.transition.sum() + cf.reskilling.sum()), "One-time cost", "FIN-06"),
        ("Programme office (one-time)", -cf.programme.sum(), "One-time cost", "FIN-07"),
    ]
    if cf.reinvestment.sum() > 0:
        items += [("Reinvested in growth", -m.reinvestment * 12, "Investment (scenario)", "FIN-08"),
                  ("Incremental contribution (assumed return)", m.incremental_contribution * 12, "Scenario contribution", "FIN-09")]
    return [dict(label=a, value=float(b), category=c, calc_id=d) for a, b, c, d in items]


def monte_carlo(agg: dict, p: dict, n: int = 1000, seed: int = 7) -> dict:
    """Uncertain inputs drawn from stated ranges (assumptions, not fitted distributions).
    Output percentiles describe the spread implied by those ranges - they are NOT
    statistical confidence intervals."""
    rng = np.random.default_rng(seed)
    ranges = dict(
        comp_scale=("triangular", 0.9, 1.0, 1.1, "manager comp vs 2.1x median"),
        redeploy_shift=("triangular", -0.10, 0.0, 0.15, "redeployment rate, points"),
        severance_scale=("triangular", 0.8, 1.0, 1.4, "severance generosity"),
        delay=("choice", [0, 0, 1, 2, 3], None, None, "implementation delay, months"),
        ai_scale=("triangular", 0.4, 1.0, 1.5, "AI adoption vs plan"),
        ai_cost_scale=("triangular", 0.7, 1.0, 1.8, "AI run cost vs plan"),
    )
    out = []
    disp_cost = agg["exit_annual_cost_by_month"] + agg["redeploy_own_cost_by_month"]
    for _ in range(n):
        d = {}
        for k, spec in ranges.items():
            if spec[0] == "triangular":
                d[k] = rng.triangular(spec[1], spec[2], spec[3])
            else:
                d[k] = rng.choice(spec[1])
        a = dict(agg)
        # redeploy shift moves displaced managers between exit and redeploy pools (pro rata)
        frac_red = np.clip(agg["redeploy_rate_realised"] + d["redeploy_shift"], 0, agg["redeploy_cap_feasible"])
        tot = agg["displaced_total"]
        scale_red = (frac_red * tot) / max(agg["redeploy_total"], 1)
        scale_exit = ((1 - frac_red) * tot) / max(agg["exits_total"], 1)
        a["exit_annual_cost_by_month"] = agg["exit_annual_cost_by_month"] * scale_exit * d["comp_scale"]
        a["exits_by_month"] = agg["exits_by_month"] * scale_exit
        a["severance_by_month"] = agg["severance_by_month"] * scale_exit * d["severance_scale"] * d["comp_scale"]
        a["redeploy_by_month"] = agg["redeploy_by_month"] * scale_red
        a["redeploy_own_cost_by_month"] = agg["redeploy_own_cost_by_month"] * scale_red * d["comp_scale"]
        a["redeploy_opening_cost_by_month"] = agg["redeploy_opening_cost_by_month"] * scale_red
        a["ai_nonbackfill_cost_year"] = agg["ai_nonbackfill_cost_year"] * d["ai_scale"]
        a["ai_cost_year"] = agg["ai_cost_year"] * d["ai_scale"] * d["ai_cost_scale"]
        cf = cashflows(a, p, int(d["delay"]))
        s = summarise(cf, p)
        out.append(dict(npv=s["npv_5yr"], net_2027=s["in_year_2027_net"], run_rate=s["run_rate_cash_dec2027"], **{k: float(v) for k, v in d.items()}))
    t = pd.DataFrame(out)
    pct = lambda c: {f"P{q}": float(np.percentile(t[c], q)) for q in (10, 50, 90)}
    return dict(n=n, seed=seed, ranges={k: [str(x) for x in v] for k, v in ranges.items()},
                npv=pct("npv"), net_2027=pct("net_2027"), run_rate=pct("run_rate"),
                samples=t.npv.round(-5).tolist(), samples_2027=t.net_2027.round(-5).tolist(),
                caveat="Spread implied by assumption ranges; not a statistical confidence interval.")


def tornado(agg: dict, p: dict, base_npv: float) -> list[dict]:
    """One-at-a-time swings on the 5-year NPV."""
    rows = []

    def run(a=None, pp=None, delay=0):
        return summarise(cashflows(a or agg, pp or p, delay), pp or p)["npv_5yr"]

    def scaled(keys, f):
        a = dict(agg)
        for k in keys:
            a[k] = agg[k] * f
        return a

    tests = [
        ("Manager compensation (2.1x median) +/-10%", scaled(["exit_annual_cost_by_month", "severance_by_month", "redeploy_own_cost_by_month"], 0.9),
         scaled(["exit_annual_cost_by_month", "severance_by_month", "redeploy_own_cost_by_month"], 1.1), None, None),
        ("Roles removed +/-20%", scaled(["exit_annual_cost_by_month", "severance_by_month", "exits_by_month"], 0.8),
         scaled(["exit_annual_cost_by_month", "severance_by_month", "exits_by_month"], 1.2), None, None),
        ("Severance generosity -20% / +40%", scaled(["severance_by_month"], 1.4), scaled(["severance_by_month"], 0.8), None, None),
        ("AI adoption x0.5 / x1.5", scaled(["ai_nonbackfill_cost_year", "ai_cost_year"], 0.5), scaled(["ai_nonbackfill_cost_year", "ai_cost_year"], 1.5), None, None),
        ("AI run cost x2 / x0.5", scaled(["ai_cost_year"], 2.0), scaled(["ai_cost_year"], 0.5), None, None),
        ("Reskilling cost x2 / x0.5", None, None, dict(p, reskill_per_redeploy=p["reskill_per_redeploy"] * 2), dict(p, reskill_per_redeploy=p["reskill_per_redeploy"] * 0.5)),
        ("Pay protection 24 / 6 months", None, None, dict(p, pay_protect_months=24), dict(p, pay_protect_months=6)),
        ("Discount rate 14% / 6%", None, None, dict(p, discount_rate=0.14), dict(p, discount_rate=0.06)),
    ]
    for name, a_lo, a_hi, p_lo, p_hi in tests:
        lo = run(a_lo, p_lo); hi = run(a_hi, p_hi)
        rows.append(dict(driver=name, low=lo - base_npv, high=hi - base_npv, swing=abs(hi - lo)))
    lo = run(delay=3)
    rows.append(dict(driver="Implementation delay 3 months / none", low=lo - base_npv, high=0.0, swing=abs(lo - base_npv)))
    return sorted(rows, key=lambda r: -r["swing"])
