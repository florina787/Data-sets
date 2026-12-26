# Official rules and constraints

Source: the [Rules](https://www.kaggle.com/competitions/generalist-gaming-agent/rules) and Data pages and host replies, read 2026-12-26 (quality A). This is a working summary, not legal advice.

## 1. Our status

**The rules have not been accepted for this account, so we are not entered.** Kaggle refuses the 725 competition files (774 MB) with "You must accept this competition's rules". Accepting is a binding step that only the account holder should take. Until then the harness (`gga/`) and `submission/agent.py` cannot be inspected, and facts that depend on them are marked [R].

## 2. Allowed and not allowed

| Topic | Rule | Consequence |
|---|---|---|
| External data and models | Allowed if public and free, or within the "reasonableness" standard | Open weights are usable |
| Internet at scoring | Off | No API of any kind at run time |
| Automated ML tools | Allowed | – |
| Competition Data | Must not be given to non-participants (B.4b) | Never commit the kit, game files or `games.json` to a public repository |
| Code sharing | No private sharing outside the team; public sharing goes on Kaggle | See section 5 |
| Accounts | One per person | – |
| Winner licence | Own code under MIT; incompatible pretrained models and input data are carved out (B.5a) | Keep third-party parts separate |
| Winner delivery | Training and inference code, documentation, reproducible run | Log seeds, versions and data from day one |
| Eligibility | Sanctioned-region exclusions, tax forms, guardian forms for minors | The entrant must self-check |

## 3. Host rulings that matter

| Ruling | Source |
|---|---|
| Unmodified serving engines (SGLang, vLLM) are ordinary third-party tools; document the exact version | [#763335](https://www.kaggle.com/competitions/generalist-gaming-agent/discussion/763335), 2026-12-18 |
| Apache-2.0 code from public notebooks may stay as clearly separated components with its notices. It cannot be relicensed as MIT | same |
| **A straight or minimal copy of a public notebook is not eligible for prizes** (C.14a) | same |
| Public notebooks with no licence statement grant no rights. Do not copy them into a prize entry without permission | [#768887](https://www.kaggle.com/competitions/generalist-gaming-agent/discussion/768887), 2026-12-18 |
| Submission limit cut to 1 per day because of the GPU queue | [#771151](https://www.kaggle.com/competitions/generalist-gaming-agent/discussion/771151), 2026-12-21 |
| A reply must arrive within about 130 ms to catch the next decision point | [#769176](https://www.kaggle.com/competitions/generalist-gaming-agent/discussion/769176), 2026-12-20 |

**[Rec]** Write our own harness from a clean start. Use public Apache-2.0 components only where they are infrastructure (the serving build), kept in a separate folder with notices.

## 4. Not answered by the hosts

1. **Learning across games.** The Data page says memories and context are kept across games to test continual learning, so text or code memory looks intended. Whether *weight updates* across games are allowed is unanswered ([#770839](https://www.kaggle.com/competitions/generalist-gaming-agent/discussion/770839)). Plan without weight updates.
2. **Qwen Community License.** The leading open model uses it. It looks compatible with the B.5a carve-out, but no host has confirmed ([#770253](https://www.kaggle.com/competitions/generalist-gaming-agent/discussion/770253)). Keep an Apache-2.0 or MIT fallback model running.
3. **Non-commercial models** such as NitroGen ([#765399](https://www.kaggle.com/competitions/generalist-gaming-agent/discussion/765399)). Avoid them.
4. Failed runs are said to count against the daily limit, but only by a community member.

## 5. Team merging

The merge cap is (days elapsed × current daily limit), now about 1 per day. Two teams with 119 + 18 submissions were blocked at a cap of 31 ([#771653](https://www.kaggle.com/competitions/generalist-gaming-agent/discussion/771653)). **An entrant with few submissions is therefore an unusually easy merge partner**, but only with a team that is itself under the cap. The deadline is 2027-02-22.

## 6. Permitted ways to gain, and lines we will not cross

Permitted: using `skip` and timed `sequence` programs, banking the best score and then taking risks (if best-value scoring is confirmed), keeping memory across games, choosing the two final entries for diversity, and submitting with the visible games skipped to measure hidden games directly.

Not acceptable: reading game state or source during scoring, tampering with the browser or clock, trying to identify the hidden games from the benchmark site's screenshots, multiple accounts, or private code sharing.
