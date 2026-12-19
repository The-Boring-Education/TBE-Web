## 🤖 Local QA: Shiksha Paid Courses C2: Admin course editor

**Verdict: ✅ Ready.** After the sync with development (7801f2c), the editor still creates a free draft, keeps the step order, refuses a crossed-out price below the price (in the form and the API), saves whole-rupee prices and publishes. The platform course page shows the editor's ₹499 with ₹999 crossed out.

|           |                                                                    |
| --------- | ------------------------------------------------------------------ |
| **Build** | `feat/shiksha-paid-courses/c2-course-editor` at 7801f2c            |
| **Stack** | Local Mongo, API, Platform, Admin                                  |
| **Data**  | One course made in the editor (`qa-paid-editor-course`, 3 steps) and one through the API (`qa-api-course`), both tagged `qaSeed` |
| **Users** | `qa-admin@tbe.local` (admin), `qa-learner@tbe.local` (non-admin) |

The editor files are unchanged since 3814ddb. The sync only touched `App.tsx` (new Pricing and Purchases routes), API interface types and `@tbe/constants` exports, so this run replays the editor journey and adds a check on the platform's course page.

### Recordings

| Create course | Steps and reorder | Pricing | Publish | Platform course page |
| --- | --- | --- | --- | --- |
| [![create](videos/01-create-course.gif)](videos/01-create-course.mp4) | [![steps](videos/02-steps-reorder.gif)](videos/02-steps-reorder.mp4) | [![pricing](videos/03-pricing.gif)](videos/03-pricing.mp4) | [![publish](videos/04-publish.gif)](videos/04-publish.mp4) | [![platform](videos/05-platform-price.gif)](videos/05-platform-price.mp4) |

### Results

| # | Check | Result |
| --- | --- | --- |
| 1 | New course: only Details & Price is enabled, an empty price shows Free Course, and Create course stores `price: 0`, `isPremium: false`, `DRAFT`, then opens `?tab=steps` ([shot](screenshots/01a-new-course-free.png), [shot](screenshots/01b-created-steps-tab.png)) | ✅ |
| 2 | Steps: three added (15 min, Optional, 30 min) with Preview, Optional and duration badges. Moving step 3 to the top keeps that order after a reload, in the page and in Mongo ([shot](screenshots/02b-three-steps.png), [shot](screenshots/02c-reordered-after-reload.png)) | ✅ |
| 3 | Price 499 with crossed-out 199 shows an inline error, sends nothing and leaves the course unchanged. With crossed-out 999 it saves `price: 499`, `compareAtPrice: 999`, `isPremium: true`, shows Paid Course, and the list shows ₹499 ([shot](screenshots/03a-low-crossed-out-error.png), [shot](screenshots/03b-paid-saved.png), [shot](screenshots/03c-list-price.png)) | ✅ |
| 4 | The header status control publishes: "Course is now published", and Mongo has `PUBLISHED` ([shot](screenshots/04a-published-header.png)) | ✅ |
| 5 | On the platform as a learner, `/shiksha/qa-paid-editor-course` shows ₹499 with ₹999 struck through, in the hero and the curriculum. Steps follow the editor's order; the Free Preview stays on QA Step One, as the contract's per-step `isFreePreview` says, and the others are locked ([shot](screenshots/05a-platform-course-price.png), [shot](screenshots/05b-platform-curriculum.png)) | ✅ |
| 6 | API: create is 401 logged out and 403 for a non-admin, and an update by a non-admin is also 403. It returns 400 with a clear message for price `9.5`, `-1`, `"499"`, a crossed-out price below the price and a fractional crossed-out price. A body `isPremium: false` with price 499 is stored as `true`. `PATCH {price: 1999}` against a stored crossed-out 999 is a 400, and `price: 0, compareAtPrice: null` makes the course free again (`api-checks.txt`) | ✅ |

### Findings

None in this PR.

### Follow-ups (not in scope)

- The platform's course hero shows a hardcoded "Master problem-solving and fundamental software engineering concepts…" instead of the course's description (`packages/components/src/containers/Page/Course/CourseHeroContainer.tsx:331`).
- Reordering steps doesn't move Free Preview. If an admin moves a new step above the preview, the course opens on a locked step. This matches the contract, but the editor could warn about it.
- The step dialog still says "Chapter" while the tab says "Steps".
- At 390px the admin sidebar squeezes every admin page (seen in the last run, unchanged by this PR).

<details><summary>All screenshots</summary>

![](screenshots/01a-new-course-free.png)
![](screenshots/01b-created-steps-tab.png)
![](screenshots/02a-step-form.png)
![](screenshots/02b-three-steps.png)
![](screenshots/02c-reordered-after-reload.png)
![](screenshots/03a-low-crossed-out-error.png)
![](screenshots/03b-paid-saved.png)
![](screenshots/03c-list-price.png)
![](screenshots/04a-published-header.png)
![](screenshots/05a-platform-course-price.png)
![](screenshots/05b-platform-curriculum.png)

</details>
