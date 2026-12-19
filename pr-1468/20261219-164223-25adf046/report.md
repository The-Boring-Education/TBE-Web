## 🤖 Local QA: Shiksha Paid Courses C14: Accept Course Bundle v2

**Verdict: ✅ Ready.** Re-run at 25adf04, which merges C13 and the lower stack into C14. The only change to C14's own files is how the validator reads the MDX and landing results, and both error paths still report the field and position. Import, export and re-import is still a no-op, and the imported course renders for a learner.

|           |                                                              |
| --------- | ------------------------------------------------------------ |
| **Build** | `feat/shiksha-paid-courses/c14-bundle-v2` at 25adf04         |
| **Stack** | Local Mongo, API, Platform                                   |
| **Data**  | `content/shiksha/intro-to-git.json` imported as `qa-intro-to-git-1468` (published by QA to view it) |
| **Users** | `qa-admin-1468@tbe.local` (admin), `qa-learner-1468@tbe.local` |

### Recordings

| Imported course as a learner |
| ---------------------------- |
| [![a](videos/01-imported-course.gif)](videos/01-imported-course.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | `pnpm validate:course-bundles`: example valid; `<Tweet>` fails with `chapters[0].content: line 4, column 3: Unknown component <Tweet>`; an FAQ entry with no q/a fails with `course.landing.faq.0.q: Required`; exit 1. Import API returns the component error plus `course.price` with a 400 | ✅ [shot](screenshots/01a-validator.png) |
| 2 | Dry run → apply → export (`shiksha-course@2`) → dry run of the export reports `UNCHANGED`. Logged out 401, learner 403, a v1 bundle still dry-runs and writes nothing. Stored course is a free DRAFT with MDX and MINI_PROJECT fields | ✅ [shot](screenshots/02a-round-trip.png) |
| 3 | Learner landing: forest theme, imported tagline and highlight, Free, Continue learning after one enrollment | ✅ [shot](screenshots/03a-landing.png) |
| 4 | MDX chapter renders `<Callout>` as a Note box | ✅ [shot](screenshots/04a-mdx-chapter.png) |
| 5 | Mini project shows both requirements and the starter repo link; `solutionUrl` isn't in the learner's API responses | ✅ [shot](screenshots/05a-mini-project.png) |

### Follow-ups (not in scope)

- Local legacy courses have no step `key`s, so their export won't re-import (`chapterKey is required`). Same on the base branch.
- The example's `coverImageURL` is a placeholder, so the imported landing shows a broken image.

<details><summary>All screenshots</summary>

![](screenshots/01a-validator.png) ![](screenshots/02a-round-trip.png) ![](screenshots/03a-landing.png) ![](screenshots/04a-mdx-chapter.png) ![](screenshots/05a-mini-project.png)

</details>
