## 🤖 Local QA: fix(api): only the signed-in user can add a YouFocus playlist to their own list

**Verdict: ✅ Ready.** Both POST routes now turn away a signed-out caller (401) and someone else's `userId` (403) without writing anything, and the add page still adds to your own list.

|           |                                                                                     |
| --------- | ----------------------------------------------------------------------------------- |
| **Build** | `fix/daily-2026-12-21-youfocus-add-owner` at b03b67d                                |
| **Stack** | Local Mongo, API, Platform                                                          |
| **Data**  | 2 playlists cloned from a real one with QA ids (`QAPL1482single`, `QAPL1482bulk01`) |
| **Users** | `qa-learner@tbe.local`, `qa-other@tbe.local`                                        |

### Recordings

| Add a playlist to your own list |
| ------------------------------- |
| [![add](videos/01-add-own-playlist.gif)](videos/01-add-own-playlist.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | `/youfocus/add` as the learner: paste a link, Add → "Playlist added successfully! Redirecting...", lands on the playlist page; a `userplaylists` row for the learner, `referrerBy` 0 → 1 ([shot](screenshots/01b-added-toast.png), [shot](screenshots/01c-playlist-page.png)) | ✅ |
| 2 | `POST /youfocus` and `/youfocus/bulk` with `?userId=`: signed out → 401, someone else's id → 403, bad token → 401; no `userplaylists` rows, `referrerBy` stays 0 ([shot](screenshots/03-api-denied.png)) | ✅ |
| 3 | `POST /youfocus/bulk` with your own id → "1 added", row written; `POST /youfocus` with no `userId`, signed out → catalogue only, no user row ([shot](screenshots/04-api-allowed.png)) | ✅ |
| 4 | PR's unit test `youfocus-add.test.ts`: 8 passed | ✅ |

### Findings

None.

### Follow-ups (not in scope)

- The no-`userId` catalogue add stays open to anyone, so a signed-out caller can still bump an existing playlist's `referrerBy` count. The PR keeps this on purpose.

<details><summary>All screenshots</summary>

![](screenshots/01a-add-page-filled.png)
![](screenshots/01b-added-toast.png)
![](screenshots/01c-playlist-page.png)
![](screenshots/03-api-denied.png)
![](screenshots/04-api-allowed.png)

</details>
