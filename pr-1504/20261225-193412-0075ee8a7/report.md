## 🤖 Local QA: DSA Yatra dashboard resume

**Verdict: ✅ Ready.** The dashboard now opens the learner's exact next question in one tap, and that action sits on the first mobile screen. Four layout bugs found during QA were fixed before this report.

|            |                                                                                     |
| ---------- | ----------------------------------------------------------------------------------- |
| **Build**  | `feat/dsayatra-dashboard-resume` at 0075ee8a7      |
| **Stack**  | Local Mongo (`tbe`, 399 DSA questions), API :3004, DSA Yatra :3005                   |
| **Design** | `docs/specs/dsayatra-dashboard-resume/design.md` (Option A, approved)                |
| **Users**  | `qa-dsa-new` (0 solved), `qa-dsa-mid` (3 Arrays solved), `qa-dsa-freedone` (every free question solved), all free tier |

### Before / after

| Learner              | 390×844 (first screen)                    | 1440×900                                    |
| -------------------- | ----------------------------------------- | ------------------------------------------- |
| New                  | ![](screenshots/compare-new-390.png)                  | ![](screenshots/compare-new-1440.png)                   |
| Part-way             | ![](screenshots/compare-mid-390.png)                  | ![](screenshots/compare-mid-1440.png)                   |
| Free questions done  | ![](screenshots/compare-freedone-390.png)             | ![](screenshots/compare-freedone-1440.png)              |

| Measure (390×844)               | Before                                                   | After                                                                 |
| ------------------------------- | -------------------------------------------------------- | --------------------------------------------------------------------- |
| Primary action from page top    | **Start Solving** at 1,405px (1.7 screens)               | **Solve next question** at 479px (first screen)                       |
| Where it goes                   | `/sheets`, with Arrays open, for every learner           | `/sheets?topic=array&question=virat-kohlis-run-tracker-find-the-pivot-index` |
| "Pick up where you left off"    | Opened `/sheets` (didn't resume)                         | Removed. The card names the question it opens                         |
| Free learner with nothing left  | Same "Start Solving" button                              | "You've solved every free question" → Lifetime Access / Revise        |
| Topics fail to load             | —                                                        | "Couldn't load your next question" → Try again / Open sheets          |

### Recordings

| Resume in one tap | Solve, then the card advances | Free questions done → upgrade |
| --- | --- | --- |
| [![resume](videos/01-mid-resume-390.gif)](videos/01-mid-resume-390.webm) | [![advance](videos/02-mid-solve-advance-390.gif)](videos/02-mid-solve-advance-390.webm) | [![upgrade](videos/03-freedone-upgrade-390.gif)](videos/03-freedone-upgrade-390.webm) |

| Error → Try again | Keyboard focus |
| --- | --- |
| ![error](screenshots/after-error-390.png) | ![focus](screenshots/after-focus-1440.png) |

### Results

| #   | Check                                                                | Result |
| --- | -------------------------------------------------------------------- | ------ |
| 1   | New learner sees "Start here" with the first question in Arrays        | ✅ `Check if Array Is Sorted and Rotated` |
| 2   | Part-way learner skips solved and locked questions                    | ✅ Skipped 3 solved and 2 locked → `Virat Kohli's Run Tracker` (list index 5) |
| 3   | The deep link opens that question                                      | ✅ The panel shows the same title (`j2-question-open.png`) |
| 4   | Solving advances the card without a reload, and the write is saved     | ✅ `completedQuestionIds` 3 → 4, `todayStats.solvedCount` 1. The card shows `Rotate Array` |
| 5   | Free questions done → upgrade, with the locked count from the server   | ✅ "opens the other 309 questions" → `/pricing` |
| 6   | Topics request blocked → error state, then Try again recovers          | ✅ (`after-error-390.png`) |
| 7   | Keyboard: tab order and visible focus                                  | ✅ Tab stop 16, right after Edit Goal, with a 2px ring (`after-focus-1440.png`) |
| 8   | Contrast (measured)                                                    | ✅ Button 4.81:1 (was #FF4D4D, 3.27:1). Eyebrow 6.32:1, meta 6.9:1 |
| 9   | No horizontal scroll at 390px. The card stays clear of the laptop at 1024, 1280 and 1440 | ✅ |
| 10  | Tests: `vitest run src/unit/dsayatra/`                                  | ✅ 20/20. The 4 new or changed dashboard tests fail without the change |
| 11  | `tsc --noEmit` (dsayatra) and eslint on new files                       | ✅ 0 errors |

### Findings (fixed during this run)

| #   | Severity | What QA saw                                                                     | Fix                                                         |
| --- | -------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| 1   | Medium   | At 1440 the card covered part of the laptop illustration                         | Laptop only from `xl`, card capped at 440px there           |
| 2   | Medium   | A negative top margin pulled the card over the social links                       | Removed                                                     |
| 3   | Low      | "All topics" wrapped onto two lines, and "Revise solved questions" overflowed the card | `whitespace-nowrap` plus a wrapping action row             |
| 4   | Low      | At 390px the arrow icon collapsed to zero width                                  | Arrow hidden below `sm`                                     |

### Environment notes (not app bugs)

- `apps/api/.env.local` points `MONGODB_URI` at Atlas dev. QA ran the API with `MONGODB_URI=mongodb://localhost:27017/tbe`.
- `@vercel/functions` (added on `development`) wasn't installed, so `/api/v1/user` failed to compile and took the dev server down with it. `pnpm install --frozen-lockfile` fixed it.
- Free-tier unlocks depend on the personalized order, and the order changed when the free-done learner's DSA profile was written after seeding. QA re-seeded against the current free set. The card correctly showed a question that was genuinely unlocked at the time.

### Follow-ups (not in scope, from design §7)

- Goal cards show invented fallbacks ("4 - 6 months", "Top tech", "Nitin").
- The weekly chart only highlights today, and the "All Time" dropdown doesn't open.
- Social links with no URL are still focusable `#` links.
- Topic summary counts (Arrays: 53) disagree with the sheet list (Arrays: 78).
