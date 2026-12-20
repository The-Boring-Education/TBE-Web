## 🤖 Local QA: fix(api): trust Vercel previews only on the dev API

**Verdict: ✅ Ready.** As production (and locally), the API refuses `*-tbe.vercel.app` login redirects and CORS origins. As the dev API it still trusts previews. Login on localhost and theboringeducation.com works as before.

|           |                                                                                                                                                    |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Build** | `fix/api-trust-previews-only-on-dev` at d909d81                                                                                                    |
| **Stack** | Local Mongo, API (:3004, restarted with `VERCEL_PROJECT_PRODUCTION_URL` unset, `tbe-api-dev.vercel.app`, then `api.theboringeducation.com`), Platform (:3000) |
| **Data**  | No seeded content; this change writes nothing                                                                                                      |
| **Users** | `qa-login@tbe.local` (learner), plus a signed-out browser                                                                                           |

Google was mapped to a dead address in the browser, so no request left the Mac.

### Recordings

| Signed in on platform, then a preview redirect_uri on the production API | Platform login starts on the production API |
| --- | --- |
| [![signed in](videos/01-platform-signed-in.gif)](videos/01-platform-signed-in.mp4) | [![login](videos/02-platform-login-start.gif)](videos/02-platform-login-start.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Production API: preview `redirect_uri`s (real and look-alike) get 400 "Invalid redirect_uri origin" and preview origins get no CORS header. localhost and www.theboringeducation.com still get the 302 to Google ([screenshot](screenshots/03-api-production-api.png), [browser](screenshots/03b-prod-login-preview-redirect-400.png)) | ✅ |
| 2 | Dev API (`tbe-api-dev.vercel.app`): preview `redirect_uri`s get the 302 to Google and preview origins get CORS, as before; `evil-tbe.vercel.app` still gets 400 ([screenshot](screenshots/02-api-dev-api.png)) | ✅ |
| 3 | Local API, variable unset: same as production, so previews are refused and localhost works ([screenshot](screenshots/01-api-local-unset.png)) | ✅ |
| 4 | Platform signed in against the production-mode API: /profile loads for the QA user, at desktop and phone size ([desktop](screenshots/04-platform-profile-signed-in.png), [mobile](screenshots/04m-platform-profile-mobile.png)) | ✅ |
| 5 | Platform "Continue with Google" on the production-mode API: /api/v1/auth/login with the localhost callback hands off to accounts.google.com ([login page](screenshots/05a-platform-login-page.png), [hand-off](screenshots/05b-platform-login-reaches-google.png)) | ✅ |

### Findings

None.

### Follow-ups (not in scope)

- The dev API still accepts look-alike preview hosts such as `dsayatra-x-tbe.vercel.app` (row 2), as the PR states. They only reach dev data.
- After deploy, confirm that tbe-api-dev's `VERCEL_PROJECT_PRODUCTION_URL` is `tbe-api-dev.vercel.app` on Vercel.

<details><summary>All screenshots</summary>

![](screenshots/01-api-local-unset.png)
![](screenshots/02-api-dev-api.png)
![](screenshots/03-api-production-api.png)
![](screenshots/03b-prod-login-preview-redirect-400.png)
![](screenshots/04-platform-profile-signed-in.png)
![](screenshots/04m-platform-profile-mobile.png)
![](screenshots/05a-platform-login-page.png)
![](screenshots/05b-platform-login-reaches-google.png)

</details>
