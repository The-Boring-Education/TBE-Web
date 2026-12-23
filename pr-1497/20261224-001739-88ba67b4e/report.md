## 🤖 Local QA: fix(api): keep email sends alive after the response with waitUntil

**Verdict: ✅ Ready.** Onboarding and enrollment emails still go out after the response, and a slow or failing email service doesn't hold up or break the request.

|           |                                                                                           |
| --------- | ----------------------------------------------------------------------------------------- |
| **Build** | `fix/api-email-wait-until` at 88ba67b                                                     |
| **Stack** | Local Mongo, API (:3004), Platform (:3000), a local email mock on :4999 in place of Chitthi |
| **Data**  | Real course "Logic Building For Everyone"; the QA user's DSA Yatra flag reset between runs |
| **Users** | `qa-1497@tbe.local` (learner)                                                             |

### Recordings

| Course enrollment                                                      |
| ---------------------------------------------------------------------- |
| [![enroll](videos/01-enroll-course.gif)](videos/01-enroll-course.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | DSA Yatra onboarding (`POST /api/v1/dsayatra/onboarding`): 200 in 0.36s, the "DSA Yatra Onboarding Completed!" email reached the mock, `[EMAIL-SUCCESS]` in the api log, `dsaYatra.dyOnboarded` true | ✅ |
| 2 | Email service takes 3s: onboarding answers in 0.09s, the email still lands ~3s later | ✅ |
| 3 | Email service returns 500: onboarding still 200 in 0.02s, one `[EMAIL-ERROR]` logged, no unhandled rejection, user still onboarded | ✅ |
| 4 | Course enrollment on `/shiksha/logic-building-for-everyone`: "Enroll free" turns to "Continue learning", +50 points toast, welcome email reached the mock, `usercourses` row created | ✅ |
| 5 | Unit and integration tests near the change (8 files, 60 tests, including the new `dsayatra-onboarding-email.test.ts`) | ✅ |

`waitUntil` is a no-op off Vercel, so the freeze itself only shows on the preview: check the api preview's logs after a test onboarding for `[EMAIL-SUCCESS]` with no timeout.

### Findings

None.

### Follow-ups (not in scope)

- Chitthi's SendGrid key is revoked, so emails return 500 in production until a new key is saved on TBE's Chitthi account.
- `sendExternalEmail` returns `{ success: false }` instead of throwing, so the routes' own "Failed to send …" catch never fires; `[EMAIL-ERROR]` from the client is the only log.

<details><summary>All screenshots</summary>

![onboarding API checks](screenshots/02-dsayatra-onboarding-email-api.png)
![course before enroll](screenshots/01a-course-before-enroll.png)
![course enrolled](screenshots/01b-enrolled.png)

</details>
