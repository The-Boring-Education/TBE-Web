## 🤖 Local QA: Shiksha Paid Courses C1: Lock paid content (Course Access and Free Preview)

**Verdict: ✅ Ready.** With #1412 and #1426 now merged in, a learner who isn't entitled still gets no paid chapter content, Buy now → Cashfree sandbox unlocks the course, and learners enrolled before the price keep everything.

|           |                                              |
| --------- | -------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c1-course-access` at c5442b2 |
| **Stack** | Local Mongo, API, Platform, Cashfree sandbox |
| **Data**  | `qa-paid-js-1439`: a 4-chapter copy of a real course at ₹499, chapter 1 a Free Preview |
| **Users** | `qa-learner` (enrolls, then buys), `qa-legacy` (enrollment without `enrolledWhileFree`), `qa-mobile` (enrolled after the price), `qa-buyer` (not enrolled), all `@tbe.local` |

### Recordings

| New learner: preview and locked | Buy now → unlocked | Legacy learner |
| --- | --- | --- |
| [![a](videos/01-new-learner-preview-and-locked.gif)](videos/01-new-learner-preview-and-locked.mp4) | [![b](videos/02-buy-now-to-unlocked.gif)](videos/02-buy-now-to-unlocked.mp4) | [![c](videos/03-legacy-learner-full-access.gif)](videos/03-legacy-learner-full-access.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Logged out, `GET /shiksha?slug=` and `/shiksha/[id]`: no chapter `content`, 4 `lockedStepIds`; `?userId=<legacy learner>` changes nothing; search entry has no content and `isPremium: true`; `PUT /shiksha/[id]` 401 logged out, 403 as a learner, price stays 499 | ✅ |
| 2 | New learner: overview shows ₹499 and "Enroll free to preview"; enrolling writes one `usercourses` row with `enrolledWhileFree: false`; chapter 1 readable, chapter 2 shows the Locked Step card with Buy now → `/checkout?productType=SHIKSHA&productId=…&next=…`; SSR props carry content for chapter 1 only ([01a](screenshots/01a-course-overview.png), [01c](screenshots/01c-preview-chapter.png), [01d](screenshots/01d-locked-step-card.png)) | ✅ |
| 3 | Buy now → checkout ₹499 → sandbox Net Banking SUCCESS → back on chapter 2, open. One payment `SUCCESS` / `fulfillmentStatus: DONE`, access `PURCHASE`, all 4 chapters with content, chapter 2 can be completed; a second `create-order` → 409 "You already own this product", no new payment ([02a](screenshots/02a-checkout.png), [02c](screenshots/02c-after-payment.png)) | ✅ |
| 4 | `PATCH /user/shiksha/course` on a locked chapter as a non-owner → 403, no `usercourses` row written | ✅ |
| 5 | Legacy learner gets `ENROLLED_WHILE_FREE` and reads chapter 2 with no lock or Buy link ([03a](screenshots/03a-legacy-learner-chapter-2.png)) | ✅ |
| 6 | Locked Step card at 390px, no horizontal scroll ([04a](screenshots/04a-mobile-locked-step.png)) | ✅ |

### Findings

None in this PR.

### Follow-ups (not in scope)

- Checkout names the item just "Course" (and the Cashfree page says "Business Name") instead of the course title. The checkout page comes from #1426.

<details><summary>All screenshots</summary>

![](screenshots/01a-course-overview.png)
![](screenshots/01b-after-enroll.png)
![](screenshots/01c-preview-chapter.png)
![](screenshots/01d-locked-step-card.png)
![](screenshots/02a-checkout.png)
![](screenshots/02b-cashfree.png)
![](screenshots/02c-after-payment.png)
![](screenshots/03a-legacy-learner-chapter-2.png)
![](screenshots/04a-mobile-locked-step.png)

</details>
