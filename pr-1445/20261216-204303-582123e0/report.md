## 🤖 Local QA: Shiksha Paid Courses C3: Release migrations runner, course pricing migration, bundles drop price

**Verdict: ✅ Ready.** The runner and the pricing migration did the right thing on a clone of the local data plus every edge case. Bundles with any pricing field get rejected, and a price set in Admin survives export and re-import.

|           |                                                                                                  |
| --------- | ------------------------------------------------------------------------------------------------ |
| **Build** | `feat/shiksha-paid-courses/c3-pricing-migration` at 582123e                                       |
| **Stack** | Local Mongo, API, Platform                                                                       |
| **Data**  | The migration ran on `tbe_qa_1445` (local `courses` + `usercourses` cloned, plus 5 edge-case courses and 2 enrollments), dropped afterwards. Real `tbe` not migrated. Bundle import used a throwaway `qa-bundle-c3` course |
| **Users** | `qa-admin@tbe.local` (admin), `qa-learner@tbe.local`                                             |

### Recordings

| Course page after C3 |
| -------------------- |
| [![course page](videos/01-course-page.gif)](videos/01-course-page.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | `--status` lists the migration as pending. The dry run shows every course with its outcome (Becomes Paid, Becomes Free ×2, Free recorded, Paid unchanged, Free unchanged ×4) and 2,646 enrollments, and writes nothing | ✅ [shot](screenshots/1-dry-run.png) |
| 2 | `--apply` prints "Applied and verified". Data: `isPremium = price > 0` on all 9 courses, 0 enrollments without `enrolledWhileFree`, the explicit `false` left alone, 1 `releasemigrations` record | ✅ [shot](screenshots/2-apply.png) |
| 3 | A second `--apply` prints "Nothing pending". `--force` changes 0 documents, keeps the first `appliedAt` and only updates `lastRun*`. `--env prod --apply` without `--confirm-prod` refuses with exit 1 | ✅ [shot](screenshots/3-rerun.png) |
| 4 | Import with `price`, `compareAtPrice`, `isPremium`, `coupons`, `couponCode`, `featuredCoupon` or `featuredCouponId` → 400 "Pricing is set in Admin, not in a Course Bundle". No token → 401, learner → 403. Course unchanged | ✅ [shot](screenshots/4-import-pricing.png) |
| 5 | A rejected import creates nothing. A new course comes in as a Free Draft. Export leaves out the price Admin set (499), and re-importing with a new title keeps `price: 499, isPremium: true` | ✅ [shot](screenshots/5-import-roundtrip.png) |
| 6 | Shiksha course page still loads for a learner: "100% Free Course", Price Free, no horizontal scroll at 390px | ✅ [shot](screenshots/6-course-page.png) |

Bundle suites: 44/44 pass (`unit/validation/course-bundle`, `integration/shiksha/course-bundle*`).

### Findings

None in this PR.

### Follow-ups (not in scope)

- Courses in local data have no `chapterKey`, so their export can't be re-imported (21 "chapterKey is required" errors). That comes from older data, not C3.
- QA tooling: `qa-db.cjs user --admin` doesn't set `isActive: true`, and the API only treats active admins as admins. It also has a 5-minute admin cache.

<details><summary>All screenshots</summary>

![](screenshots/1-dry-run.png) ![](screenshots/2-apply.png) ![](screenshots/3-rerun.png) ![](screenshots/4-import-pricing.png) ![](screenshots/5-import-roundtrip.png) ![](screenshots/6-course-page.png) ![](screenshots/6b-course-page-mobile.png)

</details>
