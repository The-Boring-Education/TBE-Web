## 🤖 Local QA: Learner Emails S3: Email preferences on the profile

**Verdict: ✅ Ready.** The four toggles read and save per learner, the endpoint only ever touches the token's learner, and a failed save rolls back.

|           |                                                                 |
| --------- | --------------------------------------------------------------- |
| **Build** | `feat/learner-emails-s3-email-preferences` at 0884322           |
| **Stack** | Local Mongo, API, Platform, DSA Yatra (dark profile)            |
| **Data**  | No content seeded; preferences written on the QA users only     |
| **Users** | `qa-learner@tbe.local`, `qa-other@tbe.local` (spoof target)     |

### Recordings

| Toggle and reload | Save fails |
| ----------------- | ---------- |
| [![toggle](videos/01-email-preferences.gif)](videos/01-email-preferences.mp4) | [![fail](videos/02-save-fails.gif)](videos/02-save-fails.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | API: no token gets 401 on GET and PATCH; a fresh learner reads all four as `true`; `{}`, `null`, a string value, an unknown key and a body with only `userId` get 400; PUT gets 405 | ✅ |
| 2 | API: PATCH with `qa-other`'s id in the body and the query changes only `qa-learner`; `leaderboardEmails:false` writes `leaderboard.emails:false` and `/user/leaderboard-preferences` returns `emails:false` | ✅ |
| 3 | Profile: Leaderboard shows only "Show me on leaderboards"; Email preferences below it with four toggles, all on ([shot](screenshots/01a-email-preferences-light.png)) | ✅ |
| 4 | Daily Nudges and Leaderboard emails off, reload: both stay off, Mongo has `emailPreferences.dailyNudges:false` and `leaderboard.emails:false` ([shot](screenshots/02a-after-reload.png)) | ✅ |
| 5 | Save fails (request aborted in the browser): Completion Emails stays on, nothing written; when the GET fails the section isn't shown ([shot](screenshots/03a-save-failed-rolled-back.png), [shot](screenshots/03b-read-fails-hidden.png)) | ✅ |
| 6 | Dark theme (DSA Yatra profile) and 390px mobile, no horizontal scroll ([dark](screenshots/04a-email-preferences-dark.png), [mobile](screenshots/05a-email-preferences-mobile.png)) | ✅ |

### Findings

None.

### Follow-ups (not in scope)

- The optimistic flip on an aborted save rolls back within ~25 ms, so it isn't visible in the video; the end state and the data are what was checked.

<details><summary>All screenshots</summary>

![](screenshots/01a-email-preferences-light.png)
![](screenshots/02a-after-reload.png)
![](screenshots/03a-save-failed-rolled-back.png)
![](screenshots/03b-read-fails-hidden.png)
![](screenshots/04a-email-preferences-dark.png)
![](screenshots/05a-email-preferences-mobile.png)

</details>
