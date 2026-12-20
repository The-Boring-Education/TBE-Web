# Shiksha full-stack Playwright

Run `pnpm --filter @tbe/testing test:e2e:fullstack` from a clean worktree
with Node 22, installed workspace dependencies, Playwright Chromium and a
cached `mongodb-memory-server` binary. Use `MONGOMS_VERSION` to select an
already cached version. Runtime Mongo downloads are disabled. Pass Playwright
arguments after the command, e.g. `--grep "paid course"`.

Platform, API and Admin bind only to `127.0.0.1`, on 3000, 3004 and 3008.
If those are occupied, prefix the command with `C15_ALT_PORTS=1` to use
13000, 13004 and 13008. Existing servers are never reused. The launcher
refuses app env files, discards inherited service settings, generates new
keys and creates a fresh random database on a throwaway single-node replica
set. Only GitHub Actions uses the disposable Mongo service port instead.
No database URI is accepted and no existing collections are cleared.
Playwright owns the dev servers; the launcher stops Mongo and removes
the temporary `admin.json` and `learner.json` storage states on exit.

Import `test`, `expect`, `admin`, `platform`, `apiBase`, `asAdmin`,
`asLearner`, `api` and `payOnFakeGateway` from `./fixtures`. Switch roles
with `await asAdmin(page)` or `await asLearner(page)` **before** a fresh
`page.goto`. The default base URL is Platform. `await api.seedCourse({ price: 499 })`
creates a unique draft, adds one chapter and publishes via authenticated
Admin API calls. It returns `{ id, slug, name, content }`; omit the argument
for a free course. After submitting checkout, `await payOnFakeGateway(page,
"PAY")` (or `"FAIL"`) waits for the hosted page and the matching order's
status URL. No application responses are mocked.

Global setup seeds only the signed-in users and active admin list. Course
themes are shared constants (C11), not database records. Failure artifacts
are under `apps/testing/{playwright-report,test-results}/fullstack`.

The paid journey authors a unique course through Admin, previews and publishes
it, checks the mobile offer, then buys from a locked step and submits a required
project. A second course exercises Fail → Retry → Pay. Run just these journeys
with `pnpm --filter @tbe/testing test:e2e:fullstack shiksha-paid-course.spec.ts`.
