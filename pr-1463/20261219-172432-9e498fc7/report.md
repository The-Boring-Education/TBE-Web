## 🤖 Local QA: Shiksha Paid Courses C10: Show the certificate and projects at finish

**Verdict: ✅ Ready.** At 9e498fc the finish screen, Projects Built, resume, LinkedIn share and the certificate preview fix from 2af041f9 all hold after the stack merges.

|           |                                              |
| --------- | -------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c10-finish-screen` at 9e498fc |
| **Stack** | Local Mongo, API, Platform                   |
| **Data**  | QA course `qa-c10-finish`: 2 required chapters, 2 optional Mini Projects |
| **Users** | `qa-c10-learner@tbe.local` (learner, not admin) |

The merges since the last run (C1 to C9 and development) changed checkout code only; the PR's own files are as they were after 2af041f9.

### Recordings

| Finishing the course | Submitting a skipped project |
| -------------------- | ---------------------------- |
| [01-finish-course](videos/01-finish-course.webm) | [02-submit-project](videos/02-submit-project.webm) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Course page midway: Required steps 1/2, Projects Built 0 of 2, Continue opens "The last chapter" | ✅ |
| 2 | Marking the last chapter done opens the finish screen; the certificate preview reads cleanly; usercourse `isCompleted`, one certificate | ✅ |
| 3 | Submit the todo project, revisit via "Your certificate": Projects Built 1 of 2, repo and live links match the saved submission, "Build it now" for the weather app | ✅ |
| 4 | Share on LinkedIn opens linkedin.com with the certificate link; one SOCIAL_SHARE point event | ✅ |
| 5 | Course page after finishing: 2/2, Projects Built 1 of 2, "Your certificate" → `?finish=1`, Continue opens the weather project | ✅ |
| 6 | Phone 390px: finish screen fits, no sideways scroll | ✅ |
| – | API: progress PATCH with another user's `userId` → 403 | ✅ |

### Follow-ups (not in scope)

- On desktop the "Rate your experience" popup shows on completion and covers part of "Share on LinkedIn" until closed.
- On phones the floating "Chapters (4)" button sits over the certificate while scrolling.

<details><summary>All screenshots</summary>

![](screenshots/01-course-page-midway.png)
![](screenshots/02-finish-screen.png)
![](screenshots/03-finish-projects-1-of-2.png)
![](screenshots/04-course-page-complete.png)
![](screenshots/05-finish-screen-mobile.png)

</details>
