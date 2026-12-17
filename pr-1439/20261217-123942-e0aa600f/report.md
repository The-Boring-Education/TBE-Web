## 🤖 Local QA: Shiksha Paid Courses C1: Lock paid content (Course Access and Free Preview)

**Verdict: ✅ Ready.** Paid chapter content stays on the server for anyone without access, the Locked Step card and Buy now link work, and existing learners keep everything.

|           |                                              |
| --------- | -------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c1-course-access` at e0aa600 |
| **Stack** | Local Mongo, API, Platform |
| **Data**  | `qa-paid-js-1439`: a 4-chapter clone of a real course at ₹499, chapter 1 a Free Preview |
| **Users** | `qa-learner@tbe.local` (new, enrolls during QA), `qa-legacy@tbe.local` (enrollment without `enrolledWhileFree`) |

### Recordings

| New learner: preview and locked step | Legacy learner: full access |
| --- | --- |
| [![a](videos/01-new-learner-preview-and-locked.gif)](videos/01-new-learner-preview-and-locked.mp4) | [![b](videos/02-legacy-learner-full-access.gif)](videos/02-legacy-learner-full-access.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Logged out, `GET /shiksha?slug=` and `/shiksha/[id]`: no chapter has `content`, all 4 in `lockedStepIds`; `?userId=<enrolled learner>` changes nothing; search entry has no content, `isPremium: true` | ✅ |
| 2 | Overview for a new learner shows ₹499 and "Enroll free to preview"; enrolling writes one `usercourses` row with `enrolledWhileFree: false` ([01a](screenshots/01a-course-overview.png), [01b](screenshots/01b-after-enroll.png)) | ✅ |
| 3 | Preview chapter readable; chapter 2 shows the Locked Step card, ₹499, Buy now → `/checkout?productType=SHIKSHA&productId=…&next=…chapterId=…`; SSR props carry content for chapter 1 only; fits 390px ([01c](screenshots/01c-preview-chapter.png), [01d](screenshots/01d-locked-step-card.png), [02a](screenshots/02a-mobile-locked-step.png)) | ✅ |
| 4 | `PATCH /user/shiksha/course` on a locked chapter → 403, unknown chapter → 404, body `userId` of another learner → 403; preview chapter completes; locked chapter stays incomplete in the DB | ✅ |
| 5 | Legacy learner (no `enrolledWhileFree`) gets `ENROLLED_WHILE_FREE`, reads chapter 2 with no lock ([03a](screenshots/03a-legacy-learner-chapter-2.png)) | ✅ |
| 6 | `PUT /shiksha/[id]` → 401 logged out, 403 as a learner; price stays 499 | ✅ |

### Findings

None.

<details><summary>All screenshots</summary>

![](screenshots/01a-course-overview.png)
![](screenshots/01b-after-enroll.png)
![](screenshots/01c-preview-chapter.png)
![](screenshots/01d-locked-step-card.png)
![](screenshots/02a-mobile-locked-step.png)
![](screenshots/03a-legacy-learner-chapter-2.png)

</details>
