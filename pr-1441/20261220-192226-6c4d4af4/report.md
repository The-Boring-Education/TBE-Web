## 🤖 Local QA: Learner Emails S1: Completion Email tracer bullet: finishing a course

**Verdict: ✅ Ready.** Since the last QA, the only change is two doc lines (the #1427 stacking note). Finishing a course still sends one Completion Email, the unsubscribe link works, and a legacy enrollment waits for every chapter.

|           |                                                                                 |
| --------- | ------------------------------------------------------------------------------- |
| **Build** | `feat/learner-emails-s1-completion-email-course` at 6c4d4af                     |
| **Stack** | Local Mongo, API (email service pointed at a local stub), Platform              |
| **Data**  | QA Finish Course (2 chapters), QA Legacy Course (3 chapters, enrollment with `chapters: []`), Completion Emails switched on |
| **Users** | qa-learner@tbe.local, qa-legacy@tbe.local                                        |

### Recordings

| Finishing a course | Email and unsubscribe | Legacy enrollment |
| --- | --- | --- |
| [![01](videos/01-finish-course.gif)](videos/01-finish-course.mp4) | [![02](videos/02-email-unsubscribe.gif)](videos/02-email-unsubscribe.mp4) | [![03](videos/03-legacy-enrollment.gif)](videos/03-legacy-enrollment.mp4) |

### Results

| # | Check | Result |
| --- | --- | --- |
| 1 | Ticking the last chapter sends one "🏆 You finished QA Finish Course!" email and one `SENT` ledger row; un-ticking and re-ticking chapter 2 sends nothing more | ✅ [01a](screenshots/01a-course-finished.png), [01b](screenshots/01b-retick-no-second-email.png) |
| 2 | The email shows the course, a certificate button to `/shiksha/qa-finish-course/learn` and the unsubscribe links. "Unsubscribe from Completion Emails" shows "You're unsubscribed" and sets `emailPreferences.completionEmails: false`. A tampered token gets 400 and DELETE gets 405 | ✅ [02a](screenshots/02a-completion-email.png), [02b](screenshots/02b-unsubscribed.png) |
| 3 | Legacy enrollment: no email at 1 of 3 or 2 of 3, even though `isCompleted` is already true. One email at 3 of 3 | ✅ [03a](screenshots/03a-legacy-one-of-three.png), [03b](screenshots/03b-legacy-three-of-three.png) |
| 4 | The admin preview gets 401 logged out and 403 for a learner | ✅ |
| 5 | `vitest learner-emails`: 21 passed | ✅ |

### Findings

None.

### Follow-ups (not in scope)

- Legacy `usercourses.isCompleted` turns true after one tick on enrollments with no chapter rows. The Completion Email ignores it, but other readers of that flag don't.

<details><summary>All screenshots</summary>

![](screenshots/01a-course-finished.png)
![](screenshots/01b-retick-no-second-email.png)
![](screenshots/02a-completion-email.png)
![](screenshots/02b-unsubscribed.png)
![](screenshots/03a-legacy-one-of-three.png)
![](screenshots/03b-legacy-three-of-three.png)

</details>
