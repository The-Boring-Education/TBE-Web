## 🤖 Local QA: fix(api): require admin to delete webinars and YouFocus playlists

**Verdict: ✅ Ready.** Both deletes now need an admin, and reads and webinar enrolment work as before.

|           |                                                                                          |
| --------- | ---------------------------------------------------------------------------------------- |
| **Build** | `fix/admin-guard-public-deletes` at 976f0b4                                              |
| **Stack** | Local Mongo, API (:3004), Platform (:3000)                                               |
| **Data**  | QA clones of one webinar (`qa-pr1453-webinar`) and one YouFocus playlist; real docs untouched |
| **Users** | `qa-learner@tbe.local` (learner), `qa-admin@tbe.local` (active admin)                    |

### Recordings

None: the change is API-only, with no journey in the UI. The API calls are captured as screenshots below.

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Webinar DELETE without an admin: 401 logged out, 403 as a learner; the QA webinar is still in Mongo | ✅ [shot](screenshots/01-api-webinar.png) |
| 2 | Playlist DELETE without an admin: 401 logged out, 403 as a learner; the QA playlist is still in Mongo | ✅ [shot](screenshots/02-api-playlist.png) |
| 3 | Admin DELETE: 200 for both QA clones, both gone from Mongo, real docs still there | ✅ [shot](screenshots/03-api-admin.png) |
| 4 | GET of both and webinar PATCH (enrolment) are not guarded: 200 with no login | ✅ [shot](screenshots/04-api-reads.png) |
| 5 | Platform webinar and YouFocus playlist pages still load | ✅ [webinar](screenshots/05-webinar-page.png), [playlist](screenshots/06-youfocus-playlist-page.png) |

### Findings

None.

### Follow-ups (not in scope)

- Webinar PATCH still accepts any `$set` from anyone with no login (seen here renaming the QA clone). It needs the enrolment flow to send a token, so it is its own PR.

<details><summary>All screenshots</summary>

![](screenshots/01-api-webinar.png)
![](screenshots/02-api-playlist.png)
![](screenshots/03-api-admin.png)
![](screenshots/04-api-reads.png)
![](screenshots/05-webinar-page.png)
![](screenshots/06-youfocus-playlist-page.png)

</details>
