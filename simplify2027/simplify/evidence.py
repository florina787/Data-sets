"""Source register (fact base).

Every entry below was read from the original document during research on
2026-12-09. Values are copied from the document text, not from memory.
`status` is one of:
  VERIFIED     - value read in the primary (or named secondary) source
  SECONDARY    - verified, but only a press source was available
  UNRESOLVED   - looked for, not found or not retrievable; NOT used as a fact

Nothing in this file is synthetic. Synthetic data lives in data/ and is
labelled `synthetic=True` everywhere it appears.
"""
from __future__ import annotations

ACCESS_DATE = "2026-12-09"
SEC = "https://www.sec.gov/Archives/edgar/data/72971/"
SUPP_3Q26 = SEC + "000007297126000318/wfc3qer10-13x26ex992xsuppl.htm"
SUPP_4Q25 = SEC + "000007297126000009/wfc4qer01-14x26ex992xsuppl.htm"
TENQ_3Q26 = SEC + "000007297126000327/wfc-20260930.htm"
TENK_2025 = SEC + "000007297126000133/wfc-20251231_d2.htm"
PROXY_2026 = SEC + "000007297126000200/wfc-20260318.htm"
AR_2025 = "https://www.wellsfargo.com/assets/pdf/about/investor-relations/annual-reports/2025-annual-report.pdf"

_SUPP3 = dict(source_title="3Q26 Quarterly Supplement (Exhibit 99.2 to Form 8-K)",
              publisher="Wells Fargo & Company via SEC EDGAR", url=SUPP_3Q26,
              publication_date="2026-10-13")
_SUPP4 = dict(source_title="4Q25 Quarterly Supplement (Exhibit 99.2 to Form 8-K)",
              publisher="Wells Fargo & Company via SEC EDGAR", url=SUPP_4Q25,
              publication_date="2026-01-14")
_10K = dict(source_title="Form 10-K for fiscal year 2025, Item 1 Business - Human Capital",
            publisher="Wells Fargo & Company via SEC EDGAR", url=TENK_2025,
            publication_date="2026-02-24")
_PROXY = dict(source_title="2026 Proxy Statement (DEF 14A)",
              publisher="Wells Fargo & Company via SEC EDGAR", url=PROXY_2026,
              publication_date="2026-03-18")
_AR = dict(source_title="2025 Annual Report", publisher="Wells Fargo & Company",
           url=AR_2025, publication_date="2026-03")
_10Q = dict(source_title="Form 10-Q for the quarter ended 30 Sep 2026",
            publisher="Wells Fargo & Company via SEC EDGAR", url=TENQ_3Q26,
            publication_date="2026-10-28")


def _f(fid, claim, value, units, period, location, src, status="VERIFIED", notes="", topic=""):
    d = dict(fact_id=fid, topic=topic, claim=claim, value=value, units=units,
             as_of_period=period, location=location, access_date=ACCESS_DATE,
             status=status, notes=notes)
    d.update(src)
    return d


