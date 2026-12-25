## 🤖 Local QA: fix(onboarding): reject redirects with tabs or newlines

**Verdict: ✅ Ready.** A `redirect` with a tab, newline or carriage return no longer sends a learner off the onboarding app, and real TBE redirects still work.

|           |                                                                                       |
| --------- | ------------------------------------------------------------------------------------- |
| **Build** | `fix/daily-2026-12-24-onboarding-redirect-bypass` at 22cd2ac                          |
| **Stack** | Local Mongo, API (:3004), Platform (:3000), Onboarding (:5173)                        |
| **Data**  | Two throwaway users; no content seeded                                                |
| **Users** | `qa-onboarded@tbe.local` (already onboarded), `qa-fresh@tbe.local` (not onboarded)    |

To stay on localhost, platform at `localhost:3000` stands in for "another site": it's a different origin from onboarding at `localhost:5173`, so landing there means the redirect escaped the onboarding app.

### Recordings

| Before the fix | After the fix | Allowed redirect | Finishing onboarding |
| -------------- | ------------- | ---------------- | -------------------- |
| [![before](videos/00-tab-redirect-before.gif)](videos/00-tab-redirect-before.mp4) | [![after](videos/01-tab-redirect.gif)](videos/01-tab-redirect.mp4) | [![allowed](videos/02-allowed-redirect.gif)](videos/02-allowed-redirect.mp4) | [![finish](videos/03-finish-onboarding.gif)](videos/03-finish-onboarding.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Onboarded learner opens `/?redirect=/%09/localhost:3000/`: stays on onboarding at `localhost:5173/`. Before the fix (file reverted, same link) the browser ended on `localhost:3000/` | ✅ |
| 2 | Same with `%0A`, `%0D` and `%09%09`: all stay on `localhost:5173/` | ✅ |
| 3 | `redirect=http://localhost:3000/referrals?from=onboarding` still lands on that page with its query; `redirect=/dashboard` still goes to `/dashboard` | ✅ |
| 4 | Fresh learner finishes all 4 steps with `redirect=/%0A/localhost:3000/`: saved (`isOnboarded: true`, occupation stored) and stays on `localhost:5173/` | ✅ |
| 5 | Phone size (390×844): hostile link stays on onboarding, no horizontal scroll | ✅ |
| 6 | `getSafeOnboardingRedirect.test.ts` + `useOnboarding.test.ts`: 33/33 pass | ✅ |

### Findings

None in this PR's scope.

### Follow-ups (not in scope)

- When a redirect is rejected (or missing), onboarding falls back to its own `/`, which shows "Invalid Onboarding Link". That was already the case on development for every rejected redirect; a fallback to the platform home would read better.

<details><summary>All screenshots</summary>

![](screenshots/01a-tab-redirect-before.png)
![](screenshots/01b-tab-redirect-stays.png)
![](screenshots/02-allowed-redirect-referrals.png)
![](screenshots/03-finish-onboarding-stays.png)
![](screenshots/04-tab-redirect-mobile.png)

</details>
