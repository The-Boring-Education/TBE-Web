## 🤖 Local QA: Shiksha Paid Courses C10: Show the certificate and projects at finish

**Verdict: ⚠️ Ready after fixes.** The finish screen, Projects Built, resume and share all work; the certificate preview overlapped its own text on desktop, fixed in 2af041f9.

|           |                                              |
| --------- | -------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c10-finish-screen` at 1078d8f, then 2af041f9 |
| **Stack** | Local Mongo, API, Platform                   |
| **Data**  | QA course `qa-c10-finish`: 2 required chapters, 2 optional Mini Projects |
| **Users** | `qa-c10-learner@tbe.local` (learner, not admin) |

### Recordings

| Finishing the course | Submitting a skipped project |
| -------------------- | ---------------------------- |
| [01-finish-course](videos/01-finish-course.webm) | [02-submit-project](videos/02-submit-project.webm) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Course page midway: "Required steps 1/2", "Projects Built 0 of 2", Continue opens "The last chapter" | ✅ |
| 2 | Marking the last required chapter done opens the finish screen: certificate, Projects Built 0 of 2, two "Build it now"; usercourse `isCompleted`, one certificate created | ✅ |
| 3 | Submit the todo project, revisit via "Your certificate": Projects Built 1 of 2, GitHub repo + Live demo links match the saved submission, "Build it now" for the weather app | ✅ |
| 4 | Course page after finishing: 2/2, Projects Built 1 of 2, "Your certificate" → `?finish=1`, Continue opens the unsubmitted weather project | ✅ |
| 5 | Share on LinkedIn: opens linkedin.com with "I completed QA Finish Line Course…" and the certificate link; SOCIAL_SHARE +15 point event saved | ✅ |
| 6 | Certificate preview on the finish screen | ⚠️ fixed |
| 7 | Phone 390px: finish screen fits, no horizontal scroll | ✅ |

### Findings (fixed in 2af041f9)

| # | Severity | What QA saw | Fix | Regression test |
| - | -------- | ----------- | --- | --------------- |
| 1 | Medium | The preview sits in a 448px box but keeps the certificate's viewport-sized text (`lg:text-[2.5rem]`), so on desktop "QA Learner" covers "This certificate is proudly presented to:" and the course name covers "on". Download snapshots the same element, so the PNG would carry the overlap too. | `.certificate-preview` is a size container; name, course and date scale in `cqw` (same proportions as the full certificate page, which is unchanged at 40px). | `shikshaFinish.test.tsx`: "scales the certificate text to the small preview instead of the viewport" (red without the fix) |

| Before | After |
| ------ | ----- |
| ![](screenshots/02b-finish-screen-projects.png) | ![](screenshots/05b-certificate-preview-after.png) |

### Follow-ups (not in scope)

- On phones the floating "Chapters (4)" button can sit over "View certificate" while scrolling (existing button on the learn page).
- While the finish screen shows, the sidebar still highlights chapter 1 as the current step.

<details><summary>All screenshots</summary>

![](screenshots/01-course-page-midway.png)
![](screenshots/02-finish-screen.png)
![](screenshots/02b-finish-screen-projects.png)
![](screenshots/03-finish-projects-1-of-2.png)
![](screenshots/04-course-page-complete.png)
![](screenshots/05b-certificate-preview-after.png)
![](screenshots/06-finish-screen-mobile.png)

</details>
