## 🤖 Local QA: Shiksha Paid Courses C14: Accept Course Bundle v2

**Verdict: ✅ Ready.** The example validates, unknown MDX components fail with field, line and column, and a v2 course imports, exports and re-imports as a no-op. The imported course renders its landing, MDX callout and mini project for a learner.

|           |                                                              |
| --------- | ------------------------------------------------------------ |
| **Build** | `feat/shiksha-paid-courses/c14-bundle-v2` at 863b2c9         |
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
| 1 | `pnpm validate:course-bundles`: example valid; a copy with `<Tweet>` fails with `chapters[0].content: line 4, column 3: Unknown component <Tweet>` and exit 1. Import API returns the same errors plus `course.price` with 400 | ✅ [shot](screenshots/01a-validator.png) |
| 2 | Import dry run → apply → export (`shiksha-course@2`) → dry-run of the export reports `UNCHANGED` and no step changes. Logged out 401, learner 403. A `shiksha-course@1` bundle still dry-runs. Stored course is a free DRAFT with MDX/MINI_PROJECT fields | ✅ [shot](screenshots/02a-round-trip.png) |
| 3 | Learner landing: forest theme, imported tagline, highlight, FAQ and “What you'll build” card | ✅ [shot](screenshots/03a-landing.png) |
| 4 | MDX chapter renders `<Callout>` as a Note box (desktop and 390px, no horizontal scroll) | ✅ [shot](screenshots/04a-mdx-chapter.png) · [mobile](screenshots/04b-mdx-chapter-mobile.png) |
| 5 | Mini project shows both requirements and the starter repo link; `solutionUrl` is not in the learner's API responses | ✅ [shot](screenshots/05a-mini-project.png) |

### Follow-ups (not in scope)

- The four local courses have no step `key`s, so their export has no `chapterKey` and won't re-import (400 `chapterKey is required`). Same on the base branch; needs keys backfilled before round-tripping legacy courses.
- The example's `coverImageURL` (`https://example.org/git.png`) shows a broken image when imported as is.
- `pnpm validate:course-bundles` prints a stray `undefined` from pnpm on failure; the script's own output is clean.

<details><summary>All screenshots</summary>

![](screenshots/01a-validator.png) ![](screenshots/02a-round-trip.png) ![](screenshots/03a-landing.png) ![](screenshots/04a-mdx-chapter.png) ![](screenshots/04b-mdx-chapter-mobile.png) ![](screenshots/05a-mini-project.png)

</details>
