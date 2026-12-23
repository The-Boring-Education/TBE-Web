## 🤖 Local QA: fix(onboarding): only follow redirects to TBE's own sites

**Verdict: ✅ Ready.** The onboarding app sends an outside or `javascript:` redirect to its own `/`, and a learner who comes from PrepYatra and finishes onboarding goes back to PrepYatra's dashboard.

|           |                                                                                 |
| --------- | ------------------------------------------------------------------------------- |
| **Build** | `fix/onboarding-safe-redirect` at b9fde3b                                       |
| **Stack** | Local Mongo, API (:3004), Onboarding (:5173), PrepYatra (:3001, onboarding URL set to :5173) |
| **Data**  | Two throwaway users, nothing else seeded                                       |
| **Users** | `qa-onboarded@tbe.local` (already onboarded), `qa-new@tbe.local` (not onboarded) |

### Recordings

| Outside redirect | `javascript:` redirect | PrepYatra round trip |
| ---------------- | ---------------------- | -------------------- |
| [![a](videos/01-outside-redirect.gif)](videos/01-outside-redirect.mp4) | [![b](videos/02-javascript-redirect.gif)](videos/02-javascript-redirect.mp4) | [![c](videos/03-prepyatra-roundtrip.gif)](videos/03-prepyatra-roundtrip.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Onboarded user opens onboarding with `redirect=https://example.com` | ✅ the user loads (`GET /user` 200) and the page goes to `localhost:5173/`, not example.com ([shot](screenshots/01-outside-redirect.png)) |
| 2 | Same with `redirect=javascript:alert(1)` | ✅ the page goes to `localhost:5173/`; a `javascript:` URL would have left the address unchanged ([shot](screenshots/02-javascript-redirect.png)) |
| 3 | New learner opens PrepYatra `/dashboard`, gets sent to onboarding with `redirect=http://localhost:3001/dashboard`, finishes the 4 steps | ✅ `POST /user/onboarding` 200, back on PrepYatra `/dashboard` with their profile; in Mongo `isOnboarded` and `prepYatra.pyOnboarded` are true ([shot](screenshots/03b-back-on-prepyatra.png)) |

### Findings

None in this PR.

### Follow-ups (not in scope)

- `useProductOnboardingGate` hands off to onboarding without a token, so the onboarding app's `GET /user` returns 401 and nothing is prefilled. Finishing still saves. The same happens on development.
- The fallback `/` on the onboarding app shows "Invalid Onboarding Link". That's what a missing redirect already did; sending learners to the platform home instead could be a later change.
- CodeQL fails on this PR, but it fails on development's own pushes today as well.

<details><summary>All screenshots</summary>

![](screenshots/01-outside-redirect.png)
![](screenshots/02-javascript-redirect.png)
![](screenshots/03a-finishing.png)
![](screenshots/03b-back-on-prepyatra.png)

</details>
