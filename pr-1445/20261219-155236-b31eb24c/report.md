## 🤖 Local QA: Shiksha Paid Courses C3: Release migrations runner, course pricing migration, bundles drop price

**Verdict: ✅ Ready.** Re-checked at b31eb24, now rebased on development after C1 merged. The 14 C3 files are the same as at b0fc3d1. On the new base, the migration and the Bundle pricing guard behave as before, and the course page still loads.

|           |                                                                                                  |
| --------- | ------------------------------------------------------------------------------------------------ |
| **Build** | `feat/shiksha-paid-courses/c3-pricing-migration` at b31eb24                                       |
| **Stack** | Local Mongo, API, Platform                                                                       |
| **Data**  | The migration ran on `tbe_qa_76`: a clone of the local `courses` and `usercourses`, plus 5 edge-case courses and 2 enrollments. The clone was dropped afterwards, and the real `tbe` was not migrated. Bundle import used a throwaway `qa-bundle-c3` course |
| **Users** | `qa-admin@tbe.local` (admin), `qa-learner@tbe.local`                                             |

### Recordings

| Course page on b31eb24 |
| ---------------------- |
| [![course page](videos/01-course-page.gif)](videos/01-course-page.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | `--status` shows the migration as pending. The dry run lists all 9 courses with their outcome (1 becomes paid, 2 become free, 1 free recorded, 1 paid unchanged, 4 free unchanged) and 2,646 enrollments, and writes nothing | ✅ [shot](screenshots/1-dry-run.png) |
| 2 | `--apply` prints "Applied and verified". `isPremium = price > 0` on all 9 courses, 0 enrollments still missing `enrolledWhileFree`, the explicit `false` kept, 1 `releasemigrations` record | ✅ [shot](screenshots/2-apply.png) |
| 3 | A second `--apply` prints "Nothing pending". `--force` changes 0 documents and keeps the first `appliedAt`. `--env prod --apply` without `--confirm-prod` refuses with exit 1 | ✅ [shot](screenshots/3-rerun.png) |
| 4 | Each of the 7 pricing fields gets a 400: "Pricing is set in Admin, not in a Course Bundle". No token gets 401, a learner gets 403, and no course is created | ✅ [shot](screenshots/4-import-pricing.png) |
| 5 | A new course comes in as a Free Draft. Export leaves out the 499 price set in Admin, and re-importing with a new title keeps `price: 499, isPremium: true` | ✅ [shot](screenshots/5-import-roundtrip.png) |
| 6 | The Shiksha course page loads for a learner: "100% Free Course", Price Free, no horizontal scroll at 390px | ✅ [shot](screenshots/6-course-page.png) |

Bundle suites: 44/44 pass. `apps/api` type check: 0 errors. ESLint on the changed files: 0 errors, 1 warning. CI on b31eb24 was still pending during this run.

### Findings

None.

### Follow-ups (not in scope)

- QA tooling: `qa-db.cjs user --admin` doesn't set `adminusers.isActive`, which the API's admin check needs.

<details><summary>All screenshots</summary>

![](screenshots/1-dry-run.png) ![](screenshots/2-apply.png) ![](screenshots/3-rerun.png) ![](screenshots/4-import-pricing.png) ![](screenshots/5-import-roundtrip.png) ![](screenshots/6-course-page.png) ![](screenshots/6b-course-page-mobile.png)

</details>
