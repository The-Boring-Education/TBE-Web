## 🤖 Local QA: feat(referrals): S3 first learning action promotion and lifetime points

**Verdict: ✅ Ready.** A referred learner's first chapter completion flips their referral to SUCCESSFUL and gives the referrer +20 lifetime points once, with no leaderboard change, and `/referrals/me` now returns real counts with masked names.

|           |                                                                                         |
| --------- | --------------------------------------------------------------------------------------- |
| **Build** | `feat/referral-system/s3-learning-milestone-points` at 3b6d659                         |
| **Stack** | Local Mongo (standalone, ledger falls back to plain writes), API, Platform             |
| **Data**  | `referralSystem` Site Setting on (seeded), 3 JOINED referrals seeded for one referrer, free course `logic-building-for-everyone` |
| **Users** | `qa166-referrer`, `qa166-referee` ("Qa Referee"), `qa166-referee2` ("Zed Second"), `qa166-referee3` (all `@tbe.local`) |

### Recordings

| Referee's first chapter | More actions after promotion | Kill switch back on |
| --- | --- | --- |
| [![01](videos/01-referee-first-chapter.gif)](videos/01-referee-first-chapter.mp4) | [![02](videos/02-referee-more-actions.gif)](videos/02-referee-more-actions.mp4) | [![03](videos/03-kill-switch-back-on.gif)](videos/03-kill-switch-back-on.mp4) |

### Results

| # | Check | Result |
| --- | --- | --- |
| 1 | Enrolling (engagement action) leaves the referral JOINED; completing Day 1 flips it to SUCCESSFUL with `rewardPoints: 20`, `successfulAt`/`rewardedAt` set; referrer gets one `REFER` +20 PointEvent (`countedForLeaderboard: false`), Gamification.points 0 → 20, and no PeriodScore rows ([shot](screenshots/01b-referee-chapter-completed.png)) | ✅ |
| 2 | Completing Day 2 and then un-completing Day 1 (reversal −20 for the referee) leaves the referral SUCCESSFUL and the referrer at 20, still one REFER event ([shot](screenshots/02b-referee-chapter1-undone.png)) | ✅ |
| 3 | `GET /referrals/me` as the referrer: `totalJoined 2, totalSuccessful 1, pointsEarned 20`, names masked "Qa R." / "Zed S.", newest first, no email/contactNo/refereeId; logged out 401; `?userId=<referrer>` from another user returns the caller's own empty list ([shot](screenshots/03a-referrer-referrals-me.png)) | ✅ |
| 4 | `referralSystem` off: referee2's first chapter (API) leaves the referral JOINED and the referrer at 20; switched back on, referee2's next chapter in the browser promotes and the referrer goes to 40, summary 2/2/40 ([shot](screenshots/04b-referrer-referrals-me-after.png)) | ✅ |
| 5 | Three concurrent chapter completions from a fresh referee: all 200, referral SUCCESSFUL, exactly one REFER event, referrer 40 → 60, summary 3/3/60 ([shot](screenshots/05a-referrer-after-concurrent.png)) | ✅ |

### Findings

None.

### Follow-ups (not in scope)

- One "Enroll free" click wrote two `ENROLL_COURSE` PointEvents (+50 twice) for the referee. Not touched by this PR.
- The `app` on the referrer's REFER event is `PLATFORM`; the Referral doc's own `app` default is `platform`. Harmless today, worth one casing.

<details><summary>All screenshots</summary>

![](screenshots/01a-referee-enrolled.png)
![](screenshots/01b-referee-chapter-completed.png)
![](screenshots/02a-referee-chapter2-completed.png)
![](screenshots/02b-referee-chapter1-undone.png)
![](screenshots/03a-referrer-referrals-me.png)
![](screenshots/04a-referee2-chapter2-completed.png)
![](screenshots/04b-referrer-referrals-me-after.png)
![](screenshots/05a-referrer-after-concurrent.png)

</details>
