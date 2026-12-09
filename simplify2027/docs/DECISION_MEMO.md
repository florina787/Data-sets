# Decision memo: Simplify 2027

**To:** CEO and Operating Committee · **From:** Head of People Analytics (candidate) · **Date:** 9 Dec 2026 · **Decision needed by:** 31 Jan 2027

*Synthetic workforce calibrated to public filings and the case fact sheet. Executive positions are the case's fictional positions. Engine `simplify-engine 1.0.0`, parameters `2026.12.09-1`, seed 2027. Every number below links to an ID in the fact base (F/U), assumption register (R/G/D/A/M) or calculation registry (ORG/FIN/PPL/FAIR/DQ).*

## 1. Recommendation

Adopt the full mandate through **role redesign, not headcount targets** (War Room S1, option C):

- Remove **6,578** people-manager roles.
- Aim to **redeploy 60%** of displaced managers, against 35% historically. Use 12-month pay protection.
- Hold everything else to common rules.

In the base model this:

- meets all five board tests (M1–M5).
- cuts manager cost by **25.0%** (FIN-10).
- delivers **$414m** net in 2027 and **$5.95bn** 5-year NPV at 10% (FIN-08).
- limits involuntary exits to about **2,600**, against 4,421 if we redeploy at the historical rate.

It ranks first on the default weights (0.805 against 0.746). It stays Pareto-efficient against the pure "consolidate" option A, which has a $0.21bn higher NPV but 1,789 more exits.

**Asks today:**

1. Approve the design principles and the exception rules in §4.
2. Mandate legal and adverse-impact review of the unit designs before 31 Mar 2027.
3. Fund a redeployment office. 60% is twice our track record and is the largest assumption in this plan.

## 2. What the mandate means in numbers

| Test (30 Sep 2026 base) | Today (synthetic, calibrated) | After plan | Calc |
|---|---|---|---|
| Employees | 194,369 (F01) | 189,210 in the redesigned organisation | ORG-01 |
| Layers: none below 7 | 69% of staff below layer 7; maximum 16 | maximum 7 | ORG-01 |
| Every manager ≥ 6 reports | 34% of managers have 1–3 | 0 below 6 (23,650 managers) | ORG-02 |
| Average span ≥ 8 | 6.35 | 8.00 | ORG-03 |
| Manager cost −25% | $6.75bn loaded (in scope) | −25.0% | FIN-10 |
| By 31 Dec 2027 | — | final exit wave ends 6 Dec 2027; **3.6 weeks buffer** | DQ-02 |

The calibration table (`outputs/calibration_table.csv`) shows the synthetic organisation matches all 19 fact-sheet targets. Every layer and span is derived from `manager_id`, never assigned directly.

## 3. Answers to the Operating Committee

- **CFO: "25% of our managers is roughly 14,000 roles."** 14,000 is 25% of **VP+ officers**: 29% × 194,369 = 56,367, and 25% of that is 14,092 (D-OFFICERS). It is not 25% of managers. We have about 30,200 in-scope managers, so 25% would be about 7,550 roles. The mandate is a **cost** target. We reach it by removing about 6,600 roles, because the roles removed skew to higher-cost layers. Savings already counted in the 2027 plan must be netted out using the Savings Ledger: gross, then already-in-plan, then incremental. Each source of savings is counted once (DQ-03).
- **CRO: "IRM exempt from the cost target, IRM spans ≤ 6, and meet the layer target."** These cannot all hold. With spans capped at 6 and nobody below layer 7, one IRM leader can reach at most 6⁰+…+6⁵ = **9,331 people** (ORG-04). IRM has about 15,500. Options, in order of preference:
  1. Allow IRM spans up to 10.
  2. Add a second IRM head at layer 2.
  3. A time-bound layer exception.

  Exempting IRM from the cost target (EX-01) keeps 2,588 IRM managers. That breaks the "≥ 6 reports" test inside IRM unless the board grants a named waiver. Exceptions are shown separately as "raw compliance vs with approved exceptions"; the denominator never changes silently.
