## 🤖 Local QA: Learner Emails S1: Completion Email tracer bullet: finishing a course

**Verdict: ⚠️ Ready after 1 fix.** Finishing a course sends one Completion Email, and only one, but legacy enrollments got "You finished" after their first chapter. Fixed in 50b5e2f.

|           |                                                                                                                      |
| --------- | -------------------------------------------------------------------------------------------------------------------- |
| **Build** | `feat/learner-emails-s1-completion-email-course` at 80b363c, fix 50b5e2f                                              |
| **Stack** | Local Mongo, API, Platform, Admin. Email service pointed at a local stub; `LEARNER_EMAIL_RECIPIENTS` = the QA learners |
| **Data**  | Two QA courses cloned from Logic Building (2 and 3 chapters); a legacy-shaped enrollment with `chapters: []`         |
| **Users** | `qa-learner@tbe.local`, `qa-legacy@tbe.local`, `qa-admin@tbe.local` (admin)                                          |

### Recordings

| Switch off | Switch on: one email | Email and unsubscribe | Legacy enrollment (before) | Legacy enrollment (after) |
| --- | --- | --- | --- | --- |
| [![a](videos/01-switch-off.gif)](videos/01-switch-off.mp4) | [![b](videos/03-completion-email.gif)](videos/03-completion-email.mp4) | [![c](videos/04-email-unsubscribe.gif)](videos/04-email-unsubscribe.mp4) | [![d](videos/05-legacy-enrollment.gif)](videos/05-legacy-enrollment.mp4) | [![e](videos/05-legacy-enrollment-after.gif)](videos/05-legacy-enrollment-after.mp4) |

### Results

| # | Check | Result |
| --- | --- | --- |
| 1 | Switch off by default: finishing a course shows "Course completed" and sends nothing; no `learneremaildeliveries` row (only the existing welcome email on enroll) | ✅ |
| 2 | Admin Site Settings shows **Completion Emails** (Off), asks to confirm, turns On and stores `completionEmails: true` | ✅ |
| 3 | Switch on: re-finishing the course sends one email; un-tick and re-tick twice sends nothing more; one `SENT` row, `attempts: 1` | ✅ |
| 4 | The email: "🏆 You finished QA Logic & <Loops>!", "Hi QA", name escaped in the HTML, certificate / explore / unsubscribe links point at localhost | ✅ |
| 5 | Unsubscribe link: "You're unsubscribed", `emailPreferences.completionEmails: false`; tampered token 400, DELETE 405 | ✅ |
| 6 | Legacy enrollment (`chapters: []`): ticking 1 of 3 chapters sent the Completion Email | ❌ → ✅ fixed |
| 7 | Admin preview: 401 logged out or bad secret, 403 learner, 200 `{to, subject, html}` for admin, 400 bad kind, 404 unknown course; no ledger row, nothing sent | ✅ |

### Findings (fixed in 50b5e2f)

| # | Severity | What QA saw | Fix | Regression test |
| --- | --- | --- | --- | --- |
| 1 | High | 53 enrollments in the data have no chapter rows. On those, `UserCourse.isCompleted` turns true after one tick, so the learner got "🏆 You finished" at 1/3 with the certificate still locked, and the once-ever ledger row was used up | `notifyCourseCompleted` checks that every chapter of the course is ticked (`hasFinishedEveryCourseChapterInDB`) before it sends | `completionEmail.integration.test.ts`: "waits for every course chapter on a legacy enrollment with no chapter rows" (red without the fix) |

| Before | After |
| --- | --- |
| ![](screenshots/05a-legacy-one-of-three.png) | ![](screenshots/05b-legacy-one-of-three-after.png) |

### Follow-ups (not in scope)

- `UserCourse.isCompleted` itself is still wrong on legacy enrollments (1/3 shows `isCompleted: true` in the DB), which predates this PR.
- The Completion Emails description says "a course or interview sheet"; S1 only sends for courses.

<details><summary>All screenshots</summary>

![](screenshots/01a-course-finished-switch-off.png)
![](screenshots/02a-site-settings-confirm.png)
![](screenshots/02b-site-settings-completion-on.png)
![](screenshots/03a-retick-no-second-email.png)
![](screenshots/04a-completion-email.png)
![](screenshots/04b-unsubscribed.png)
![](screenshots/05a-legacy-one-of-three.png)
![](screenshots/05b-legacy-one-of-three-after.png)
![](screenshots/05c-legacy-three-of-three-after.png)
![](screenshots/06a-admin-preview.png)

</details>