FACTS: list[dict] = [
    # 1. Headcount ---------------------------------------------------------
    _f("F01", "Period-end headcount at 30 Sep 2026", 194369, "employees", "2026-09-30",
       "p.4, Summary Financial Data, 'Headcount (#) (period-end)'", _SUPP3, topic="headcount",
       notes="Same value appears in the Q3 2026 Form 10-Q (Financial Review, selected data). Used as the simulation total."),
    _f("F02", "Quarterly period-end headcount, Q4 2024 to Q3 2026",
       "Q4-24 217,502; Q1-25 215,367; Q2-25 212,804; Q3-25 210,821; Q4-25 205,198; Q1-26 200,999; Q2-26 197,466; Q3-26 194,369",
       "employees", "2024-12-31 to 2026-09-30",
       "4Q25 supplement p.4 (Q4-24..Q4-25) and 3Q26 supplement p.4 (Q3-25..Q3-26)", _SUPP4, topic="headcount",
       notes="Q3-25 and Q4-25 values agree across both supplements. Decline of 23,133 (-10.6%) over 7 quarters."),
    _f("F03", "Approximately 205,000 active employees at 31 Dec 2025, approximately 76% based in the US",
       "205,000; 76% US", "employees; %", "2025-12-31", "Item 1, 'Human Capital'", _10K, topic="geography",
       notes="Only a US/non-US split is disclosed; no country detail. 76% is applied to 30 Sep 2026 as an assumption (A-GEO-01)."),
    _f("F04", "Global workforce 50% female / 50% male; in the US 50% white, 49% other races/ethnicities, 1% not declared",
       "50/50; 50/49/1", "%", "2025-12-31", "Item 1, 'Human Capital'", _10K, topic="composition"),
    # 3. Segments & OC ------------------------------------------------------
    _f("F05", "Operating Committee members as of 2 Mar 2026 (CEO plus 14)",
       "Scharf (Chairman & CEO); Engle (Head of Technology); Powell (COO); Fercho (Head of Financial Inclusion); "
       "Ricci (Chief Auditor); Sommers (CEO WIM); Flowers (CRO); Rivas (CEO CIB); Van Beurden (Co-CEO CBL and Head of AI); "
       "Hranicky (CEO Commercial Banking); Rosenberg (Head of Public Affairs); Ling (Head of HR); Santomassimo (CFO); "
       "Patterson (General Counsel); Santos (Co-CEO CBL)",
       "people", "2026-03-02", "PDF p.195, 'Operating Committee'", _AR, topic="leadership",
       notes="All members except Paul Ricci are SEC executive officers. CBL has two co-CEOs. Membership could have changed after 2 Mar 2026."),
    _f("F06", "Reportable operating segments", "Consumer Banking and Lending; Commercial Banking; Corporate and Investment Banking; Wealth and Investment Management; plus Corporate",
       "segments", "2026-09-30", "p.8, Combined Segment Results", _SUPP3, topic="segments"),
    # 6. Expense trend ------------------------------------------------------
    _f("F07", "Noninterest expense by segment, nine months 2026 vs 2025 ($m)",
       "CBL 19,063 vs 18,897; CB 4,420 vs 4,634; CIB 7,643 vs 7,089; WIM 9,708 vs 8,824; Corporate 900 vs 1,672; Total 41,734 vs 41,116",
       "$ millions", "9M to 2026-09-30", "p.9, Combined Segment Results (continued)", _SUPP3, topic="expense",
       notes="Growing: WIM +10.0%, CIB +7.8%, CBL +0.9%. Shrinking: CB -4.6%, Corporate -46%. Segment expense includes allocated enterprise-function costs."),
    _f("F08", "Total revenue by segment, nine months 2026 vs 2025 ($m)",
       "CBL 30,942 vs 29,243; CB 9,474 vs 8,899; CIB 15,711 vs 14,616; WIM 11,871 vs 10,516; total company 65,938 vs 62,407",
       "$ millions", "9M to 2026-09-30", "p.9, Combined Segment Results (continued)", _SUPP3, topic="revenue"),
    _f("F09", "Q3 2026 segment revenue and noninterest expense ($m)",
       "Revenue: CBL 10,656; CB 3,236; CIB 5,008; WIM 4,104; Corp (610). Expense: CBL 6,188; CB 1,400; CIB 2,454; WIM 3,286; Corp 415",
       "$ millions", "Q3 2026", "p.8, Combined Segment Results", _SUPP3, topic="revenue"),
    _f("F10", "Consolidated Q3 2026 total revenue, noninterest expense and efficiency ratio",
       "Revenue 21,870; expense 13,743; efficiency ratio 63%", "$ millions; %", "Q3 2026", "p.3, Summary Financial Data", _SUPP3, topic="expense"),
    _f("F11", "Personnel expense ($m), nine months 2026 vs 2025", "27,189 vs 27,204", "$ millions", "9M to 2026-09-30",
       "p.5, Consolidated Statement of Income", _SUPP3, topic="expense",
       notes="Used only as a sanity check on simulated total compensation (not a calibration target)."),
    _f("F12", "Drivers of lower personnel expense in Q3 / 9M 2026", "lower severance expense; impact of efficiency initiatives; offset by higher revenue-related compensation in WIM",
       "text", "Q3 2026", "MD&A, Earnings Performance, Noninterest Expense", _10Q, topic="expense"),
    _f("F13", "Retail bank branches at 30 Sep 2026", 4068, "branches", "2026-09-30", "p.11, Consumer Banking and Lending segment, Selected Metrics", _SUPP3, topic="segments"),
    # 5. Median pay ---------------------------------------------------------
    _f("F14", "2025 median employee annual total compensation (excluding CEO)", 82044, "USD", "FY2025",
       "p.83, 'CEO Pay Ratio and Median Employee Annual Total Compensation'", _PROXY, topic="compensation",
       notes="CEO total compensation $94,522,642; ratio 1,152:1."),
    _f("F15", "How the median employee was identified",
       "Gross salary, wages and other non-equity compensation from 2025 payroll records for the global workforce (other than the CEO) as of 31 Dec 2025; local currency converted to USD; new permanent hires annualised; median selected and validated against 4 employees above and 4 below; total compensation computed on the Summary Compensation Table basis.",
       "text", "FY2025", "p.83, 'Median Employee Total Annual Compensation Methodology'", _PROXY, topic="compensation",
       notes="Global population: the median is pulled down by lower-cost non-US locations."),
    # 7. Leadership statements ------------------------------------------------
    _f("F16", "CEO letter: noninterest expense $54.8bn in 2025 vs $54.6bn; ~$15bn gross expense reduced since 2019", "54.8; 15", "$ billions", "FY2025",
       "CEO letter (PDF p.4)", _AR, topic="statements"),
    _f("F17", "CEO letter: Home Lending headcount reduced by over 50% over the past three years", ">50%", "%", "2023-2025", "CEO letter (PDF p.5)", _AR, topic="statements"),
    _f("F18", "CEO letter: ~190,000 employees with Microsoft Copilot Chat access, ~40,000 using M365 Copilot, ~25,000 users of the internal GenAI platform; agents used in call centres and to automate parts of commercial underwriting analysis",
       "190,000; 40,000; 25,000", "employees", "early 2026", "CEO letter, 'Using GenAI inside Wells Fargo' (PDF p.9)", _AR, topic="ai"),
    _f("F19", "CEO letter: virtual assistant Fargo handled nearly 600 million autonomous customer interactions in 2025", "600 million", "interactions", "FY2025", "CEO letter, 'Artificial Intelligence' (PDF p.8)", _AR, topic="ai"),
    _f("F20", "CEO Charlie Scharf (Economic Club remarks reported 28 May 2026): headcount fell from about 275,000 to 205,000 since late 2019; 'We want to do as much through normal attrition as we can ... we're far from done.'",
       "275,000 to 205,000", "employees", "2026-05", "Article body",
       dict(source_title="Wells Fargo CEO: AI's effect on employment is 'complicated'", publisher="Banking Dive (Caitlin Mullen)",
            url="https://www.bankingdive.com/news/wells-fargo-ceo-scharf-ai-employment-banking-jobs/821368/", publication_date="2026-05-28"),
       status="SECONDARY", topic="statements", notes="Press report of spoken remarks; no primary transcript retrieved."),
    # 9. RIF rules ----------------------------------------------------------
    _f("F21", "Federal WARN Act: 60 days' written notice before a plant closing or mass layoff", "60", "days", "current", "29 U.S.C. 2102(a)",
       dict(source_title="29 U.S. Code 2102", publisher="Cornell LII (US Code)", url="https://www.law.cornell.edu/uscode/text/29/2102", publication_date="current"), topic="legal"),
    _f("F22", "Federal WARN coverage: employer with 100+ employees (excl. part-time); mass layoff = at a single site in 30 days, 50+ employees and 33% of the site, or 500+ employees",
       "100; 50 & 33%; 500", "employees", "current", "29 U.S.C. 2101(a)(1),(3)",
       dict(source_title="29 U.S. Code 2101", publisher="Cornell LII (US Code)", url="https://www.law.cornell.edu/uscode/text/29/2101", publication_date="current"), topic="legal"),
    _f("F23", "OWBPA (ADEA waivers): in a group termination programme, workers 40+ get at least 45 days to consider and 7 days to revoke a release, plus written disclosure of the decisional unit, eligibility factors and the ages of those selected and not selected",
       "45; 7", "days", "current", "29 U.S.C. 626(f)(1)(F)(ii), (G), (H)",
       dict(source_title="29 U.S. Code 626", publisher="Cornell LII (US Code)", url="https://www.law.cornell.edu/uscode/text/29/626", publication_date="current"), topic="legal"),
    _f("F24", "Adverse impact screen: a selection rate for any race, sex or ethnic group below four-fifths of the highest group's rate is generally regarded as evidence of adverse impact",
       "0.8", "ratio", "current", "29 CFR 1607.4(D)",
       dict(source_title="29 CFR 1607.4 (Uniform Guidelines on Employee Selection Procedures)", publisher="Cornell LII (eCFR)",
            url="https://www.law.cornell.edu/cfr/text/29/1607.4", publication_date="current"), topic="legal",
       notes="A screening flag, not a legal conclusion; age (ADEA) analysed separately."),
    _f("F25", "California WARN: employers with 75+ employees must give 60 days' notice of a layoff of 50+ employees within 30 days, closure or relocation",
       "75; 50; 60", "employees; days", "current", "Step 2-3 (citing Cal. Labor Code 1400.5)",
       dict(source_title="Layoff Services - WARN", publisher="California Employment Development Department",
            url="https://edd.ca.gov/en/jobs_and_training/Layoff_Services_WARN/", publication_date="current"), topic="legal",
       notes="Statute site (leginfo) returned 403; agency guidance used instead."),
    _f("F26", "New York WARN: private employers with 50+ full-time employees in NY; 90 days' notice; covers mass layoffs of 25+ FT employees (if 33% of the site) or 250+",
       "50; 90; 25/33%; 250", "employees; days", "current", "Page body",
       dict(source_title="WARN (Worker Adjustment and Retraining Notification)", publisher="New York State Department of Labor",
            url="https://dol.ny.gov/warn-worker-adjustment-and-retraining-notification", publication_date="current"), topic="legal"),
    _f("F27", "UK collective redundancy consultation: 20+ redundancies at one establishment within 90 days -> consult at least 30 days before the first dismissal; 100+ -> at least 45 days",
       "30; 45", "days", "current", "TULRCA 1992 s.188(1A)",
       dict(source_title="Trade Union and Labour Relations (Consolidation) Act 1992, section 188", publisher="legislation.gov.uk",
            url="https://www.legislation.gov.uk/ukpga/1992/52/section/188", publication_date="current"), topic="legal"),
    _f("F28", "Philippines: redundancy requires written notice to workers and the labour ministry at least one month before; separation pay of at least one month's pay or one month per year of service, whichever is higher",
       "1 month; 1 month/yr", "notice; pay", "current", "Labor Code (PD 442) Art. 283, renumbered Art. 298",
       dict(source_title="Presidential Decree No. 442 (Labor Code of the Philippines)", publisher="The LawPhil Project",
            url="https://lawphil.net/statutes/presdecs/pd1974/pd_442_1974.html", publication_date="1974, as amended"), topic="legal",
       notes="LawPhil shows original numbering (Art. 283). Renumbered Art. 298 per DOLE Department Advisory No. 1, s.2015 (renumbering not verified in this session)."),
    # 4. EEO-1 ------------------------------------------------------------------
    _f("F29", "EEO-1 Component 1: mandatory annual filing for private employers with 100+ employees; workforce counts by job category, sex and race/ethnicity",
       "100+", "employees", "current", "EEO-1 Component 1 section",
       dict(source_title="EEO Data Collections", publisher="U.S. EEOC", url="https://www.eeoc.gov/data/eeo-data-collections", publication_date="current"), topic="composition",
       notes="EEO-1 covers US employees only: no non-US staff, no age, no pay, no contingent workers."),
    # Unresolved ---------------------------------------------------------------
    _f("U01", "Most recent Wells Fargo EEO-1 data (the '2023 EEO Data Addendum' PDF at wellsfargo.com/assets/pdf/about/corporate-responsibility/2023-eeo1-data.pdf)",
       "", "", "", "Returned HTTP 404 on 2026-12-09; Internet Archive offline",
       dict(source_title="2023 EEO Data Addendum", publisher="Wells Fargo", url="https://www.wellsfargo.com/assets/pdf/about/corporate-responsibility/2023-eeo1-data.pdf", publication_date="unknown"),
       status="UNRESOLVED", topic="composition",
       notes="A search snippet gave a total of 180,926 but I could not open the document, so the figure is NOT used. Composition uses F04 (10-K) instead."),
    _f("U02", "Non-US workforce by country (India and Philippines locations named on the careers site)", "", "", "",
       "wellsfargojobs.com returned HTTP 403; only press estimates (~10,000 in India) found",
       dict(source_title="About Wells Fargo India & Philippines", publisher="Wells Fargo careers",
            url="https://www.wellsfargojobs.com/en/life-at-wells-fargo/about-wells-fargo-india-philippines/", publication_date="unknown"),
       status="UNRESOLVED", topic="geography", notes="Country split is an assumption (A-GEO-02)."),
    _f("U03", "Headcount by segment or function", "", "", "", "Not disclosed in the 10-K, 10-Q, supplement or proxy",
       dict(source_title="(not disclosed)", publisher="", url="", publication_date=""), status="UNRESOLVED", topic="headcount",
       notes="Unit sizes are an assumption (A-ORG-01) and a top-3 sensitivity."),
    _f("U04", "Corporate titles and their relation to people management (careers-site postings)", "", "", "",
       "Three postings that search results described as 'senior individual contributor' VP/Executive Director roles returned HTTP 404 on fetch",
       dict(source_title="wellsfargojobs.com postings R-540453, R-574987, R-578864", publisher="Wells Fargo careers",
            url="https://www.wellsfargojobs.com/en/jobs/r-540453/lead-business-execution-consultant-vice-president/", publication_date="unknown"),
       status="UNRESOLVED", topic="titles",
       notes="Title/manager relationship uses the case fact sheet (44% of officers manage people). Officer titles 'Senior EVP' and 'EVP' are verified in F05 / AR p.195."),
    _f("U05", "US headcount by state", "", "", "", "Not disclosed", dict(source_title="(not disclosed)", publisher="", url="", publication_date=""),
       status="UNRESOLVED", topic="geography", notes="State mix is an assumption (A-GEO-03)."),
    _f("U06", "India: retrenchment rules (Industrial Disputes Act s.25F/25N; 'workman' definition)", "", "", "",
       "Primary text not retrieved (indiankanoon timeout; labour.gov.in 404)", dict(source_title="Industrial Disputes Act 1947", publisher="", url="", publication_date=""),
       status="UNRESOLVED", topic="legal", notes="Flagged for counsel; not modelled beyond a notice-period assumption."),
    _f("U07", "Wells Fargo severance plan terms", "", "", "", "Not researched in the time available",
       dict(source_title="", publisher="", url="", publication_date=""), status="UNRESOLVED", topic="compensation",
       notes="Severance formula is an assumption (A-FIN-03)."),
]

