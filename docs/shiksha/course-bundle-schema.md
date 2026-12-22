# Course bundles

Start with [the worked example](../../content/shiksha/intro-to-git.json). Save a
JSON file under `content/shiksha/` and run `pnpm validate:course-bundles` at the
repository root. CI runs the same validator as the admin import endpoint.

Use `schemaVersion: "shiksha-course@2"`. The `course` object requires a
lowercase kebab-case `slug`, `title`, `description`, `coverImageURL`, `roadmap`
and `difficulty`. Optional `theme` and `landing` follow the
[landing contract](../specs/shiksha-paid-courses/00-contracts.md#9-landing-content).
Omit prices, premium flags, coupon fields and publication status: only Admin
controls those. New courses are free drafts.

`chapters` is an ordered, non-empty array. Each step needs a stable kebab-case
`chapterKey`, `title` and `content`. Reuse keys to keep learner progress.
Omitted existing steps are reported as orphans, not deleted.

| Field                           | Rules                                                                                                                                              |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`                          | `CHAPTER` (default) or `MINI_PROJECT`                                                                                                              |
| `contentFormat`                 | `MARKDOWN` (default) or [restricted MDX](../specs/shiksha-paid-courses/00-contracts.md#7-step-content); errors identify the field, line and column |
| `durationMinutes`               | Optional positive integer                                                                                                                          |
| `isFreePreview`                 | Boolean. The first chapter of a new course defaults to a preview.                                                                                  |
| `isOptional`                    | Boolean. Projects default to optional, chapters to required.                                                                                       |
| `requirements`                  | Mini Project checklist: 1–20 strings of at most 200 characters                                                                                     |
| `starterRepoUrl`, `solutionUrl` | Optional HTTPS project links; the starter repository must be on GitHub                                                                             |

`shiksha-course@1` still imports as Markdown chapters. Export uses v2. Run a
dry run before applying changes to an existing course. Never contribute paid
lesson material or private solution links to a public repository.
