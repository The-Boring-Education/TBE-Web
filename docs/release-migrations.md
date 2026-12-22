# Release migrations

Some releases need a data change before or as they go live (backfilling a new field, fixing data to match a new rule). Those changes are **release migrations**: small, idempotent scripts that run on each environment in order, once, through one command.

- Runner: [`apps/api/scripts/release-migrate.ts`](../apps/api/scripts/release-migrate.ts)
- Migrations, oldest first: [`apps/api/scripts/release-migrations/index.ts`](../apps/api/scripts/release-migrations/index.ts)
- Each environment records what it has applied in its `releasemigrations` collection (`_id` = migration id), so a migration never runs twice by accident.

Older one-off scripts (`backfill:course-status`, `backfill:chapter-keys`, `backfill`, `backfill:leaderboard`) predate the runner and have already run everywhere; they're not part of it.

## Running it

From the monorepo root. Each environment reads its own env file in `apps/api/` (`.env.local`, `.env.development`, `.env.production`); the runner prints the database host and name, never credentials.

```bash
pnpm release:migrate -- --env local --status          # what's applied / pending
pnpm release:migrate -- --env local                   # dry run (default): what each pending migration would change
pnpm release:migrate -- --env local --apply           # apply pending migrations, in order
pnpm release:migrate -- --env prod --apply --confirm-prod
```

- **Dry run is the default.** Nothing is written without `--apply`; prod also needs `--confirm-prod` and waits 5 seconds before writing.
- `--only <id>` runs one migration. `--force` re-runs migrations already recorded (safe: they're idempotent; the first application's record is kept and `lastRunAt` is updated).
- A migration that doesn't verify after applying isn't recorded, and the runner stops there with a non-zero exit code.

## Prod Release checklist

1. Before merging to `production`: `pnpm release:migrate -- --env prod` (dry run). Read every pending migration's report and do any human step it asks for (for example, set a price in Admin before a course flips to Free).
2. Apply on Dev first if it isn't already: `pnpm release:migrate -- --env dev --apply`.
3. Release, then right away: `pnpm release:migrate -- --env prod --apply --confirm-prod`.
4. Check `pnpm release:migrate -- --env prod --status` shows nothing pending, and attach the output to the release PR.

## Pending migrations

| Id                                  | Needed by                                                                              | What it does                                                                                                                                                                                                                                                                                                |
| ----------------------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `2026-12-14-shiksha-course-pricing` | Shiksha Paid Courses (C1+, [C3](./specs/shiksha-paid-courses/03-pricing-migration.md)) | Sets `isPremium = price > 0` on every course and `enrolledWhileFree: true` on enrollments made before paid courses. Its report lists every course; review any "Becomes Free" / "Becomes Paid" row before applying. Also runnable alone: `pnpm --filter @tbe/api run migrate:course-pricing -- --env <env>`. |

## Adding a migration

1. Add `apps/api/scripts/release-migrations/<YYYY-MM-DD-short-name>.ts` exporting a `ReleaseMigration` (`id`, `title`, `description`, `run`).
2. `run(db, { apply, log })` must be **idempotent**, report what it would do when `apply` is false, and return `verified: true` only when the data now satisfies its goal. Use the raw collections on the connection it's given, with writes conditional on the values it read.
3. Append it to `RELEASE_MIGRATIONS` in `index.ts`. Never reorder, rename or remove one that has run anywhere.
4. Add a row to "Pending migrations" above, and dry-run then apply it locally before opening the PR.
