## 🤖 Local QA: Learner Emails S4: Daily Nudge

**Verdict: ✅ Ready.** The audience, the Next Step, the preview and the run endpoint all do what the PR says, and nothing is written while Daily Nudges is off. The real send (manual step 3) wasn't run locally: it needs the email provider.

|           |                                                                                                  |
| --------- | ------------------------------------------------------------------------------------------------ |
| **Build** | `feat/learner-emails-s4-daily-nudge` at a7c428a                                                  |
| **Stack** | Local Mongo, API, Platform. Daily Nudges off (default), `LEARNER_EMAIL_RECIPIENTS` empty         |
| **Data**  | Daily Period Scores around IST 2026-12-16, a started course and interview sheet (all `qaSeed`)   |
| **Users** | `qa-learner`, `qa-nostep`, `qa-today`, `qa-old`, `qa-admin` (all `@tbe.local`)                  |

### Recordings

| Course nudge → Continue | Sheet nudge → Continue |
| ----------------------- | ---------------------- |
| [![course](videos/01-daily-nudge-continue.gif)](videos/01-daily-nudge-continue.mp4) | [![sheet](videos/02-sheet-nudge-continue.gif)](videos/02-sheet-nudge-continue.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Run endpoint access and validation: 401 logged out or wrong secret, 403 for a learner, 405 on GET, 400 for an unshipped job, string `dryRun`, `maxSends` 0 or 1.5, a bad cursor and unknown keys ([log](api/01-run-access.txt)) | ✅ |
| 2 | Preview for a learner who learned yesterday: "2 of the last 7 days" (a 0 score and D-8 don't count), Next Step is Day 2 (content order, though Day 3 was finished first), the course beats an older sheet, "2 of 21 chapters"; fits at 390px; Continue opens Day 2 on the learn page. 422 for a learner with no Next Step, 404 unknown, 403 for a learner JWT | ✅ |
| 3 | Sheet Next Step: link is `/interview-prep/java-interview-questions?question=what-is-the-difference-between-and-equals-in-java` and opens that question | ✅ |
| 4 | Dry run with the switch off: audience is `qa-learner` and `qa-nostep` only (learned-today and D-8 left out), cursor resume skips the first, `learneremaildeliveries` stays at 0. Real run with the switch off returns `switchedOff: true, done: true` ([log](api/02-dry-run.txt)) | ✅ |
| 5 | Workflow `run` step against the local API: dry run and scheduled run finish in 1 call, missing secret and `maxSends=0` fail with a clear error ([log](api/03-workflow-loop.txt)) | ✅ |
| – | Real send with the switch on, and a same-day re-run sending nothing (manual step 3) | ⏭️ needs the email provider and an allow-listed real inbox; covered by the integration tests |

### Findings

None in this PR.

### Follow-ups (not in scope)

- QA tooling: `qa-db.cjs user --admin` inserts the `adminusers` row without `isActive: true`, so the admin JWT gets 403 until it's set, and the API's 5-minute admin cache delays it further.

<details><summary>All screenshots</summary>

![](screenshots/01-run-access-validation.png)
![](screenshots/02a-nudge-email.png)
![](screenshots/02b-continue-opens-chapter.png)
![](screenshots/02c-nudge-email-mobile.png)
![](screenshots/03-sheet-question-link.png)
![](screenshots/04-dry-run-switch-off.png)
![](screenshots/05-workflow-loop.png)

</details>