# Public model prices used by the AI economics engine. Verified on the
# provider's own page; other providers are left blank (user must enter).
MODEL_PRICES = [
    dict(model="claude-haiku-5-5", provider="Anthropic", input_per_mtok=0.10, output_per_mtok=0.50, status="VERIFIED",
         url="https://platform.claude.com/docs/en/about-claude/pricing", note="Prompts up to 100,000 tokens"),
    dict(model="claude-sonnet-5-5", provider="Anthropic", input_per_mtok=2.0, output_per_mtok=10.0, status="VERIFIED",
         url="https://platform.claude.com/docs/en/about-claude/pricing", note=""),
    dict(model="claude-opus-5-5", provider="Anthropic", input_per_mtok=4.0, output_per_mtok=20.0, status="VERIFIED",
         url="https://platform.claude.com/docs/en/about-claude/pricing", note=""),
    dict(model="claude-fable-5-2", provider="Anthropic", input_per_mtok=8.0, output_per_mtok=40.0, status="VERIFIED",
         url="https://platform.claude.com/docs/en/about-claude/pricing", note=""),
    dict(model="gemini-3.8-flash", provider="Google", input_per_mtok=None, output_per_mtok=None, status="UNRESOLVED",
         url="https://ai.google.dev/gemini-api/docs/pricing", note="Price table did not parse; enter manually before use"),
    dict(model="qwen-local", provider="Self-hosted (Ollama)", input_per_mtok=None, output_per_mtok=None, status="DERIVED",
         url="", note="Cost per Mtok derived from hardware, power and utilisation assumptions (A-AI-*)"),
]


