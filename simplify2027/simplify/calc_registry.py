"""Calculation registry: every number the product shows traces to one entry here.

Each entry: id, name, formula (plain English + symbols), inputs (assumption / fact ids), the Python
function that computes it, and the test that checks it. The UI's Fact Pages read this table.
"""
CALCS = [
    # organisation
    dict(id="ORG-01", name="Layer", formula="layer(e) = 1 + number of edges from e to the CEO along manager_id",
         inputs=["current_state.csv: employee_id, manager_id"], function="orgmetrics.derive", test="tests/test_org.py::test_layers_derived"),
    dict(id="ORG-02", name="Span of control", formula="span(m) = count of employees whose manager_id = m",
         inputs=["manager_id"], function="orgmetrics.derive", test="tests/test_org.py::test_spans_derived"),
    dict(id="ORG-03", name="Average span", formula="avg_span = (N - 1) / M, where M = employees with span >= 1",
         inputs=["ORG-02"], function="orgmetrics.summary", test="tests/test_org.py::test_avg_span_identity"),
    dict(id="ORG-04", name="Layer capacity", formula="cap(D, s) = sum_{k=0}^{D-2} s^k  (max people under a head with depth D and max span s)",
         inputs=["A-ORG-03", "M-LAYER"], function="optimize.layer_capacity", test="tests/test_engine.py::test_cro_infeasible"),
    dict(id="ORG-05", name="Manager count per unit (MILP)",
         formula="min sum_u w_u c_u (M0_u - M_u) + 1e6*slack  s.t. (N-1)/sum M_u >= 8; sum c_u (M0_u - M_u)(1 - r) >= tau*C0; (H_u-1)/M_u in [6, smax_u]; M_u >= (1-cut) M0_u",
         inputs=["M-SPAN", "M-AVG", "M-COST", "A-ORG-03", "A-CUT", "G-REDEPLOY"], function="optimize.solve", test="tests/test_engine.py::test_mandates_met"),
    # finance
    dict(id="FIN-01", name="Manager exit savings", formula="sum over exited managers of loaded cost x months since exit / 12", inputs=["G-COMP", "G-LOAD", "A-FIN-02"], function="finance.cashflows", test="tests/test_finance.py::test_bridge_sums"),
    dict(id="FIN-02", name="Redeployed pay realignment", formula="(manager loaded cost - destination role cost) after pay-protection months", inputs=["A-FIN-06", "A-FIN-07"], function="finance.cashflows", test="tests/test_finance.py::test_bridge_sums"),
    dict(id="FIN-03", name="AI non-backfill savings", formula="IC openings not backfilled x IC loaded cost (ramped)", inputs=["A-AI-01", "A-AI-02"], function="finance.cashflows", test="tests/test_finance.py::test_bridge_sums"),
    dict(id="FIN-04", name="External hire avoidance", formula="redeployed into openings x (1 - internal fill rate) x hire cost", inputs=["G-REDEPLOY", "G-FILL"], function="finance.cashflows", test="tests/test_finance.py::test_bridge_sums"),
    dict(id="FIN-05", name="Severance", formula="max(min_weeks, weeks_per_year x tenure) capped at max_weeks x weekly base pay; PH floor = 1 month per year", inputs=["A-FIN-03", "R-LAW-PH"], function="finance.severance_usd", test="tests/test_finance.py::test_severance_floor"),
    dict(id="FIN-06", name="Transition and reskilling", formula="exits x transition_cost + redeployed x reskill_cost", inputs=["A-FIN-04", "A-FIN-05"], function="finance.cashflows", test="tests/test_finance.py::test_bridge_sums"),
    dict(id="FIN-07", name="Programme cost", formula="programme_cost spread evenly over 15 months", inputs=["A-FIN-08"], function="finance.cashflows", test="tests/test_finance.py::test_bridge_sums"),
    dict(id="FIN-08", name="NPV", formula="NPV = sum_t net_t / (1 + r)^(t/12), 60 months", inputs=["A-FIN-01"], function="finance.summarise", test="tests/test_finance.py::test_npv_formula"),
    dict(id="FIN-09", name="Payback", formula="sustained payback: first month after which cumulative net stays >= 0 for the rest of the 60-month horizon", inputs=["FIN-01..07"], function="finance.summarise", test="tests/test_finance.py::test_npv_formula"),
    dict(id="FIN-10", name="Manager cost reduction %", formula="(C0 - C1) / C0, C = sum loaded cost of in-scope managers", inputs=["G-COMP", "G-LOAD"], function="engine.run", test="tests/test_engine.py::test_mandates_met"),
    dict(id="FIN-11", name="Monte Carlo P10/P50/P90", formula="600 draws of triangular ranges on comp, redeployment, severance, delay; seed 7", inputs=["A-FIN-*"], function="finance.monte_carlo", test="tests/test_finance.py::test_mc_reproducible"),
    # AI economics
    dict(id="AI-01", name="Token cost per task", formula="(input_tokens x price_in + output_tokens x price_out) / 1e6", inputs=["R-PRICE-*"], function="ai_econ.token_cost", test="tests/test_ai.py::test_token_cost"),
    dict(id="AI-02", name="Capacity released (FTE)", formula="sum families: headcount x task share x saving x adoption x (1 - review share)", inputs=["A-AI-01", "A-AI-03"], function="ai_econ.economics", test="tests/test_ai.py::test_capacity_positive"),
    dict(id="AI-03", name="Self-hosted Qwen cost per Mtok", formula="(capex/3 + power + ops) / (tokens per sec x utilisation x seconds per year / 1e6)", inputs=["A-AI-04"], function="ai_econ.qwen_cost_per_mtok", test="tests/test_ai.py::test_qwen_cost"),
    dict(id="AI-04", name="AI run cost", formula="tokens + platform seats x $/seat-month x 12 + governance", inputs=["A-AI-*"], function="ai_econ.economics", test="tests/test_ai.py::test_capacity_positive"),
    # fairness / people
    dict(id="FAIR-01", name="Impact ratio (four-fifths)", formula="IR = retention rate of group / retention rate of most-favoured group; flag if < 0.8 (29 CFR 1607.4(D))", inputs=["R-LAW-UGESP"], function="fairness.screen", test="tests/test_fairness.py::test_four_fifths"),
    dict(id="FAIR-02", name="Fisher exact test", formula="two-sided Fisher p on 2x2 (group x selected); flag if p < 0.05 and selection ratio > 1.1", inputs=[], function="fairness.screen", test="tests/test_fairness.py::test_four_fifths"),
    dict(id="PPL-01", name="Regretted attrition uplift", formula="extra exits = kept top-rated managers x att_mgr x (top_mult - 1)", inputs=["G-ATT", "G-TOP"], function="engine.run", test="tests/test_engine.py::test_people_flows_balance"),
    dict(id="PPL-02", name="Redeployment (transport LP)", formula="max sum x_ij s.t. sum_j x_ij <= displaced_i, sum_i x_ij <= openings_j, same country, unit or family match; capped at rate x displaced", inputs=["G-REDEPLOY", "G-FILL"], function="design.redeploy", test="tests/test_engine.py::test_people_flows_balance"),
    # decision quality
    dict(id="DQ-01", name="Weighted option score", formula="score = sum_c w_c x minmax(metric_c); Pareto = not dominated on all criteria", inputs=["DEFAULT_WEIGHTS"], function="decisions.rank", test="tests/test_decisions.py::test_rank_pareto"),
    dict(id="DQ-02", name="Critical path", formula="longest path through task DAG (earliest/latest start, zero slack)", inputs=["decisions.TASKS"], function="decisions.feasibility", test="tests/test_decisions.py::test_feasibility"),
    dict(id="DQ-03", name="Savings ledger", formula="incremental = gross - already in plan; each saving source counted once", inputs=["FIN-01..04"], function="decisions.savings_ledger", test="tests/test_decisions.py::test_ledger_no_double_count"),
    # ML
    dict(id="ML-01", name="Cross-validated AUC", formula="mean ROC-AUC over 5 stratified folds, seed 2027", inputs=["gold.feat_attrition"], function="ml.attrition", test="tests/test_ml.py::test_gate"),
    dict(id="ML-02", name="Expected calibration error", formula="sum_b |obs_b - pred_b| x share_b, 10 bins", inputs=[], function="ml._ece", test="tests/test_ml.py::test_gate"),
    dict(id="ML-03", name="Kaplan-Meier survival", formula="S(t) = prod_{t_i <= t} (1 - d_i / n_i)", inputs=["gold.feat_survival"], function="ml.kaplan_meier", test="tests/test_ml.py::test_km"),
]


def by_id() -> dict:
    return {c["id"]: c for c in CALCS}
