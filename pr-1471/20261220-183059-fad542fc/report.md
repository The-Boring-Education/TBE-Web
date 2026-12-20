## 🤖 Local QA: Shiksha Paid Courses C17: Exercise purchase and retry in Playwright

**Verdict: ✅ Ready.** After the rebase onto development, the landing page's Back to Courses and curriculum links still move in-app, and finishing on a mini project keeps "+30 points" above the finish screen. The points match the data.

|           |                                                              |
| --------- | ------------------------------------------------------------ |
| **Build** | `feat/shiksha-paid-courses/c17-fullstack-journey` at fad542f |
| **Stack** | Local Mongo, API, Platform                                   |
| **Data**  | Seeded free course `qa-c17-finish`: one chapter, then a required mini project |
| **Users** | `qa-learner@tbe.local` (not admin)                           |

This head rebases the stack onto development (C1 to C14 merged). The PR's own product diff is unchanged since 881e222. The new base only changes the API's webinar certificates and preview origins, which this flow doesn't use.

**CI:** every check on this head shows `fail` in about 10 s because GitHub didn't start the jobs ("your account is locked due to a billing issue"). No test ran; the code didn't fail them.

### Recordings

| Landing to learn | Finish on a mini project | Mobile Back to Courses |
| ---------------- | ------------------------ | ---------------------- |
| [![landing](videos/01-landing-nav.gif)](videos/01-landing-nav.mp4) | [![finish](videos/02-finish-mini-project.gif)](videos/02-finish-mini-project.mp4) | [![mobile](videos/03-mobile-landing-back.gif)](videos/03-mobile-landing-back.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Landing page shows "← Back to Courses" (→ `/shiksha/explore`); clicking curriculum step 1 opens the learn page without a full reload (window marker kept) | ✅ |
| 2 | Submitting the last (required) mini project shows "Mini Project completed! +30 points" above "You completed QA Mini Project Finish!" and the certificate; opening step 1 clears it. Data: submission saved, one `COMPLETE_COURSE_MINI_PROJECT` 30-point event, one certificate | ✅ |
| 3 | 390 px landing: no horizontal scroll, Back to Courses goes to Explore Shiksha Courses client-side | ✅ |
| 4 | Footer section headings are `h2` (Products, Tools, Company), no `h4` left, social links keep their aria-labels | ✅ |

API: `PUT /user/shiksha/course/submission` returns 401 logged out and 403 before enrolling.

### Findings

None in this PR's changes.

### Follow-ups (not in scope)

- Enrolling in a free course still writes two `ENROLL_COURSE` point events (50 each) for one enrollment.
- A free course's `isFreePreview` chapter shows locked before enrolling.
- CI needs the GitHub billing lock cleared, then a rerun.

<details><summary>All screenshots</summary>

![](screenshots/01a-landing-back-link.png)
![](screenshots/01b-landing-curriculum.png)
![](screenshots/01c-learn-after-step-click.png)
![](screenshots/02a-project-form.png)
![](screenshots/02b-finish-award.png)
![](screenshots/03a-landing-mobile.png)
![](screenshots/03b-back-to-courses-mobile.png)
![](screenshots/04-footer-headings.png)

</details>
