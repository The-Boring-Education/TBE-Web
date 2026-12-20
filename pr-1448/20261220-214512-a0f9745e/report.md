## 🤖 Local QA: Learner Emails S4: Daily Nudge

**Verdict: ✅ Ready.** a0f9745 only changes two doc lines after the last QA'd commit (db362f3), and everything still holds: the nudge picks the right learners and next step, Continue opens that chapter, the Daily Nudges preference works from both the email link and the profile, both completion previews render, and nothing is written while Daily Nudges is off.

|           |                                                                                              |
| --------- | -------------------------------------------------------------------------------------------- |
| **Build** | `feat/learner-emails-s4-daily-nudge` at a0f9745                                              |
| **Stack** | Local Mongo, API, Platform. Daily Nudges off (default), `LEARNER_EMAIL_RECIPIENTS` empty     |
| **Data**  | Daily Period Scores around IST 2026-12-20, a started course and interview sheet (`qaSeed`)   |
| **Users** | `qa-learner`, `qa-nostep`, `qa-today`, `qa-old`, `qa-admin` (all `@tbe.local`)              |
| **Tests** | `apps/testing`: learner-emails integration + unit, 50 passed                                 |

### Recordings

| Nudge → Continue | Nudge → Unsubscribe | Profile toggle back on |
| ---------------- | ------------------- | ---------------------- |
| [![a](videos/01-nudge-continue.gif)](videos/01-nudge-continue.mp4) | [![b](videos/02-nudge-unsubscribe.gif)](videos/02-nudge-unsubscribe.mp4) | [![c](videos/03-profile-toggle.gif)](videos/03-profile-toggle.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Run endpoint: 401 logged out, 403 learner, 405 GET, 400 unknown job / `maxSends: 0`; real run with the switch off returns `switchedOff: true`; dry run picks only `qa-learner` and `qa-nostep` (learned-today and D-8 left out); 0 deliveries ([log](api/01-api.txt)) | ✅ |
| 2 | Nudge for `qa-learner`: "2 of the last 7 days", next step Day 2 in content order, "2 of 21 chapters"; Continue opens Day 2 on the learn page. Reads fine at 390px | ✅ |
| 3 | "Unsubscribe from Daily Nudges" sets `emailPreferences.dailyNudges: false`, the profile shows it unticked and the dry run skips her as `UNSUBSCRIBED`; ticking it back on writes `true` only and she's back in the dry run ([log](api/02-preference.txt)) | ✅ |
| 4 | Preview route: `COMPLETION_EMAIL` with `sheetId` renders the sheet email, with `courseId` the course email, both is 400; `DAILY_NUDGE` 200 / 422 no next step / 403 learner | ✅ |
| 5 | Workflow `run` step against the local API: dry run and scheduled run finish in 1 call, a missing secret fails clearly, 0 deliveries ([log](api/03-workflow-loop.txt)) | ✅ |
| – | Real send and same-day re-run | ⏭️ needs the email provider and an allow-listed inbox; covered by the integration tests |

### Findings

None.

### Follow-ups (not in scope)

- CI: both CodeQL `Analyze` jobs fail in ~7s with no failed step, and the last three CodeQL runs on `development` fail the same way, so it's the repo's code scanning setup, not this PR.
- QA tooling: `qa-db.cjs user --admin` still leaves `adminusers.isActive` unset.

<details><summary>All screenshots</summary>

![](screenshots/00-run-and-preview-api.png)
![](screenshots/01a-nudge-email.png)
![](screenshots/01b-continue-opens-chapter.png)
![](screenshots/01c-nudge-email-mobile.png)
![](screenshots/02a-unsubscribe-page.png)
![](screenshots/02b-profile-daily-nudges-off.png)
![](screenshots/02c-profile-daily-nudges-on.png)
![](screenshots/02d-dry-run-follows-preference.png)
![](screenshots/03-sheet-completion-preview.png)
![](screenshots/04-workflow-loop.png)

</details>
