## 🤖 Local QA: Learner Emails S2: Completion Email for interview sheets

**Verdict: ✅ Ready.** Finishing a sheet sends one "🎯 You finished …" email from either toggle route, re-ticking doesn't send again, and the admin preview renders the sheet variant without sending.

|           |                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------- |
| **Build** | `feat/learner-emails-s2-completion-email-sheets` at a665f96                                       |
| **Stack** | Local Mongo, API, Platform. API pointed at a local mock mail server, `LEARNER_EMAIL_RECIPIENTS` = the QA user only |
| **Data**  | Two seeded sheets cloned from real ones ("QA Node & Express Mini", 3 questions; "QA DB Mini", 2 + 1 added after enrolling), Completion Emails setting on (seeded) |
| **Users** | `qa-learner@tbe.local`                                                                            |

### Recordings

| Finish a sheet | Un-tick and re-tick the last question |
| -------------- | ------------------------------------- |
| [![finish](videos/01-finish-sheet.gif)](videos/01-finish-sheet.mp4) | [![retick](videos/02-retick-no-resend.gif)](videos/02-retick-no-resend.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Finishing a sheet in the platform | ✅ no email after ticks 1 and 2; tick 3 sent one email, subject "🎯 You finished QA Node & Express Mini!", ledger row `COMPLETION_EMAIL:<user>:INTERVIEW_SHEET:<sheet>` SENT. Sheet points and the "Interview sheet completed" toast still show |
| 2 | The email itself | ✅ "Back to QA Node & Express Mini" opens `/interview-prep/qa-node-mini-sheet`, "Explore more interview sheets" opens `/interview-prep/explore`, shared footer with unsubscribe links, `&` escaped in the HTML |
| 3 | Un-tick and re-tick the last question | ✅ both toggles saved (200), no second email, still one SENT row with 1 attempt |
| 4 | Other route, sheet that grew a question | ✅ `PATCH /user/interview-prep`: all progress done but the sheet's new question not covered, no email and no row; ticking the new question sent one. Spoofed `userId` 403, logged out 401 |
| 5 | Admin preview by `sheetId` | ✅ 200 with the sheet variant; neither or both ids 400; unknown or bad sheet id 404 "Sheet not found"; course preview still 200; no secret 401. No mail and no ledger rows from any of it |

PR's own tests: `npx vitest run src/integration/learner-emails src/unit/services/learnerEmails.test.ts`: 35 passed.

### Findings

None.

### Follow-ups (not in scope)

- Enrolling in a sheet already sends a "Welcome to <sheet>! 🎯" email, outside the Learner Emails sender and its recipient guard (seen in the mock). Not this PR's change.

<details><summary>All screenshots</summary>

![](screenshots/01a-two-of-three.png)
![](screenshots/01b-sheet-finished.png)
![](screenshots/02-completion-email.png)
![](screenshots/03a-unticked.png)
![](screenshots/03b-reticked.png)
![](screenshots/04-admin-preview-sheet.png)
![](screenshots/05-sheet-mobile.png)

</details>
