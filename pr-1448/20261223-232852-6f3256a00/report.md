## 🤖 Local QA: Learner Emails S4, Daily Nudge

**Verdict: ✅ Ready to merge (after 2 fixes).** S3 has merged and this PR now targets `development`. The `SiteSettingKey` conflict is resolved, and the Next Step now follows the updated S4 spec: required Course Steps only, Mini Projects done by submission, Locked Steps skipped.

|           |                                                                                                                           |
| --------- | ------------------------------------------------------------------------------------------------------------------------- |
| **Build** | `feat/learner-emails-s4-daily-nudge` at 6f3256a (merge of `development` + fixes)                                          |
| **Stack** | Local Mongo, API                                                                                                          |
| **Data**  | Free course (Chapter, optional Chapter, required Mini Project, Chapter); ₹499 Paid Course (Free Preview + 2 Locked Steps) |
| **Users** | `qa-s4-learner@tbe.local`, `qa-s4-admin@tbe.local` (admin, for the preview endpoint)                                      |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Conflict with `development` in `packages/types/src/siteSettings.ts`: kept both `referralSystem` and `dailyNudges` | ✅ |
| 2 | PR diff vs `development` is S4 only | ✅ |
| 3 | Admin preview: the paid course has newer progress, but its next step is Locked, so the nudge uses the free course | ✅ `QA, your next step in QA Node Mini is waiting` |
| 4 | Free course Next Step skips the optional reading and lands on the required Mini Project | ✅ `Continue: Build an API`, link `/shiksha/qa-s4-node/learn?chapterId=<step>` |
| 5 | Progress copy | ✅ after fix: "1 of 3 steps" (was "chapters") |
| 6 | Learner given Full Access (enrolled while free): the paid course becomes their Next Step | ✅ `QA, your next step in QA Paid Course is waiting` |
| 7 | Vitest: learner-emails, course access/progress and site-settings suites, 12 files and 169 tests, plus template unit tests | ✅ |
| 8 | `pnpm --filter @tbe/api run check-types`, ESLint on changed files, pre-commit hook | ✅ |

### Findings (fixed in 019f82a and 6f3256a)

| # | Severity | What QA saw | Fix | Regression test |
| - | -------- | ----------- | --- | --------------- |
| 1 | High | Next Step walked every course step using `isCompleted`, so an optional step (e.g. an optional Mini Project) could be the Next Step, and `done/total` counted optional steps. Paid Courses were never checked for Locked Steps, so a nudge could send a learner to a paywall. Both contradict the updated S4 spec. | Walk required Course Steps with the shared `stepDone`, and skip the course when `decideCourseAccess` says its next step is locked. Ownership comes from one batched payments query, only for paid courses enrolled after they became paid. | `dailyNudge.integration.test.ts`: "walks required Course Steps only…" and "skips a Paid Course whose Next Step is a Locked Step…" (both fail without the fix) |
| 2 | Low | Email said "1 of 3 chapters" when the Next Step was a Mini Project | Course progress reads "x of y steps", as in the spec | `learnerEmails.test.ts` template test |

### Follow-ups (not in scope)

- GitHub Actions is refused org-wide ("account is locked due to a billing issue"), so CI on this head shows as failed without running. Re-run it once billing is fixed.
