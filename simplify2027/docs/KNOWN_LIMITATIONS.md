# Known limitations (read before quoting a number)

1. **The workforce is synthetic.**
   - It matches 19 fact-sheet and public targets exactly, but unit sizes, depths, country mix and title rules are **Assumed** (A-ORG-*, A-GEO-*).
   - Real data would change the unit-level cuts.
   - Headcount by segment, corporate titles and country split are **UNRESOLVED** in public sources (U02–U05).
2. **The cost basis is a proxy.**
   - Manager pay is taken as 2.1× the proxy median plus a 30% load (Given).
   - Real payroll will differ by unit and country.
3. **AI savings are assumption-driven.**
   - The task library (shares, time saved, adoption) is Assumed. No public productivity evidence for this bank was found.
   - AI non-backfill is over 40% of run-rate cash.
   - Capacity that is not converted into cash is shown separately and never counted as savings.
4. **Redeployment is a constrained LP, not a prediction.**
   - It matches displaced managers to openings by country and unit/family.
   - Actual acceptance and productivity are not modelled beyond the assumed rate.
5. **Severance terms are unknown (U07).** The formula is Assumed: 2 weeks per year, minimum 8, maximum 52, plus a Philippines statutory floor.
6. **India retrenchment rules are unresolved (U06).** They are flagged in the notice plan, not modelled.
7. **The feasibility schedule is a plan, not a commitment.**
   - Task durations are Assumed.
   - Buffer is 3.6 weeks; a 6-week slip fails M5.
8. **ML models are trained on public, fictional datasets** (IBM, Kaggle).
   - They inform shapes and risks, not the bank's rates.
   - All attrition classifiers fail the fairness gate and are not used.
9. **The stakeholder stances are rules over engine outputs.** They are not predictions of how real executives would react. The leadership positions come from the case and are fictional.
10. **Qwen was not executed in the build environment.**
    - Installing Ollama was not permitted there.
    - The benchmark's executed passes use the deterministic provider. Qwen numbers must be produced on the candidate's machine with `python -m simplify.benchmark --provider ollama`.
11. **Monte Carlo ranges show how much the outputs spread when the assumption ranges vary.** They are not statistical confidence intervals.
12. **The connectors are synthetic.** No live Workday, Jira or Confluence integration exists.
