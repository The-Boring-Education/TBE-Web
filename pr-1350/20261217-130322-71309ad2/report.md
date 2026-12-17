## 🤖 Local QA: Add community contribution pipeline for Shiksha course content

**Verdict: ✅ Ready.** The validator accepts the committed example, rejects broken Bundles with field-level errors and a failing exit code, and the docs and issue form say what contributors need.

|           |                                                                 |
| --------- | --------------------------------------------------------------- |
| **Build** | PR #1350 at 71309ad                                             |
| **Stack** | Local worktree; no app or API code changed, so no browser journey on the platform |
| **Data**  | Three throwaway Bundles in `content/shiksha/` (bad JSON, bad roadmap and empty chapter title, misnamed file), deleted after the run |
| **Users** | None needed                                                     |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | `pnpm validate:course-bundles` passes `intro-to-git.json` (2 chapters), exit 0; the new unit test passes 3/3 | ✅ |
| 2 | Broken Bundles each get their own field-level error, the run exits 1; passing one path validates just that file | ✅ |
| 3 | CONTRIBUTING.md gains the Shiksha section; its schema link resolves | ✅ |
| 4 | Schema doc's worked example is byte-for-byte the committed `intro-to-git.json`; field tables match `courseBundle.ts` | ✅ |
| 5 | Issue form renders on GitHub with the `shiksha-content` label and required fields | ✅ |

### Findings

None.

### Follow-ups (not in scope)

- Passing a path outside `content/shiksha/` prints "No Course Bundle files to validate." and exits 0, silently. A warning for ignored paths would help contributors who pass the wrong path.

<details><summary>All screenshots</summary>

![](screenshots/1-validator-valid.png)
![](screenshots/2-validator-errors.png)
![](screenshots/3-contributing-section.png)
![](screenshots/4-schema-worked-example.png)
![](screenshots/5-issue-form.png)

</details>
