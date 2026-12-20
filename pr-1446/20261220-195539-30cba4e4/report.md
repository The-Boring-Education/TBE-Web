## 🤖 Local QA: Learner Emails S3: Email preferences on the profile

**Verdict: ✅ Ready.** Since the last QA (fc19d4c), only the S1/S2/base merges and two doc lines changed. On the merged code the four toggles still save per learner, a failed save rolls back, and the unsubscribe link and the profile agree.

|           |                                                                 |
| --------- | --------------------------------------------------------------- |
| **Build** | `feat/learner-emails-s3-email-preferences` at 30cba4e           |
| **Stack** | Local Mongo, API, Platform                                       |
| **Data**  | No content seeded; preferences written on the QA users only     |
| **Users** | `qa-learner@tbe.local`, `qa-other@tbe.local` (spoof target)     |

### Recordings

| Toggle, reload, failed save | Unsubscribe all |
| --------------------------- | --------------- |
| [![toggle](videos/01-toggle-reload-and-failed-save.gif)](videos/01-toggle-reload-and-failed-save.mp4) | [![unsub](videos/02-unsubscribe-all.gif)](videos/02-unsubscribe-all.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | API: 401 without a token, a new learner reads all four as on, `{}` and an unknown key get 400, PUT 405; qa-other's id in the body and query changes only qa-learner | ✅ |
| 2 | Profile: Leaderboard has only "Show me on leaderboards"; Daily Nudges and Leaderboard emails off survive a reload, Mongo and `/user/leaderboard-preferences` match ([shot](screenshots/02-after-reload.png)) | ✅ |
| 3 | Save blocked in the browser: Completion Emails stays on, Mongo unchanged ([shot](screenshots/03-save-failed.png)) | ✅ |
| 4 | S1 unsubscribe-all link: page says all four are off, "Manage email preferences" opens `/user/profile` with all four off; Mongo matches, qa-other untouched ([page](screenshots/04a-unsubscribe-page.png), [profile](screenshots/04b-profile-after-unsubscribe.png)) | ✅ |
| 5 | 390px mobile: rows wrap, no sideways scroll ([shot](screenshots/05-email-preferences-mobile.png)) | ✅ |

### Findings

None.

### Follow-ups (not in scope)

- The PR's red checks are CodeQL jobs that never started: "The job was not started because your account is locked due to a billing issue." Nothing in the code.

<details><summary>All screenshots</summary>

![](screenshots/01-email-preferences.png)
![](screenshots/02-after-reload.png)
![](screenshots/03-save-failed.png)
![](screenshots/04a-unsubscribe-page.png)
![](screenshots/04b-profile-after-unsubscribe.png)
![](screenshots/05-email-preferences-mobile.png)

</details>
