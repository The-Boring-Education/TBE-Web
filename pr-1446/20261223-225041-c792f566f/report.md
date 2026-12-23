## 🤖 Local QA: Learner Emails S3, Email preferences on the profile

**Verdict: ✅ Ready to merge.** S1 and S2 have merged and this PR now targets `development`. The one merge conflict (`UnifiedProfilePage.tsx`) is resolved, keeping both additions, and the profile works end to end.

|           |                                                                                     |
| --------- | ----------------------------------------------------------------------------------- |
| **Build** | `feat/learner-emails-s3-email-preferences` at c792f56 (merge of `development`)      |
| **Stack** | Local Mongo, API, Platform                                                          |
| **Data**  | `referralSystem` Site Setting on (so both profile cards render); seeded, cleaned up |
| **Users** | `qa-s3@tbe.local` (non-admin)                                                       |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Conflict with `development`: development's Refer & Earn card and S3's Email preferences were both added after the Leaderboard block. Kept both: Leaderboard → Email preferences → Refer & Earn | ✅ [desktop](screenshots/1-profile-sections-desktop.png) |
| 2 | PR diff vs `development` is S3 only (16 files) | ✅ |
| 3 | `GET /user/email-preferences` without a token → 401; with a token → all four `true` by default | ✅ |
| 4 | Leaderboard block shows only "Show me on leaderboards" | ✅ |
| 5 | Turning off Daily Nudges writes `emailPreferences.dailyNudges: false` and stays off after a reload | ✅ |
| 6 | Mobile 390px: both cards stack, no horizontal scroll | ✅ [mobile](screenshots/2-profile-mobile.png) |
| 7 | `pnpm check-types` (4/4); no new tsc errors in S3 files for components or platform (only existing `GamificationCard` / `referrals.tsx` errors) | ✅ |
| 8 | Vitest: learner-emails and referral unit and integration suites, 8 files and 94 tests | ✅ |

### Follow-ups (not in scope)

- GitHub Actions is refused org-wide ("account is locked due to a billing issue"), so CI on this head shows as failed without running. Re-run it once billing is fixed.
- #1448 (S4) is stacked on this branch and will need the same `development` merge after this lands.

<details><summary>All screenshots</summary>

![desktop](screenshots/1-profile-sections-desktop.png)
![mobile](screenshots/2-profile-mobile.png)

</details>
