"""Scenario engine: one call = one fully recomputed future state.

run(params) -> Result with
  .summary      JSON-able headline numbers, compliance, risks, finance, fairness
  .future_df    employee-level future organisation (SYNTHETIC)
  .exits_df     employees exiting (SYNTHETIC)
  .cashflows    monthly cash flows
Everything is deterministic for a given (params, seed).
"""
from __future__ import annotations
import copy, hashlib, json, time
from dataclasses import dataclass, field
import numpy as np
import pandas as pd
from . import assumptions as A, baseline as B, optimize as OP, design as D, finance as F
from . import fairness as FA, orgmetrics as O, ai_econ as AI

MODEL_VERSION = "simplify-engine 1.0.0"


def merge_params(overrides: dict | None) -> dict:
    p = A.default_params()
    for k, v in (overrides or {}).items():
        if isinstance(v, dict) and isinstance(p.get(k), dict):
            p[k] = {**p[k], **v}
        else:
            p[k] = v
    return p


def params_hash(p: dict) -> str:
    return hashlib.sha256(json.dumps(p, sort_keys=True, default=str).encode()).hexdigest()[:12]


@dataclass
class Result:
    summary: dict
    future_df: pd.DataFrame
    exits_df: pd.DataFrame
    cashflows: pd.DataFrame
    agg: dict = field(default_factory=dict)


def _notice_plan(exits: pd.DataFrame, base: pd.DataFrame) -> dict:
    inv = exits[~exits.voluntary]
    site_n = base.groupby("site_id").size()
    q = inv.groupby(["site_id", "exit_quarter"]).size().rename("n").reset_index()
    q["site_size"] = q.site_id.map(site_n)
    q["state"] = q.site_id.str.split("-").str[2].where(q.site_id.str.startswith("HUB"), "")
    q["country"] = q.site_id.str.split("-").str[1].where(q.site_id.str.startswith("HUB"), "US")
    q["federal_warn"] = (q.country == "US") & (((q.n >= 50) & (q.n >= 0.33 * q.site_size)) | (q.n >= 500))
    q["ca_warn"] = (q.state == "CA") & (q.n >= 50)
    q["ny_warn"] = (q.state == "NY") & (((q.n >= 25) & (q.n >= 0.33 * q.site_size)) | (q.n >= 250))
    q["uk_consult_days"] = np.where((q.country == "UK") & (q.n >= 100), 45, np.where((q.country == "UK") & (q.n >= 20), 30, 0))
    return dict(
        sites_federal_warn=int(q.federal_warn.sum()), sites_ca_warn=int(q.ca_warn.sum()), sites_ny_warn=int(q.ny_warn.sum()),
        uk_consultations=int((q.uk_consult_days > 0).sum()),
        owbpa_40plus_exits=int(inv.age_40_plus.sum()),
        ph_exits=int((inv.country == "Philippines").sum()), india_exits=int((inv.country == "India").sum()),
        lead_time_days=dict(design_and_approval="Q4 2026", federal_warn=60, ny_warn=90, ca_warn=60, owbpa_consider=45, owbpa_revoke=7,
                            uk_consult="30/45", philippines_notice="1 month"),
        earliest_exit="mid-Q1 2027 if notices issue 1 Jan 2027 (90-day NY sites: April 2027)",
        latest_notice_for_2027_exit="2 Oct 2027 (90-day sites)",
        top_sites=q.sort_values("n", ascending=False).head(10).to_dict("records"))


def _twin(df: pd.DataFrame) -> dict:
    """Aggregate (unit, layer) nodes and edges for the 3D digital twin."""
    pos = pd.Series(df.unit.to_numpy(), index=df.employee_id)
    lay = pd.Series(df.layer.to_numpy(), index=df.employee_id)
    nodes = df.groupby(["unit", "layer"]).agg(n=("employee_id", "size"), managers=("is_manager", "sum"),
                                              cost=("loaded_cost_usd", "sum")).reset_index()
    e = df[df.manager_id != ""]
    edges = pd.DataFrame({"from_unit": pos.reindex(e.manager_id).to_numpy(), "from_layer": lay.reindex(e.manager_id).to_numpy(),
                          "to_unit": e.unit.to_numpy(), "to_layer": e.layer.to_numpy()})
    edges = edges.groupby(list(edges.columns)).size().rename("n").reset_index()
    return dict(nodes=nodes.to_dict("records"), edges=edges.to_dict("records"))


