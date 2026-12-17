## 🤖 Local QA: Shiksha Paid Courses C2: Admin course editor

**Verdict: ✅ Ready.** The editor creates a free draft, adds and reorders steps, refuses a crossed-out price below the price (in the form and the API), saves whole-rupee prices and publishes from the header.

|           |                                                                    |
| --------- | ------------------------------------------------------------------ |
| **Build** | `feat/shiksha-paid-courses/c2-course-editor` at 3814ddb            |
| **Stack** | Local Mongo, API, Admin                                            |
| **Data**  | One course made in the editor (`qa-paid-editor-course`) and one through the API (`qa-api-course`), both tagged `qaSeed` |
| **Users** | `qa-admin@tbe.local` (admin), `qa-learner@tbe.local` (non-admin, API checks) |

### Recordings

| Create course | Steps and reorder | Pricing | Publish |
| --- | --- | --- | --- |
| [![create](videos/01-create-course.gif)](videos/01-create-course.mp4) | [![steps](videos/02-steps-reorder.gif)](videos/02-steps-reorder.mp4) | [![pricing](videos/03-pricing.gif)](videos/03-pricing.mp4) | [![publish](videos/04-publish.gif)](videos/04-publish.mp4) |

### Results

| # | Check | Result |
| --- | --- | --- |
| 1 | New course: only Details & Price is enabled, empty price shows a Free Course badge, Create course stores `price: 0`, `isPremium: false`, `DRAFT` and opens `?tab=steps` ([shot](screenshots/01a-new-course-free.png), [shot](screenshots/01b-created-steps-tab.png)) | ✅ |
| 2 | Steps: three added (15 min, Optional, 30 min) with Preview, Optional and duration badges; moving step 3 to the top saves via `PATCH /admin/content-order` and the order holds after a reload, in the page and in Mongo ([shot](screenshots/02b-three-steps.png), [shot](screenshots/02c-reordered-after-reload.png)) | ✅ |
| 3 | Price 499 with crossed-out 199: inline "Crossed-out price must be 0 or at least the price", no request sent, course unchanged. Crossed-out 999: "Course updated", Paid Course badge, Mongo has `price: 499`, `compareAtPrice: 999`, `isPremium: true`; the list shows ₹499 and 3 steps ([shot](screenshots/03a-low-crossed-out-error.png), [shot](screenshots/03b-paid-saved.png), [shot](screenshots/03c-list-price.png)) | ✅ |
| 4 | Header status control: Draft → Published shows "Course is now published", Mongo has `PUBLISHED` ([shot](screenshots/04a-published-header.png)) | ✅ |
| 5 | API: create is 401 logged out and 403 for a non-admin; 400 with a clear message for price `9.5`, `-1`, `"499"`, crossed-out below price and fractional crossed-out; a body `isPremium: false` with price 499 is stored as `true`; `PATCH {price: 1999}` against a stored crossed-out 999 is a 400; `price: 0, compareAtPrice: null` makes it free again | ✅ |

### Findings

None in this PR.

### Follow-ups (not in scope)

- At 390px the admin sidebar stays full width and squeezes every page, the editor included ([editor](screenshots/05b-steps-mobile.png), same on the untouched [Users page](screenshots/05c-users-mobile-existing.png)).
- The step dialog still says "Add New Chapter" / "Chapter Title" / "Add Chapter" while the tab and list say "Steps".
- `POST /shiksha` without `liveOn` answers 500 "Course not added" (a Mongoose validation error) rather than a 400; the editor always sends it.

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
![](screenshots/05a-editor-mobile.png)
![](screenshots/05b-steps-mobile.png)
![](screenshots/05c-users-mobile-existing.png)

</details>
