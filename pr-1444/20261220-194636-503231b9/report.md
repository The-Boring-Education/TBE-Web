## 🤖 Local QA: Learner Emails S2: Completion Email for interview sheets

**Verdict: ✅ Ready.** At 503231b (docs-only change since 8a79a7e), finishing a sheet still sends one "🎯 You finished …" email from either toggle route, re-ticking doesn't resend, the preview renders the sheet email without sending, and a legacy course enrollment now waits for every chapter.

|           |                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------- |
| **Build** | `feat/learner-emails-s2-completion-email-sheets` at 503231b                                       |
| **Stack** | Local Mongo, API, Platform. API pointed at a local mock mail server, `LEARNER_EMAIL_RECIPIENTS` = the QA user only |
| **Data**  | Sheets "QA Node & Express Mini" (3 questions) and "QA DB Mini" (2, plus 1 added after enrolling), course "QA JS Mini Course" (2 chapters) with a legacy enrollment (`chapters: []`), all cloned from real content; Completion Emails setting on (seeded) |
| **Users** | `qa-learner@tbe.local`                                                                            |

### Recordings

| Finish a sheet | Un-tick and re-tick | Legacy course enrollment |
| -------------- | ------------------- | ------------------------ |
| [![finish](videos/01-finish-sheet.gif)](videos/01-finish-sheet.mp4) | [![retick](videos/02-retick-no-resend.gif)](videos/02-retick-no-resend.mp4) | [![course](videos/03-legacy-course.gif)](videos/03-legacy-course.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Finishing a sheet in the platform | ✅ no email after ticks 1 and 2; tick 3 sent one "🎯 You finished QA Node & Express Mini!", ledger row `COMPLETION_EMAIL:<user>:INTERVIEW_SHEET:<sheet>` SENT. Button opens `/interview-prep/qa-node-mini-sheet`, explore link `/interview-prep/explore`, `&` escaped |
| 2 | Un-tick and re-tick a question on a finished sheet | ✅ both toggles saved (200), no second email, still one SENT row with 1 attempt |
| 3 | Other route, sheet that grew a question | ✅ `PATCH /user/interview-prep`: all progress ticked but the new question not covered, no email and no row; ticking it sent one. Spoofed `userId` 403, logged out 401 |
| 4 | Admin preview by `sheetId` | ✅ 200 with the sheet email; neither or both ids 400; unknown or bad id 404 "Sheet not found"; `sheetId[$ne]=x` 400; course preview 200; no secret 401. No mail, no ledger rows |
| 5 | Course alongside sheets (legacy enrollment) | ✅ with `chapters: []`, ticking chapter 1 set the enrollment `isCompleted: true` but sent nothing; ticking chapter 2 sent one "🏆 You finished QA JS Mini Course!", one SENT row |

PR's own tests: `npx vitest run src/integration/learner-emails src/unit/services/learnerEmails.test.ts`: 36 passed.

### Findings

None.

### Follow-ups (not in scope)

- Red checks: the CodeQL "Analyze" jobs never ran ("account is locked due to a billing issue"), not the code.
- Enrolling in a sheet sends a "Welcome to <sheet>! 🎯" email outside the Learner Emails sender and its recipient guard (`user/interview-prep/enroll.ts`). Not this PR's change.
- A legacy enrollment shows "1 / 2" but is stored `isCompleted: true` after one chapter. The email now ignores that flag; other readers of it may not.

<details><summary>All screenshots</summary>

![](screenshots/01a-two-of-three.png)
![](screenshots/01b-sheet-finished.png)
![](screenshots/02-completion-email.png)
![](screenshots/03-reticked.png)
![](screenshots/04-admin-preview-sheet.png)
![](screenshots/05a-legacy-chapter-one.png)
![](screenshots/05b-legacy-course-finished.png)
![](screenshots/06-sheet-mobile.png)

</details>
