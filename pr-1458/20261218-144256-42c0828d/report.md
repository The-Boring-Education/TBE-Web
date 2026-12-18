## 🤖 Local QA: fix(contributor): accept only http(s) proof links and never link unsafe ones in admin

**Verdict: ✅ Ready.** Non-http proof links are now rejected by the API and in the submit modal, and a bad link already in the database is no longer clickable on the contributor dashboard or in admin.

|           |                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------- |
| **Build** | `fix/contributor-proof-url` at 42c0828                                                            |
| **Stack** | Local Mongo, API (:3004), Admin (:3008), Contributor (:3018, its own 3008 clashes with admin)     |
| **Data**  | One pending submission seeded with `proofUrl: javascript:alert(document.domain)`, as one saved before this fix would be |
| **Users** | `qa-contrib@tbe.local` (contributor), `qa-admin@tbe.local` (active admin)                         |

### Recordings

| Submit a proof link (contributor) | View Proof (admin) |
| --------------------------------- | ------------------ |
| [![submit](videos/01-submit-proof-link.gif)](videos/01-submit-proof-link.mp4) | [![admin](videos/02-admin-view-proof.gif)](videos/02-admin-view-proof.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | API: `javascript:`, `data:` and `github.com/x` get 400 "Proof URL must be a full http or https link"; an https link gets 201 and is saved as pending | ✅ [shot](screenshots/01-api-proof-url.png) |
| 2 | Submit modal: a `javascript:` link shows the error and nothing is saved; an https link closes the modal and shows up as pending | ✅ [shot](screenshots/02-modal-rejects-javascript-link.png) |
| 3 | Dashboard: https submissions link to their URL; the old `javascript:` one is plain text, and clicking it does nothing | ✅ [shot](screenshots/03-dashboard-proof-links.png) |
| 4 | Admin table: View Proof links to the URL on https rows; on the old row it has no href, and clicking it opens nothing | ✅ [shot](screenshots/04-admin-table-view-proof.png) |
| 5 | Admin review panel: the old link shows as text with no href, and clicking it runs nothing | ✅ [shot](screenshots/05-admin-detail-proof.png) |

### Findings

None blocking.

### Follow-ups (not in scope)

- In admin, an unsafe proof link still looks like a link (purple, with the external-link icon) even though it can't be clicked. Rendering it as grey text would make clearer to the reviewer that the link is bad.
- None of the 6 contributions in the local data copy has a non-http proof link. Production still needs checking.
- `stack.sh` has no `contributor` entry, and contributor's dev port (3008) clashes with admin's.

<details><summary>All screenshots</summary>

![](screenshots/01-api-proof-url.png)
![](screenshots/02-modal-rejects-javascript-link.png)
![](screenshots/03-dashboard-proof-links.png)
![](screenshots/04-admin-table-view-proof.png)
![](screenshots/05-admin-detail-proof.png)

</details>
