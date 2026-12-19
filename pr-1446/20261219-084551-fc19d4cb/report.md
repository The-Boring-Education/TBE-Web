## 🤖 Local QA: Learner Emails S3: Email preferences on the profile

**Verdict: ✅ Ready.** The S3 diff matches the build QA'd on 12-16 line for line; this run re-checks it on the new S1/S2 base. The profile and S1's unsubscribe link read and write the same preferences.

|           |                                                                 |
| --------- | --------------------------------------------------------------- |
| **Build** | `feat/learner-emails-s3-email-preferences` at fc19d4c (stacked on S2) |
| **Stack** | Local Mongo, API, Platform, DSA Yatra (dark profile)            |
| **Data**  | No content seeded; preferences written on the QA users only     |
| **Users** | `qa-learner@tbe.local`, `qa-other@tbe.local` (spoof target)     |

### Recordings

| Toggle and reload | Save fails | Unsubscribe all |
| ----------------- | ---------- | --------------- |
| [![toggle](videos/01-toggle-and-reload.gif)](videos/01-toggle-and-reload.mp4) | [![fail](videos/02-save-fails.gif)](videos/02-save-fails.mp4) | [![unsub](videos/03-unsubscribe-all.gif)](videos/03-unsubscribe-all.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | API: 401 without a token, a new learner reads all four as on, `{}` / string / unknown key / `userId`-only get 400, PUT 405. qa-other's id in the body and query changes only qa-learner. `leaderboardEmails:false` shows as `emails:false` on `/user/leaderboard-preferences` | ✅ |
| 2 | Profile: Leaderboard has only "Show me on leaderboards", Email preferences below with four toggles; Daily Nudges and Leaderboard emails off survive a reload and match Mongo ([shot](screenshots/02-after-reload.png)) | ✅ |
| 3 | Save blocked in the browser: Completion Emails stays on, Mongo unchanged; with the read blocked the card is hidden and Leaderboard still shows ([shot](screenshots/03-save-failed.png)) | ✅ |
| 4 | S1 unsubscribe-all link: page says all four are off and links to `/user/profile`; the profile shows all four off, Mongo matches, qa-other untouched, a tampered token gets 400; turning Completion Emails back on from the profile saves ([page](screenshots/04a-unsubscribe-page.png), [profile](screenshots/04b-profile-after-unsubscribe.png)) | ✅ |
| 5 | Dark theme on DSA Yatra and 390px mobile, no sideways scroll ([dark](screenshots/05-email-preferences-dark.png), [mobile](screenshots/06-email-preferences-mobile.png)) | ✅ |

### Findings

None.

### Follow-ups (not in scope)

- The platform profile took ~15s to show on its first load, before `/user` is called; the email-preferences call itself is ~0.5s, in parallel with the leaderboard one.

<details><summary>All screenshots</summary>

![](screenshots/01-email-preferences.png)
![](screenshots/02-after-reload.png)
![](screenshots/03-save-failed.png)
![](screenshots/04a-unsubscribe-page.png)
![](screenshots/04b-profile-after-unsubscribe.png)
![](screenshots/05-email-preferences-dark.png)
![](screenshots/06-email-preferences-mobile.png)

</details>