def facts_by_id() -> dict[str, dict]:
    return {f["fact_id"]: f for f in FACTS}


def headcount_series() -> list[tuple[str, int]]:
    return [("2024-12-31", 217502), ("2025-03-31", 215367), ("2025-06-30", 212804), ("2025-09-30", 210821),
            ("2025-12-31", 205198), ("2026-03-31", 200999), ("2026-06-30", 197466), ("2026-09-30", 194369)]


SEGMENT_FIN = {  # $m, from F07/F08 (9M) and F09 (Q3 2026)
    "CBL": dict(rev_9m_26=30942, rev_9m_25=29243, exp_9m_26=19063, exp_9m_25=18897, rev_q3=10656, exp_q3=6188),
    "CB": dict(rev_9m_26=9474, rev_9m_25=8899, exp_9m_26=4420, exp_9m_25=4634, rev_q3=3236, exp_q3=1400),
    "CIB": dict(rev_9m_26=15711, rev_9m_25=14616, exp_9m_26=7643, exp_9m_25=7089, rev_q3=5008, exp_q3=2454),
    "WIM": dict(rev_9m_26=11871, rev_9m_25=10516, exp_9m_26=9708, exp_9m_25=8824, rev_q3=4104, exp_q3=3286),
    "Corporate": dict(rev_9m_26=-429, rev_9m_25=558, exp_9m_26=900, exp_9m_25=1672, rev_q3=-610, exp_q3=415),
}
