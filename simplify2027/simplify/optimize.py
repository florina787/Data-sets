"""Unit-level manager allocation as a Mixed-Integer Linear Programme (scipy HiGHS).

Decision variable  M_u  = people managers kept in unit u (integer, head included).

Objective   minimise  sum_u w_u (M0_u - M_u)            (roles eliminated, weighted)
                    + P * (every slack)                 (only used when infeasible)

Subject to  (r = redeployment rate, exits_u ~ (1 - r)(M0_u - M_u))
  avg span     reports_after / managers_after >= T      (firm, in scope, CEO included)
  cost         sum c_u M_u <= (1 - tau) sum c_u M0_u    (people-manager cost, loaded)
  min span     H_u - 1 - exits_u >= s_min * M_u         (unit average must allow s_min)
  max span     H_u - 1 - exits_u <= s_max_u * M_u       (operational supervision limit)
  bounds       max(1, (1-cut) M0_u) <= M_u <= M0_u  (cut = max share of a unit's managers removed)
               protected/exempt units have high weight

Slack variables make the problem always solvable: a positive slack IS the
answer to "which targets cannot be met, and by how much".
"""
from __future__ import annotations
import numpy as np
import pandas as pd
from scipy.optimize import milp, LinearConstraint, Bounds

PENALTY = 1e6
GROWTH_WEIGHT = {"CIB": 1.5, "WIM": 1.5}


def layer_capacity(max_layer: int, max_span: float) -> int:
    """Largest unit (head at layer 2) that fits within max_layer when no one has more
    than max_span direct reports: 1 + s + s^2 + ... + s^(max_layer-2)."""
    s = int(max_span)
    return int(sum(s ** k for k in range(0, max_layer - 1)))


def solve(stats: pd.DataFrame, p: dict) -> dict:
    st = stats[stats.in_scope].copy()
    units = list(st.index)
    U = len(units)
    H = st.H.to_numpy(float); M0 = st.M0.to_numpy(float); c = st.c.to_numpy(float)
    r = float(p["redeploy_rate"]); T = float(p["avg_span_target"]); tau = float(p["cost_target"])
    smin = float(p["min_span"])
    smax = np.array([float(p["unit_max_span"].get(u, 12)) for u in units])
    if p.get("cro_irm_span_cap") and "IRM" in units:
        smax[units.index("IRM")] = min(smax[units.index("IRM")], 6)
    struct_exempt = np.array([u in p.get("exempt_structure", []) for u in units])
    protect = np.array([(u in p.get("exempt_cost", [])) or (u in p.get("protect_units", [])) for u in units])
    w = np.array([GROWTH_WEIGHT.get(u, 1.0) for u in units])
    w = np.where(protect, 1000.0, w)
    w = np.where(struct_exempt, 1000.0, w)
    # variables: M (U), s_avg (1), s_cost (1), s_min (U), s_max (U)
    nv = U + 2 + 2 * U
    i_avg, i_cost = U, U + 1
    i_min = lambda k: U + 2 + k
    i_max = lambda k: U + 2 + U + k
    cobj = np.zeros(nv)
    cobj[:U] = -w                         # minimise sum w (M0 - M)  ==  -sum w M + const
    cobj[i_avg] = PENALTY / 100           # reports
    cobj[i_cost] = PENALTY / 1e6          # dollars -> per $1m
    for k in range(U):
        cobj[i_min(k)] = PENALTY / 100
        cobj[i_max(k)] = PENALTY / 100
    A_rows, lo, hi = [], [], []
    N_s = H.sum() + 1                     # + CEO
    # avg span: (N_s - 1) - (1-r) sum(M0 - M) + s_avg >= T (sum M + 1)
    row = np.zeros(nv); row[:U] = (1 - r) - T; row[i_avg] = 1
    A_rows.append(row); lo.append(T + (1 - r) * M0.sum() - (N_s - 1)); hi.append(np.inf)
    # cost: sum c M - s_cost <= (1 - tau) sum c M0
    row = np.zeros(nv); row[:U] = c; row[i_cost] = -1
    A_rows.append(row); lo.append(-np.inf); hi.append((1 - tau) * (c * M0).sum())
    for k in range(U):
        if struct_exempt[k]:
            continue
        # min span: H - 1 - (1-r)(M0 - M) - smin M + s_min >= 0
        row = np.zeros(nv); row[k] = (1 - r) - smin; row[i_min(k)] = 1
        A_rows.append(row); lo.append(-(H[k] - 1 - (1 - r) * M0[k])); hi.append(np.inf)
        # max span: H - 1 - (1-r)(M0 - M) - smax M - s_max <= 0
        row = np.zeros(nv); row[k] = (1 - r) - smax[k]; row[i_max(k)] = -1
        A_rows.append(row); lo.append(-np.inf); hi.append(-(H[k] - 1 - (1 - r) * M0[k]))
    lb = np.zeros(nv); ub = np.full(nv, np.inf)
    cut = float(p.get("max_unit_cut", 1.0))
    lb[:U] = np.maximum(1, np.ceil((1 - cut) * M0)); ub[:U] = M0
    lb[:U] = np.where(struct_exempt, M0, lb[:U])          # OC-approved exception: structure unchanged
    integrality = np.zeros(nv); integrality[:U] = 1
    res = milp(cobj, constraints=LinearConstraint(np.array(A_rows), lo, hi),
               integrality=integrality, bounds=Bounds(lb, ub), options=dict(time_limit=20))
    if res.x is None:
        raise RuntimeError("MILP failed: " + str(res.message))
    x = res.x
    M = np.round(x[:U]).astype(int)
    out = pd.DataFrame(dict(H=H.astype(int), M0=M0.astype(int), M=M, eliminated=(M0 - M).astype(int),
                            c=c, smax=smax, weight=w, struct_exempt=struct_exempt, protected=protect), index=units)
    exits = (1 - r) * out.eliminated
    out["exp_reports_per_mgr"] = (out.H - 1 - exits) / out.M
    out["slack_min_span"] = [x[i_min(k)] for k in range(U)]
    out["slack_max_span"] = [x[i_max(k)] for k in range(U)]
    D = int(p["max_layer"])
    out["layer_capacity"] = [layer_capacity(D, s) for s in smax]
    out["layer_feasible"] = (out.H - exits) <= out.layer_capacity
    for u in p.get("exempt_layers", []) + list(p.get("exempt_structure", [])):
        if u in out.index:
            out.loc[u, "layer_feasible"] = True
    cost0 = float((c * M0).sum()); cost1 = float((c * M).sum())
    return dict(table=out, status=res.message, slack_avg_reports=float(x[i_avg]),
                slack_cost_usd=float(x[i_cost]), cost0=cost0, cost1_est=cost1,
                managers0=int(M0.sum()), managers1=int(M.sum()))
