## 🤖 Local QA: fix(learn): stop every interview sheet card showing the same progress

**Verdict: ✅ Ready.** Reproduced the bug on the old code (all 14 cards showed one sheet's 20/39). With the fix, only the sheets the user actually worked on show progress, and each keeps its own numbers.

|           |                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------- |
| **Build** | `fix/interview-sheet-progress-all-cards` at 5b3ef2cbd                                             |
| **Stack** | Local Mongo, API (:3004), Platform (:3000)                                                        |
| **Data**  | Real local interview sheets (14). Progress created through the real enroll and mark-complete APIs |
| **Users** | `qa-learner@tbe.local` (Python 20/39), `qa-multi@tbe.local` (React 30/37, Python 10/39, Node enrolled at 0), `qa-fresh@tbe.local` (nothing), `qa-other@tbe.local` (access checks) |

### Recordings

| Before fix (same data, fix reverted) | After fix: one sheet | After fix: several sheets |
| --- | --- | --- |
| [![before](videos/01-before-fix.gif)](videos/01-before-fix.mp4) | [![after](videos/02-after-fix-one-sheet.gif)](videos/02-after-fix-one-sheet.mp4) | [![multi](videos/03-multi-sheet.gif)](videos/03-multi-sheet.mp4) |

### Results

| # | Check | Result |
| --- | --- | --- |
| 1 | Repro on the old code: progress in Python only | ❌ before: all 14 cards showed "IN PROGRESS · 51% · 20/39 · Resume Sheet" ([01a](screenshots/01a-before-fix.png)) |
| 2 | Fix: progress in Python only | ✅ Only Python shows 20/39 and "Resume Sheet". Every other sheet shows "Start Learning" with no bar ([02a](screenshots/02a-after-fix-one-sheet.png), [02b](screenshots/02b-after-fix-full.png)) |
| 3 | Several enrolled sheets keep their own progress | ✅ React 81% (30/37), Python 26% (10/39) ([03a](screenshots/03a-multi-all.png)) |
| 4 | Enrolled with 0 progress | ✅ Node shows "ENROLLED · Start Sheet", no bar, not "IN PROGRESS" ([03b](screenshots/03b-multi-enrolled.png)) |
| 5 | Nothing enrolled | ✅ "0 Enrolled", 14× "Start Learning", no progress ([04a](screenshots/04a-fresh-user.png)) |
| 6 | "My Enrolled" filter | ✅ Lists only enrolled sheets with the right numbers ([02c](screenshots/02c-my-enrolled.png), [03b](screenshots/03b-multi-enrolled.png)) |
| 7 | "Resume Sheet" opens the sheet | ✅ Goes to `/learn/interview-prep/python-interview-questions`, which shows 20/39 ([02d](screenshots/02d-resume-opens-sheet.png)) |
| 8 | Mobile 390×844 | ✅ Correct per-card progress, no horizontal scroll ([05a](screenshots/05a-mobile-multi.png)) |
| 9 | API `GET /user/interview-prep` returns per-sheet progress, with `name`, `slug` and `_id` but no `title` | ✅ Confirms the PR's root cause and that `slug`/`_id` are always present |
| 10 | API access: logged out / another user's `userId` | ✅ 401 "Authentication required" / 403 "Cannot access another user's resource" |
| 11 | Data: `usersheets` rows match what was seeded, and the dashboard writes nothing | ✅ |
| 12 | `LearnDashboardSheetProgress.test.tsx` + `LearnDashboard.test.tsx` | ✅ 15/15 pass. On the old code, 3 of the 4 new tests fail, as the PR says |
| 13 | ESLint on changed files | ✅ 0 errors (16 existing `<img>` warnings) |

### Findings

None in this PR.

### Follow-ups (not in scope)

1. **Duplicate sheet slugs.** The local DB, migrated from production, has 6 pairs of interview sheets with the same `slug` (for example two `python-interview-questions` docs, `697487af…` and `69c7eebe…c5`). The `slug` field on `InterviewSheet` isn't unique. Both copies show in the list, both show the same progress, and both open the same sheet. So the user sees two Python cards with progress, and the header says "1 Enrolled" while "My Enrolled" lists 2 cards ([02c](screenshots/02c-my-enrolled.png)). The old code matched on slug too, so this PR didn't cause it. Fix: remove the duplicate content and add a unique index on `slug`.
2. **Same title fallback elsewhere.** `DashboardDiscoveryCard` still has a `title` fallback (`s.title?.toLowerCase() === item.title.toLowerCase()`). It can't false-match today because `item.title` is always set, but it's worth matching on `slug` there too.

<details><summary>All screenshots</summary>

![](screenshots/01a-before-fix.png)
![](screenshots/02a-after-fix-one-sheet.png)
![](screenshots/02b-after-fix-full.png)
![](screenshots/02c-my-enrolled.png)
![](screenshots/02d-resume-opens-sheet.png)
![](screenshots/03a-multi-all.png)
![](screenshots/03b-multi-enrolled.png)
![](screenshots/04a-fresh-user.png)
![](screenshots/05a-mobile-multi.png)

</details>
