## 🤖 Local QA: fix(api): require admin to edit webinars and the owner to update a YouFocus playlist

**Verdict: ✅ Ready.** Strangers can't edit webinars or another learner's YouFocus progress any more, and a signed-in learner's timer and Recommend still save.

|           |                                                                                                       |
| --------- | ----------------------------------------------------------------------------------------------------- |
| **Build** | `fix/guard-webinar-youfocus-patch` at 38ad5e2                                                         |
| **Stack** | Local Mongo, API, Platform                                                                            |
| **Data**  | A cloned YouFocus playlist with a row for each learner; a cloned webinar `qa-webinar-1459` (no enrolled users, QA host) |
| **Users** | `qa-learner@tbe.local`, `qa-other@tbe.local`, `qa-admin@tbe.local` (admin)                            |

### Recordings

| YouFocus timer | YouFocus Recommend |
| -------------- | ------------------ |
| [![timer](videos/01-youfocus-timer.gif)](videos/01-youfocus-timer.mp4) | [![recommend](videos/02-youfocus-recommend.gif)](videos/02-youfocus-recommend.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | YouFocus PATCH: signed out gets 401; qa-learner sending qa-other's `userId` gets 403, and qa-other's row stays at 7 min; the owner's own update saves (direct and via `/api/proxy` with only the cookie) | ✅ [screenshot](screenshots/00a-api-youfocus-patch.png) |
| 2 | Webinar PATCH: signed out gets 401 and a learner gets 403 (`name` and `registrationUrl` unchanged in Mongo); the admin's edit saves | ✅ [screenshot](screenshots/00b-api-webinar-patch.png) |
| 3 | YouFocus timer as qa-learner: Start Learning, Play, then Pause sends PATCH 200, and `learningTime` goes 0 → 5 | ✅ [screenshot](screenshots/01-youfocus-timer-paused.png) |
| 4 | YouFocus Recommend as qa-learner: the button flips to Unrecommend with the thank-you toast; `isRecommended` is true and the playlist's `referrerBy` goes 0 → 1 | ✅ [screenshot](screenshots/02-youfocus-recommended.png) |
| 5 | Webinar page `/webinar/qa-webinar-1459`: loads for a learner and shows the admin's title; no `evil.example` link | ✅ [screenshot](screenshots/03-webinar-page.png) |

### Findings

None.

### Follow-ups (not in scope)

- `POST /api/v1/youfocus` and `POST /api/v1/youfocus/bulk` still take `userId` from the query (already noted in the PR).

<details><summary>All screenshots</summary>

![](screenshots/00a-api-youfocus-patch.png)
![](screenshots/00b-api-webinar-patch.png)
![](screenshots/01-youfocus-timer-paused.png)
![](screenshots/02-youfocus-recommended.png)
![](screenshots/03-webinar-page.png)

</details>
