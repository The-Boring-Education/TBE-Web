## 🤖 Local QA: Shiksha Paid Courses C1 (Course Access and Free Preview)

**Verdict: ✅ Ready.**
- The whole manual test plan passes, plus a real Cashfree **sandbox** purchase.
- QA found 3 UI issues. They're fixed in 3047e5174, with regression tests.
- The API lock held in every check: no response leaked locked content.

| | |
|---|---|
| **Build** | `feat/shiksha-paid-courses/c1-course-access` at 413e0e9a6 (tested), then 3047e5174 (fixes) |
| **Stack** | Local Mongo, API `:3004`, Platform `:3000`, Cashfree sandbox. `.env.local` + `.env.development` only |
| **Data** | `qa-paid-course` (₹499, chapter 1 Free Preview) and `qa-later-paid-course` (free, then ₹499). Both cloned from *Basics of Programming with JS* |
| **Users** | Throwaway `@tbe.local` learners, no admins. Logged in with locally signed tokens. All test data deleted after the run |

### Recordings

| New learner: preview → locked step → buy | /learn dashboard + mobile (before fix) | After fix |
|---|---|---|
| [![new learner](videos/01-new-learner-preview-and-locked-step.gif)](videos/01-new-learner-preview-and-locked-step.mp4) | [![dashboard](videos/02-learn-dashboard-and-mobile.gif)](videos/02-learn-dashboard-and-mobile.mp4) | [![after fix](videos/03-after-fix-pricing-and-markers.gif)](videos/03-after-fix-pricing-and-markers.mp4) |

Click a GIF for the full MP4.

### Results

| # | Check | Result |
|---|---|---|
| 1 | Logged-out `GET /shiksha?slug=` and `/shiksha/[id]`, paid and free courses | ✅ 0/15 chapters carry `content` |
| 2 | Course **list** `GET /shiksha` (no slug), logged out and logged in | ✅ no `content` |
| 3 | New learner sees the price and "Enroll free to preview"; enrolling is free | ✅ (but see finding 1) |
| 4 | Preview chapter is readable; the sidebar shows the Preview badge and locks | ✅ `01d` |
| 5 | Locked chapter shows the Locked Step card with ₹499 and **Buy now** → `/checkout?productType=SHIKSHA&productId=…&next=<this step>` | ✅ `01e` |
| 6 | Buy now → checkout ₹499 → sandbox payment SUCCESS → status page → back to the step, now open | ✅ `fullAccessReason: PURCHASE`, 15/15 open (`01f`–`01h`) |
| 7 | `PATCH /user/shiksha/course` on a locked step / unknown chapter / another user's `userId` | ✅ `403` / `404` / `403`. Preview step returns `200` |
| 8 | Enrolled while free, then an admin sets a price | ✅ `ENROLLED_WHILE_FREE`, full access |
| 9 | Legacy enrollment with no `enrolledWhileFree` | ✅ full access |
| 10 | Spoofed `?userId=<entitled learner>` while logged out | ✅ ignored, everything locked |
| 11 | `PUT /shiksha/[id]` with no token / a learner token | ✅ `401` / `403`, price unchanged |
| 12 | Site Search for locked-chapter body text | ✅ titles only (`isPremium: true`), no body |
| 13 | `/learn` dashboard: Locked Step card, Buy link, "Mark Chapter Done" disabled | ✅ `02c` |
| 14 | Mobile 390×844: Locked Step card, no horizontal overflow, Buy now clickable | ✅ `02d` |

### Findings, fixed in 3047e5174

| # | Severity | What QA saw | Fix | Regression test |
|---|---|---|---|---|
| 1 | Medium | The ₹499 course hero said **"100% Free Course"** and **"Free Access • No Card Required"** on desktop and mobile. The price was only below the fold | The hero shows the price (with the crossed-out price) and "Preview free • Buy to unlock every chapter". Free courses unchanged | `unit/components/CourseHeroContainer.test.tsx` |
| 2 | Low | The `/learn` dashboard chapter list had no lock or Preview markers, unlike the course learn page | Lock icon on Locked Steps, Preview badge on Free Preview steps | `CourseLearningSpace.test.tsx` › Paid Course chapter markers |
| 3 | Nit | The Preview badge still showed after buying | Hidden once the learner has Full Access | `shikshaLockedStep.test.tsx` › drops the Preview badge |

| Before | After |
|---|---|
| ![before](screenshots/01a-course-overview-paid.png) | ![after](screenshots/03a-after-fix-course-overview.png) |
| ![dashboard before](screenshots/02c-dashboard-locked-step.png) | ![dashboard after](screenshots/03b-after-fix-dashboard-markers.png) |

The 3 new tests fail with the fix reverted and pass with it. Affected suites: 60/60 passing. Platform `tsc` stays at the 117 errors that existed before. ESLint: 0 errors.

### Follow-ups (not C1 scope)
- The dashboard Shiksha catalog cards (`/learn/shiksha`) show no price or "paid" marker.
- The Buy link's `next` from the dashboard returns to `/shiksha/<slug>/learn`, not to `/learn/shiksha/<slug>`.

<details><summary>All screenshots</summary>

![](screenshots/01a-course-overview-paid.png)
![](screenshots/01b-course-overview-price-below-fold.png)
![](screenshots/01d-learn-preview-chapter.png)
![](screenshots/01e-locked-step-card.png)
![](screenshots/01f-buy-now-checkout.png)
![](screenshots/01g-payment-status.png)
![](screenshots/01h-after-purchase-chapter-4.png)
![](screenshots/02c-dashboard-locked-step.png)
![](screenshots/02d-mobile-locked-step.png)
![](screenshots/02e-mobile-course-overview.png)
![](screenshots/03a-after-fix-course-overview.png)
![](screenshots/03b-after-fix-dashboard-markers.png)
![](screenshots/03c-after-fix-owner-no-preview-badge.png)

</details>