def run(overrides: dict | None = None, monte_carlo: bool = True, mc_n: int = 600) -> Result:
    t0 = time.time()
    p = merge_params(overrides)
    base = B.load(p["headcount"], p["seed"])
    df = base["df"]
    rng = np.random.default_rng(p["seed"] + 11)
    stats = B.unit_stats(df)
    plan = OP.solve(stats, p)
    tbl = plan["table"]
    # --- AI economics (before openings: AI non-backfill consumes openings first) ---
    ai = AI.economics(df, p)
    nb_share = AI.nonbackfill_share(ai["table"], df, p)
    # --- selection, openings, redeployment -------------------------------------------
    keep = D.select_keepers(df, tbl, np.random.default_rng(p["seed"] + 12))
    # The optimiser uses unit-average manager cost; the people actually kept may cost
    # more. Tighten the cost target until the realised reduction meets it (max 4 passes).
    cost_all = df[df.is_manager & df.in_scope & (df.employee_id != "E000000")].loaded_cost_usd.sum()
    tau_used = p["cost_target"]
    for _ in range(4):
        kept_cost = df[keep & df.is_manager & df.in_scope & (df.employee_id != "E000000")].loaded_cost_usd.sum()
        realised = 1 - kept_cost / cost_all
        if realised >= p["cost_target"] - 1e-4 or plan["slack_cost_usd"] > 1e6:
            break
        tau_used = tau_used + (p["cost_target"] - realised) + 0.0005
        plan = OP.solve(stats, dict(p, cost_target=tau_used)); tbl = plan["table"]
        keep = D.select_keepers(df, tbl, np.random.default_rng(p["seed"] + 12))
    displaced = df[df.is_manager & ~keep & df.in_scope & (df.layer > 2)].copy()
    opens = D.openings(df, keep, p, nb_share)
    flows, rinfo = D.redeploy(displaced, opens, p["redeploy_rate"])
    dd = D.assign_redeployed(displaced, flows)
    dd["redeployed"] = dd.to_unit != ""
    # exit timing & voluntary departures before notice
    q = rng.choice([1, 2, 3, 4], size=len(dd), p=np.array(p["phasing"]) / sum(p["phasing"]))
    dd["exit_quarter"] = q
    month = np.array([F.quarter_months(int(x))[i % 3] for i, x in enumerate(q)])
    dd["move_month"] = month
    pv = 1 - (1 - p["att_mgr"]) ** (month / 12)
    dd["voluntary"] = (~dd.redeployed) & (rng.random(len(dd)) < pv)
    exits = dd[~dd.redeployed].copy()
    red = dd[dd.redeployed].copy()
    # --- rebuild reporting lines -------------------------------------------------------
    exit_ids = set(exits.employee_id)
    fut = df[~df.employee_id.isin(exit_ids)].copy()
    fut["orig_manager"] = fut.manager_id
    fut["status"] = "unchanged"
    r_idx = fut.employee_id.isin(red.employee_id)
    rmap = red.set_index("employee_id")
    fut.loc[r_idx, "unit"] = rmap.loc[fut.loc[r_idx, "employee_id"], "to_unit"].to_numpy()
    fut.loc[r_idx, "job_family"] = rmap.loc[fut.loc[r_idx, "employee_id"], "to_family"].to_numpy()
    fut.loc[r_idx, "status"] = "redeployed (manager -> individual contributor)"
    newmgr = {}
    keep_ids = set(df.employee_id[keep])
    struct_exempt = set(p.get("exempt_structure", []))
    for u in A.UNIT_KEYS:
        ud = fut[fut.unit == u]
        if u == "AUDIT" or u in struct_exempt:
            continue
        head = df[(df.unit == u) & (df.layer == 2)].employee_id.iloc[0]
        km = df[(df.unit == u) & df.employee_id.isin(keep_ids)].sort_values(["layer", "employee_id"])
        kept = km.employee_id.tolist()
        ics = ud[~ud.employee_id.isin(keep_ids) & (ud.employee_id != head)][["employee_id", "orig_manager", "job_family"]]
        max_layer = int(p["max_layer"]) if u not in p.get("exempt_layers", []) else int(stats.loc[u, "max_layer0"])
        newmgr.update(D.build_unit(ud, head, kept, ics, max_layer, int(p["min_span"])))
    fut["manager_id"] = fut.employee_id.map(newmgr).fillna(fut.manager_id)
    changed = (fut.manager_id != fut.orig_manager) & (fut.status == "unchanged")
    fut.loc[changed, "status"] = "reassigned to a new manager"
    fut = O.derive(fut.drop(columns=["layer", "direct_reports", "is_manager"]))
    was_mgr = fut.employee_id.isin(df.employee_id[df.is_manager])
    fut.loc[was_mgr & fut.is_manager & (fut.status != "redeployed (manager -> individual contributor)"), "status"] = \
        fut.loc[was_mgr & fut.is_manager].status.where(fut.status == "unchanged", "manager retained, new reporting line").replace("unchanged", "manager retained")
    graph = O.validate_graph(fut)
    # --- metrics & compliance -----------------------------------------------------------
    scope0 = df.in_scope; scope1 = fut.in_scope
    s0 = O.summary(df, scope0); s1 = O.summary(fut, scope1)
    exempt_units = set(p.get("exempt_structure", [])) | set(p.get("exempt_layers", []))
    nonex1 = scope1 & ~fut.unit.isin(exempt_units)
    mgr0 = df[scope0 & df.is_manager & (df.employee_id != "E000000")]
    mgr1 = fut[scope1 & fut.is_manager & (fut.employee_id != "E000000")]
    cost0 = float(mgr0.loaded_cost_usd.sum()); cost1 = float(mgr1.loaded_cost_usd.sum())
    below_min = fut[nonex1 & fut.is_manager & (fut.direct_reports < p["min_span"]) & ~fut.unit.isin(set(p.get("exempt_structure", [])))]
    beyond_layer = fut[scope1 & (fut.layer > p["max_layer"]) & ~fut.unit.isin(exempt_units)]
    span_over = fut[scope1 & fut.is_manager].groupby("unit").direct_reports.max()
    cap = {u: (6 if (u == "IRM" and p.get("cro_irm_span_cap")) else p["unit_max_span"].get(u, 12)) for u in span_over.index}
    over_cap = {u: int(v) for u, v in span_over.items() if u in cap and u != "CEO" and v > cap[u]}
    last_exit_month = int(dd.move_month.max()) if len(dd) else 0
    from .decisions import feasibility as _feas
    feas = _feas(int(p.get("implementation_delay_weeks", 0)))
    compliance = [
        dict(id="M1", target=f"No employee below layer {p['max_layer']}", met=len(beyond_layer) == 0,
             value=f"{len(beyond_layer):,} employees below layer {p['max_layer']} (max layer {int(fut[scope1].layer.max())})"
                   + (f"; exempt units: {', '.join(sorted(exempt_units))}" if exempt_units else "")),
        dict(id="M2", target=f"Every manager >= {p['min_span']} direct reports", met=len(below_min) == 0,
             value=f"{len(below_min):,} managers below {p['min_span']} (of {int(fut[scope1].is_manager.sum()):,})"),
        dict(id="M3", target=f"Average span >= {p['avg_span_target']}", met=s1["avg_span"] >= p["avg_span_target"] - 1e-9,
             value=f"{s1['avg_span']:.2f} (from {s0['avg_span']:.2f})"),
        dict(id="M4", target=f"People-manager cost down >= {p['cost_target']:.0%}", met=(1 - cost1 / cost0) >= p["cost_target"] - 1e-4,
             value=f"{1 - cost1 / cost0:.1%} (${(cost0 - cost1) / 1e9:.2f}bn of ${cost0 / 1e9:.2f}bn)"),
        dict(id="M5", target="All of the above by 31 Dec 2027", met=(last_exit_month <= 14) and feas["feasible"],
             value=f"critical path completes exits {feas['exits_complete']} (buffer {feas['buffer_weeks']} weeks); last modelled exit {F.month_labels()[last_exit_month] if len(dd) else '-'}"),
    ]
    # --- fairness -----------------------------------------------------------------------
    pool = df[df.is_manager & df.in_scope & (df.layer > 2)]
    disp_flag = pd.Series(pool.employee_id.isin(displaced.employee_id).to_numpy(), index=pool.index)
    inv_ids = set(exits[~exits.voluntary].employee_id)
    exit_flag = pd.Series(pool.employee_id.isin(inv_ids).to_numpy(), index=pool.index)
    firm = df[df.in_scope & (df.unit != "CEO")]
    fairness = FA.screen(pool, disp_flag, "Managers: role eliminated") + \
        FA.screen(pool, exit_flag, "Managers: involuntary exit") + \
        FA.screen(firm, pd.Series(firm.employee_id.isin(inv_ids).to_numpy(), index=firm.index), "All employees: involuntary exit")
    # --- attrition risk -----------------------------------------------------------------
    top_kept = int((df[keep & df.in_scope & (df.layer > 2)].performance == "Top").sum())
    rb = float(p.get("retention_budget_per_top_manager", 0) or 0)
    retention_cost = rb * top_kept
    if rb > 0:  # ASSUMED (A-RET-01): each $20k retention award per kept top-rated manager halves the post-announcement uplift
        p = dict(p, top_mult=1 + (p["top_mult"] - 1) * 0.5 ** (rb / 20000), program_cost=p["program_cost"] + retention_cost)
    base_loss = top_kept * p["att_mgr"]
    extra_loss = top_kept * p["att_mgr"] * (p["top_mult"] - 1)
    months = np.arange(0, 25)
    surv = dict(months=months.tolist(),
                baseline=((1 - p["att_mgr"]) ** (months / 12)).tolist(),
                restructuring=[((1 - min(0.99, p["att_mgr"] * p["top_mult"])) ** (min(m, 12) / 12)) * ((1 - p["att_mgr"]) ** (max(m - 12, 0) / 12)) for m in months])
    # --- finance aggregates ---------------------------------------------------------------
    n = F.MONTHS
    def by_month(frame, col=None):
        a = np.zeros(n)
        if len(frame):
            vals = frame[col].to_numpy() if col else np.ones(len(frame))
            np.add.at(a, frame.move_month.to_numpy(), vals)
        return a
    inv = exits[~exits.voluntary].copy()
    inv["severance"] = F.severance_usd(inv.total_comp_usd, inv.tenure_years, inv.country, p["severance"]) * p.get("severance_multiplier", 1.0)
    ai_t = ai["table"].copy()
    ai_t["nb_share"] = nb_share.reindex(pd.MultiIndex.from_frame(ai_t[["unit", "job_family"]])).to_numpy()
    f15 = 1 - (1 - p["att_ic"]) ** (15 / 12)
    ai_t["nonbackfill_fte"] = ai_t.n * f15 * p["backfill_share"] * ai_t.nb_share
    agg = dict(
        exit_annual_cost_by_month=by_month(exits, "loaded_cost_usd"),
        exits_by_month=by_month(inv),
        severance_by_month=by_month(inv, "severance"),
        redeploy_by_month=by_month(red),
        redeploy_own_cost_by_month=by_month(red, "loaded_cost_usd"),
        redeploy_opening_cost_by_month=by_month(red, "opening_cost"),
        ai_nonbackfill_cost_year=float((ai_t.nonbackfill_fte * ai_t.cost).sum()),
        ai_cost_year=float(ai_t.ai_cost_year.sum()),
        displaced_total=len(dd), redeploy_total=len(red), exits_total=len(exits),
        redeploy_rate_realised=len(red) / max(len(dd), 1),
        redeploy_cap_feasible=min(1.0, rinfo.get("max_feasible", 0) / max(len(dd), 1)),
    )
    delay_m = int(round(p.get("implementation_delay_weeks", 0) / 4.345))
    cf = F.cashflows(agg, p, delay_m)
    fin = F.summarise(cf, p)
    mc = F.monte_carlo(agg, p, n=mc_n) if monte_carlo else None
    torn = F.tornado(agg, p, fin["npv_5yr"])
    # --- revenue (scenario only) ------------------------------------------------------------
    from .evidence import SEGMENT_FIN
    rev = []
    for seg, g in p["revenue_growth"].items():
        r0 = SEGMENT_FIN[seg]["rev_9m_26"] / 3 * 4
        rev.append(dict(segment=seg, annualised_revenue_musd=r0, growth=g,
                        y2027=r0 * (1 + g), y2028=r0 * (1 + g) ** 2, label="scenario (assumed growth); not in savings bridge"))
    # --- risks ----------------------------------------------------------------------------
    risks = []
    if not tbl.layer_feasible.all():
        for u in tbl.index[~tbl.layer_feasible]:
            risks.append(dict(level="High", risk=f"{u}: layer limit and span cap conflict", detail=f"A {int(tbl.loc[u,'smax'])}-wide tree reaches only {int(tbl.loc[u,'layer_capacity']):,} people within layer {p['max_layer']}; unit has {int(tbl.loc[u,'H']):,}."))
    if plan["slack_avg_reports"] > 0.5:
        risks.append(dict(level="High", risk="Average-span target infeasible under current exemptions", detail=f"short by {plan['slack_avg_reports']:.0f} reports"))
    if plan["slack_cost_usd"] > 1e6:
        risks.append(dict(level="High", risk="Cost target infeasible under current exemptions/guardrails", detail=f"short by ${plan['slack_cost_usd']/1e6:.0f}m"))
    for u, v in over_cap.items():
        risks.append(dict(level="Med", risk=f"{u}: some managers exceed the operational span limit", detail=f"max span {v} vs limit {cap[u]}"))
    if any(f["flag_four_fifths"] or f["flag_significant"] for f in fairness):
        risks.append(dict(level="High", risk="Adverse-impact screen flagged", detail="See fairness table; requires counsel review before notices."))
    risks.append(dict(level="Med", risk="Top-rated manager attrition", detail=f"~{extra_loss:,.0f} extra regretted departures in 12 months (1.8x) on {top_kept:,} top-rated kept managers"))
    if len(red) < p["redeploy_rate"] * len(dd) - 1:
        risks.append(dict(level="Med", risk="Redeployment capacity below target rate", detail=f"{len(red):,} matched vs {p['redeploy_rate']*len(dd):,.0f} targeted"))
    # contingent load hidden from spans
    cont = base["contingent"]
    hidden = cont[cont.directing_manager_id != ""].groupby("directing_manager_id").size()
    # --- assemble ------------------------------------------------------------------------
    unit_tbl = tbl.copy()
    unit_tbl["exits"] = exits.groupby("unit").size().reindex(unit_tbl.index).fillna(0).astype(int)
    unit_tbl["redeployed"] = red.groupby("unit").size().reindex(unit_tbl.index).fillna(0).astype(int)
    u1 = O.by_unit(fut[fut.unit != "CEO"])
    unit_tbl["future_max_layer"] = u1.max_layer.reindex(unit_tbl.index)
    unit_tbl["future_avg_span"] = u1.avg_span.reindex(unit_tbl.index)
    unit_tbl["future_mgr_cost"] = u1.manager_cost_usd.reindex(unit_tbl.index)
    unit_tbl["mgr_cost0"] = stats.mgr_cost.reindex(unit_tbl.index)
    sankey = []
    for (u, tu, kind), n_ in red.groupby(["unit", "to_unit", "to_kind"]).size().items():
        sankey.append(dict(source=u, target=f"{tu} ({'manager vacancy' if kind=='Manager vacancy' else 'IC role'})", value=int(n_), type="redeployed"))
    for (u, v), n_ in exits.groupby(["unit", "voluntary"]).size().items():
        sankey.append(dict(source=u, target="Left voluntarily before notice" if v else "Involuntary exit", value=int(n_), type="exit"))
    summary = dict(
        scenario_hash=params_hash(p), baseline_id=base["id"], param_version=A.PARAM_VERSION, model_version=MODEL_VERSION,
        params=p, runtime_sec=None, synthetic=True,
        baseline=s0, future=s1, graph_check=graph,
        manager_cost=dict(baseline=cost0, future=cost1, reduction=cost0 - cost1, reduction_pct=1 - cost1 / cost0),
        compliance=compliance,
        optimiser=dict(status=plan["status"], cost_target_used_in_milp=tau_used, slack_avg_reports=plan["slack_avg_reports"], slack_cost_usd=plan["slack_cost_usd"]),
        units=unit_tbl.reset_index().rename(columns={"index": "unit"}).round(3).to_dict("records"),
        people=dict(displaced=len(dd), redeployed=len(red), exits=len(exits), voluntary_exits=int(exits.voluntary.sum()),
                    involuntary_exits=int((~exits.voluntary).sum()), redeploy_info=rinfo,
                    reassigned=int((fut.status == "reassigned to a new manager").sum()),
                    ai_nonbackfill_fte=float(ai_t.nonbackfill_fte.sum()),
                    ai_capacity_fte=float(ai_t.capacity_fte.sum()),
                    workforce_after_program=int(len(fut) - ai_t.nonbackfill_fte.sum())),
        attrition=dict(top_rated_kept=top_kept, retention_cost=retention_cost, effective_top_mult=p["top_mult"], expected_regretted_baseline=base_loss, expected_extra_regretted=extra_loss, survival=surv),
        fairness=fairness, legal=_notice_plan(exits, df),
        feasibility=feas,
        finance=fin, bridge=F.bridge(cf), monte_carlo=mc, tornado=torn, revenue=rev,
        ai=dict(capacity_fte=float(ai_t.capacity_fte.sum()), capacity_hours=float(ai_t.capacity_hours.sum()),
                capacity_value_usd_not_cash=float(ai_t.capacity_value_usd.sum()), cost_year=float(ai_t.ai_cost_year.sum()),
                token_cost_year=float(ai_t.token_cost_year.sum()), users=float(ai_t.users.sum()),
                by_unit=ai_t.groupby("unit")[["capacity_fte", "ai_cost_year", "token_cost_year", "nonbackfill_fte"]].sum().round(1).reset_index().to_dict("records"),
                qwen_cost_per_mtok=ai["qwen_cost_per_mtok"]),
        sankey=sankey, risks=risks,
        contingent=dict(total=len(cont), directed_by_managers=int((cont.directing_manager_id != "").sum()),
                        managers_affected=int(len(hidden)), avg_hidden_reports=float(hidden.mean()) if len(hidden) else 0),
        layer_dist=dict(baseline=O.layer_distribution(df[scope0]).to_dict(), future=O.layer_distribution(fut[scope1]).to_dict()),
        span_hist=dict(baseline=df[scope0 & df.is_manager].direct_reports.clip(upper=40).value_counts().sort_index().to_dict(),
                       future=fut[scope1 & fut.is_manager].direct_reports.clip(upper=40).value_counts().sort_index().to_dict()),
        twin=dict(baseline=_twin(df), future=_twin(fut)),
        cashflow_monthly=cf[["benefit_cash", "benefit_avoidance", "one_time_cost", "ai_run_cost", "net", "cumulative_net"]].round(0).reset_index().rename(columns={"index": "month"}).to_dict("records"),
    )
    summary["runtime_sec"] = round(time.time() - t0, 2)
    exits_out = exits[["employee_id", "unit", "job_family", "layer", "direct_reports", "corporate_title", "country", "us_state",
                       "site_id", "gender", "age", "tenure_years", "performance", "loaded_cost_usd", "exit_quarter", "voluntary"]].copy()
    exits_out["synthetic"] = True
    return Result(summary=_jsonable(summary), future_df=fut, exits_df=exits_out, cashflows=cf, agg=agg)


def _jsonable(o):
    if isinstance(o, dict):
        return {str(k): _jsonable(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [_jsonable(v) for v in o]
    if isinstance(o, (np.integer,)):
        return int(o)
    if isinstance(o, (np.floating,)):
        return None if np.isnan(o) else float(o)
    if isinstance(o, (np.bool_,)):
        return bool(o)
    if isinstance(o, float) and np.isnan(o):
        return None
    return o
