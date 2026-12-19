## 🤖 Local QA: docs: Learner Emails — PRD, per-slice specs, ADR 0004 and glossary (spec-first)

**Verdict: ⚠️ Ready after 1 fix.** Documentation only: the glossary merge is clean, every link and anchor resolves, the specs' claims about today's code hold, and one stale note about #1427 is fixed.

|           |                                                                     |
| --------- | ------------------------------------------------------------------- |
| **Build** | `feat/learner-emails` at 68219f4, fix in a0902a1                    |
| **Stack** | Local Mongo, API, Platform (smoke only: no code changed)            |
| **Data**  | None seeded: the PR changes 12 Markdown files and no code           |
| **Users** | None                                                                |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Specs README and dependency graph render on GitHub, S1–S7 table with blockers | ✅ [shot](screenshots/1-specs-dependency-graph.png) |
| 2 | PRD "PR stacking" note matches the PR (base is now `development`, #1427 merged) | ✅ after fix [before](screenshots/2-prd-stacking-before.png) / [after](screenshots/2-prd-stacking-after.png) |
| 3 | `CONTEXT.md` merge with development's glossary: Learner Emails terms sit after Site control, no conflict markers, terms they lean on (Learning Item, Learning Action, Period Close) are defined | ✅ [shot](screenshots/3-glossary-learner-emails.png) |
| 4 | Links and heading anchors across PRD, ADR, specs and glossary | ✅ 98 links, 0 problems |
| 5 | PRD findings about today's code: `sendCourseCompletionEmail` / `reactivationEmailTemplate` have no callers; Site Settings (`getSiteSettingRecordsFromDB`) are on development | ✅ |
| 6 | Platform home and `/api/v1/site-settings` still load from this build | ✅ [shot](screenshots/4-platform-home.png) |

### Findings (fixed in a0902a1)

| # | Severity | What QA saw | Fix | Regression test |
| - | -------- | ----------- | --- | --------------- |
| 1 | Low | PRD said Site Settings "only exist on the unmerged Site Search branch (#1427)" and this PR "gets retargeted"; #1427 has merged and the PR targets `development`. Specs README said to wait for #1427 too | Reworded both to match | n/a (docs); prettier and link check pass |

| Before | After |
| ------ | ----- |
| ![](screenshots/2-prd-stacking-before.png) | ![](screenshots/2-prd-stacking-after.png) |

### Follow-ups (not in scope)

- The PR body is stale: it still says the PR targets `feat/site-search`, and "How to test manually" step 2 says "ADR 0002" where it means ADR 0004.
- "Daily Period Score" is used in the PRD but isn't a glossary term (Period Score is).

<details><summary>All screenshots</summary>

![](screenshots/1-specs-dependency-graph.png) ![](screenshots/2-prd-stacking-before.png) ![](screenshots/2-prd-stacking-after.png) ![](screenshots/3-glossary-learner-emails.png) ![](screenshots/4-platform-home.png)

</details>
