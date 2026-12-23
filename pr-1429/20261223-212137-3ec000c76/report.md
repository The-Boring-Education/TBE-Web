## 🤖 Local QA: docs: Learner Emails (PRD, per-slice specs, ADR 0004 and glossary)

**Verdict: ✅ Ready to merge.** The `CONTEXT.md` conflict is resolved, the specs now match the Course Step model on `development`, Prettier and link checks pass, and the diff is docs-only. GitHub Actions can't run right now because the org account is locked for billing (see below).

|           |                                                                                       |
| --------- | ------------------------------------------------------------------------------------- |
| **Build** | `feat/learner-emails` at 3ec000c (merge of `development` at 6a6e806)                  |
| **Stack** | None needed: no code changes. Rendered docs checked on GitHub; lint and tsc run locally |
| **Data**  | None seeded                                                                           |
| **Users** | None                                                                                  |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Merge `development` (122 commits behind): only `CONTEXT.md` conflicted. Both sides kept: Shiksha Courses terms, relationships and ambiguities, then Learner Emails | ✅ [shot](screenshots/5-context-merged-glossary.png) |
| 2 | PR diff vs `development` is docs-only (`CONTEXT.md` + 11 files under `docs/`) | ✅ after fix (finding 2) |
| 3 | Prettier on every changed Markdown file (reviewer's ask) | ✅ already formatted |
| 4 | Relative links and heading anchors (GitHub slug rules) | ✅ 98 links, 0 problems |
| 5 | ADR 0004 still free: `development` has 0001/0002/0006–0008, open PRs use 0003, 0005, 0009, 0010 | ✅ |
| 6 | Specs' claims about today's code, checked against `development` | ⚠️ → ✅ after fix (finding 1) |
| 7 | `pnpm run lint` (23/23) and `pnpm --filter @tbe/api run check-types` locally, plus the pre-commit hook | ✅ |
| 8 | PR body: stale "stacked on `feat/site-search`" note and an "ADR 0002" reference | ✅ updated |

### Findings (fixed in b9ee023 and 3ec000c)

| # | Severity | What QA saw | Fix |
| - | -------- | ----------- | --- |
| 1 | High (spec) | Since this PR was written, `development` added Course Steps. A course is finished when every **required** step is done, and a required Mini Project is finished by `PUT /user/shiksha/course/submission`. S1 only hooked the chapter-toggle route, so a course ending on a required Mini Project would never send a Completion Email. S4's Next Step walked "chapters" and could point at an optional step or a paywalled Locked Step. | **S1:** hook the shared course-progress service, which covers both routes. Send only when the request moves the course from not complete to complete, so an optional or edited submission never sends a late email. Tests 11–13 added. **S4, PRD, contracts and glossary:** the Next Step is the first unfinished *required* step, a Paid Course whose next step is Locked is skipped, and progress reads "x of y steps" (product decisions confirmed by the PR owner). [S1](screenshots/3-s1-completion-detection.png) · [S4](screenshots/4-s4-next-step.png) |
| 2 | Low | The pre-commit `lint-staged` hook reformatted a development file (`admin/shiksha/compile.ts`) while staging the merge, which pulled code into a docs PR | Restored the file byte-for-byte to `development` |

### Follow-ups (not in scope)

- **GitHub Actions is blocked org-wide:** "The job was not started because your account is locked due to a billing issue". This affects `development` too. Every check on 3ec000c shows as failed without running. Re-run the checks once billing is fixed. The previous head, a0902a1, passed every check.
- The stacked implementation PRs (#1441 → #1444 → #1446 → #1448) were written against the old chapter-only rule. They should merge this branch and follow the updated S1/S4 (Mini Project submissions, required steps only, Locked Steps skipped).

<details><summary>All screenshots</summary>

![S1 completion detection](screenshots/3-s1-completion-detection.png)
![S4 Next Step](screenshots/4-s4-next-step.png)
![Merged glossary](screenshots/5-context-merged-glossary.png)

</details>
