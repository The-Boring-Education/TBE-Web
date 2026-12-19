## 🤖 Local QA: Shiksha Paid Courses C3: Release migrations runner, course pricing migration, bundles drop price

**Verdict: ✅ Ready.** Re-checked at b0fc3d1, the sync with C1, C2 and development. C3's own files only gained two `apps/api/package.json` scripts and a dependency. On the new base, the migration, the Bundle pricing guard and the course page all behave as they did at 582123e.

|           |                                                                                                  |
| --------- | ------------------------------------------------------------------------------------------------ |
| **Build** | `feat/shiksha-paid-courses/c3-pricing-migration` at b0fc3d1                                       |
| **Stack** | Local Mongo, API, Platform                                                                       |
| **Data**  | The migration ran on `tbe_qa_52`: a clone of the local `courses` and `usercourses`, plus 5 edge-case courses and 2 enrollments. The clone was dropped afterwards, and the real `tbe` was not migrated. Bundle import used a throwaway `qa-bundle-c3` course |
| **Users** | `qa-admin@tbe.local` (admin), `qa-learner@tbe.local`                                             |

### Recordings

| Course page on b0fc3d1 |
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

Bundle suites: 44/44 pass (`unit/validation/course-bundle`, `integration/shiksha/course-bundle*`).

### Findings

None.

### Follow-ups (not in scope)

- QA tooling: `qa-db.cjs user --admin` doesn't set `adminusers.isActive`, which the API's admin check needs.

<details><summary>All screenshots</summary>

![](screenshots/1-dry-run.png) ![](screenshots/2-apply.png) ![](screenshots/3-rerun.png) ![](screenshots/4-import-pricing.png) ![](screenshots/5-import-roundtrip.png) ![](screenshots/6-course-page.png) ![](screenshots/6b-course-page-mobile.png)

</details>
