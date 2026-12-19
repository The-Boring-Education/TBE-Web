## 🤖 Local QA: docs: remove shipped and stale docs

**Verdict: ✅ Ready.** It only deletes four docs and edits two code comments. Nothing still links to the deleted files, and the Hall of Fame page, whose shared files lost a comment pointer, still loads.

|           |                                                  |
| --------- | ------------------------------------------------ |
| **Build** | `docs/remove-stale-docs` at 73645ce              |
| **Stack** | Local Mongo, API, Platform                       |
| **Data**  | none seeded (no data involved)                   |
| **Users** | none (public page, signed out)                   |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Hall of Fame page `/hall-of-fame` loads with the stories section and the contributor list; `GET /api/v1/hall-of-fame/stories` returns 200 | ✅ |
| 2 | `git grep` finds no link to any deleted file; lint and type checks pass for `@tbe/constants` and `@tbe/types`; the PR changes only the 4 deleted docs and 2 comment lines | ✅ |

No recordings: there's no journey to record for a docs-only change.

### Findings

None.

<details><summary>All screenshots</summary>

![](screenshots/01-hall-of-fame.png)
![](screenshots/02-pr-files.png)

</details>