- **CIB: exemption and more senior bankers.** The programme removes **manager** roles; coverage bankers who are individual contributors are untouched. CIB managers fall from 1,739 to about 1,040. Exempting CIB structure (EX-03) still meets all five tests but costs about $70m of NPV. Inside the common rules, CIB can reinvest in bankers from the growth envelope (War Room S4, option C). The decision is the OC's; the cost of the exemption is now explicit.
- **Consumer: "branches are deepest; uniform targets don't fit."** In option C the branch unit reaches layer 7 by re-parenting deep reporting chains, without removing any branch manager roles. The real issue is the operating model across 4,068 branches (F13), so the branch unit carries a **service-level** KPI in governance. It does not need a layer exception (EX-04 not needed).
- **CHRO: redesign, keep the best mid-career managers.** Keepers are chosen on span need, rating and critical skills only. No protected characteristic and no model score is used. Even so, about 320 extra top-rated managers may leave in the 12 months after the announcement (1.8× uplift, PPL-01); retention offers should target that risk.

## 4. Money (base plan, option C)

| | $ |
|---|---|
| Manager-cost reduction (run-rate) | ~$1.69bn |
| 2027 in-year net (after one-time costs) | $414m |
| One-time cost (severance, transition, reskilling, programme) | $269m |
| 5-year NPV at 10% | $5.95bn |
| Sustained payback | Jul 2027 |

Monte Carlo of option C (600 draws, FIN-11) puts the 5-year NPV between **$5.3bn (P10)** and **$6.2bn (P90)**. That spread comes from assumption ranges and is not a confidence interval. The tornado shows NPV is most sensitive to:

1. the discount rate;
2. AI adoption;
3. the number of roles removed.

**AI is over 40% of the run-rate cash** ($415m of $952m). About 3,700 FTE of AI-released capacity turns into cash only by not backfilling attrition (FIN-03). That depends on assumption A-AI-01..03, which has no public evidence. The other ~3,700 FTE of capacity is **time, not cash**, and is shown separately. Revenue scenarios are kept out of the savings bridge: revenue ≠ contribution ≠ profit.

## 5. Risks and controls

1. **Timeline.** A 6-week slip in design or legal review breaks M5 (DQ-02). Notices must go out by early October 2027 for 90-day sites.
2. **Legal.** The plan triggers:
   - federal or state WARN at no site in option C (3 California sites in option A);
   - OWBPA disclosures for 1,964 exits aged 40+ (75% of exits);
   - Philippines notice and separation-pay rules.

   India retrenchment rules are **unresolved (U06)**. Adverse-impact screens (four-fifths rule plus Fisher exact test) show no flags within the manager pool. The firm-wide screen flags small but statistically significant differences (impact ratios 0.98–1.00) that reflect who holds manager roles; counsel must review before notices.
3. **Redeployment.** 60% needs about 3,900 matched moves into ~18,700 openings within the same country and family. Our matching LP says that is feasible (maximum about 6,700), but it is twice our history. The trigger is <25% at Q2 2027, at which point we revert to option A economics.
4. **Models.** Attrition classifiers trained on public data were **rejected by our own approval gate**. Their risk flag falls on under-40s at 0.52–0.59 of the four-fifths ratio. They are used for nothing.
5. **Data.** All workforce data is synthetic. Before any decision touches a person, the baseline must be rebuilt from the HR system and reconciled to payroll (roadmap phase 2).

## 6. Governance

- **Decision owner:** CEO.
- **Accountable executive:** COO.
- **Independent sign-off:** CRO (risk) and General Counsel (legal).
- **Quarterly cycle:** refresh data, re-run the same engine with a fixed seed, compare forecast to actual, review exceptions and their expiry, then the OC approves.
- **KPIs and escalation triggers** are in the platform (Feasibility & Governance page). Every decision is stored as a decision record with its scenario ID, weights and rejected options.
