## 🤖 Local QA: Learner Emails S1: Completion Email tracer bullet: finishing a course

**Verdict: ✅ Ready.** After the merge with development and the `$eq` lookups, finishing a course still sends one Completion Email, old enrollments wait for every chapter, and unsubscribe and the admin preview work.

|           |                                                                                                                        |
| --------- | ---------------------------------------------------------------------------------------------------------------------- |
| **Build** | `feat/learner-emails-s1-completion-email-course` at 0f11f7c                                                             |
| **Stack** | Local Mongo, API, Platform. Email service pointed at a local stub; `LEARNER_EMAIL_RECIPIENTS` = the two QA learners      |
| **Data**  | Two QA courses cloned from Logic Building (2 and 3 chapters); an old-style enrollment with `chapters: []`; Completion Emails switched on |
| **Users** | `qa-learner@tbe.local`, `qa-legacy@tbe.local`, `qa-admin@tbe.local` (admin)                                            |

Learner-email unit and integration tests (43) and `apps/api` type check pass at 0f11f7c.

### Recordings

| Finish a course | Email and unsubscribe | Old enrollment |
| --- | --- | --- |
| [![a](videos/01-finish-course.gif)](videos/01-finish-course.mp4) | [![b](videos/02-email-unsubscribe.gif)](videos/02-email-unsubscribe.mp4) | [![c](videos/03-legacy-enrollment.gif)](videos/03-legacy-enrollment.mp4) |

### Results

| # | Check | Result |
| --- | --- | --- |
| 1 | Finishing the 2-chapter course sends "🏆 You finished QA Logic & <Loops>!"; un-tick and re-tick twice sends nothing more; one `SENT` row, `attempts: 1` | ✅ |
| 2 | The email greets "Hi QA", escapes the course name, links point at localhost; "Unsubscribe from Completion Emails" shows "You're unsubscribed" and sets `emailPreferences.completionEmails: false`; tampered token 400, DELETE 405 | ✅ |
| 3 | Old enrollment with no chapter rows: nothing at 1/3 or 2/3 (even though `usercourses.isCompleted` is already true), one email at 3/3 | ✅ |
| 4 | Admin preview: 401 logged out or bad secret, 403 learner, 200 `{to, subject, html}` for admin, 400 bad kind, 400 for `userId[$ne]`, 404 unknown course or bad id; no ledger row, nothing sent | ✅ |

### Findings

None.

### Follow-ups (not in scope)

- `usercourses.isCompleted` is still true after one tick on old enrollments (predates this PR; the email no longer relies on it).
- The Completion Emails setting text says "a course or interview sheet"; S1 sends for courses only.

<details><summary>All screenshots</summary>

![](screenshots/01a-course-finished.png)
![](screenshots/01b-retick-no-second-email.png)
![](screenshots/02a-completion-email.png)
![](screenshots/02b-unsubscribed.png)
![](screenshots/03a-legacy-one-of-three.png)
![](screenshots/03b-legacy-three-of-three.png)
![](screenshots/04a-admin-preview.png)

</details>
