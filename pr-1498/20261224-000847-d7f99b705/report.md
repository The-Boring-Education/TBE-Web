## 🤖 Local QA: fix(auth): send learners back to their app when the OAuth state expires

**Verdict: ✅ Ready.** A Google sign-in whose 10-minute state ran out now lands back on the app's login page with `state_expired`, logged as a warning. Forged or foreign states still go to the safe default.

|           |                                                                 |
| --------- | --------------------------------------------------------------- |
| **Build** | `fix/oauth-state-expired` at d7f99b7                            |
| **Stack** | Local Mongo, API, Platform                                      |
| **Data**  | None: the callback fails before it reads or writes the database |
| **Users** | None: OAuth states signed locally with the API's dev secret     |

### Recordings

| Expired state → platform login                                             |
| -------------------------------------------------------------------------- |
| [![expired](videos/01-expired-state.gif)](videos/01-expired-state.mp4)     |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Expired state on `/api/v1/auth/callback/google` (signed 11 min ago) → `localhost:3000/auth/callback?error=state_expired`, the page shows "Authentication error: state_expired", then `/login?error=state_expired` | ✅ |
| 2 | Bad states: another secret and not-a-JWT → `theboringeducation.com?error=invalid_state`; ours but expired with `redirect_uri` on evil.example.com → the default URL, not evil.example.com | ✅ |
| 3 | API log: expired and invalid states log `[WARN]`, no "OAuth callback processing error" lines | ✅ |
| 4 | Fresh state from `/auth/login` still passes the state check and reaches Google's code exchange (fake code → `auth_failed` back to the app, still logged as an error) | ✅ |
| 5 | New unit test fails on the old api code (2 failed) and passes on the PR; auth tests 93 passed | ✅ |

### Findings

None.

### Follow-ups (not in scope)

- The callback logs `code` and `state` in the request path at info level. That's not new in this PR.

<details><summary>All screenshots</summary>

![](screenshots/01a-callback-state-expired.png)
![](screenshots/01b-login-after-expired.png)
![](screenshots/02-api-state-cases.png)

</details>
