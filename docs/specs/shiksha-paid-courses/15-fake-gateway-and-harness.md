# C15: Fake Payment Gateway and full-stack E2E harness

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 48, 49

## Parent

Index: [README](./README.md) · Contracts: [00-contracts.md](./00-contracts.md#14-fake-payment-gateway) · Decision: [ADR 0008](../../adr/0008-fake-payment-gateway.md)

## What to build

Make it possible to drive real Admin, API and Platform together in a browser, with a real database and no real money, and prove it with one smoke journey.

- **Fake Payment Gateway** ([§14](./00-contracts.md#14-fake-payment-gateway)):
  - A `PaymentGateway` implementation, selected by `PAYMENT_GATEWAY=fake`.
  - Selecting it throws whenever `NODE_ENV === "production"`.
  - The hosted page `GET /api/v1/payment/fake/checkout` has Pay and Fail buttons. It answers `404` unless the fake gateway is selected.
  - Signed webhooks go to the real webhook route.
  - `fetchOrderOutcome` reports the last recorded outcome.
  - `FAKE_GATEWAY_SECRET` and `PAYMENT_GATEWAY` are documented in the env reference as test-only.
- **Harness** in `apps/testing/src/e2e-fullstack/`, with its own Playwright config. Add the folder to Vitest's `exclude` in `apps/testing/vitest.config.ts` (today it excludes only `src/e2e/**`), so unit runs don't collect Playwright specs.
  - Create the shared fixtures file of [§15](./00-contracts.md#15-test-helpers) if no earlier slice has.
  - `webServer` starts `apps/api` (3004), `apps/platform` (3000) and `apps/admin` (Vite, a fixed port), all pointed at one MongoDB. `NEXT_PUBLIC_API_URL` and the admin API base point at the local API. The servers run with `PAYMENT_GATEWAY=fake`.
  - **Global setup:**
    - Drop and seed the database: one admin user (an email on the admin list), one learner, and the Course Themes. No courses; tests create them.
    - Write signed auth cookies and tokens for both users (`signAccessToken` with the test `AUTH_JWT_SECRET`) into two Playwright storage states, `admin.json` and `learner.json`.
  - **Helpers:** `asAdmin(page)`, `asLearner(page)`, `api.seedCourse()` (through the admin API, for setting up non-UI preconditions), and `payOnFakeGateway(page, "PAY" | "FAIL")`.
- **CI workflow** `test-e2e-fullstack.yml`:
  - Runs on PRs that change `apps/api/src/**/shiksha/**`, `apps/api/src/**/payment/**`, `apps/api/src/**/coupon/**`, `apps/api/src/lib/database/models/Coupon.ts`, `apps/admin/src/**/courses/**`, `apps/admin/src/pages/CoursesPage.tsx`, `apps/admin/src/pages/CouponsPage.tsx`, `apps/admin/src/api/coursesApi.ts`, `apps/admin/src/api/couponsApi.ts`, `apps/platform/src/pages/shiksha/**`, `apps/platform/src/pages/checkout.tsx`, `apps/platform/src/pages/payment/**`, `packages/components/src/**`, `packages/utils/src/**`, `packages/constants/src/productCatalog.ts` or this harness.
  - Also runs nightly on `development`, and on `workflow_dispatch`.
  - Uses a `mongo:7` service container. Skips draft PRs like the other test workflows.
  - Uploads the Playwright report and traces on failure.
- **Smoke journey** (this slice): an admin creates a **Free** Course with one Chapter through the API helper and publishes it. The learner opens the landing page, enrolls, reads the Chapter and marks it complete.
- **Payment smoke:** a seeded Paid Course is bought through `/checkout` → fake hosted page → Pay → `/payment/status` → success. That proves the fake gateway round trip before C17.

### Tests to write

1. Unit: gateway selection returns the fake only with `PAYMENT_GATEWAY=fake` and a non-production `NODE_ENV`. It throws with `NODE_ENV=production` whatever `APP_ENV` and `VERCEL_ENV` are, including when both are unset, and returns Cashfree otherwise.
2. Unit: the fake webhook signature verifies, and a tampered body or signature is `unauthorized`.
3. Integration: Pay on the fake page settles the order `SUCCESS` through the real webhook. Fail settles `FAILED`, and a later Pay still succeeds (`FAILED → SUCCESS`). The page is `404` when the fake isn't selected.
4. Full-stack: the free-course smoke journey above.
5. Full-stack: the payment smoke above.

## Acceptance criteria

- [ ] `pnpm --filter @tbe/testing test:e2e:fullstack` runs locally with a local MongoDB and passes.
- [ ] The new workflow runs on matching PRs and nightly, and passes.
- [ ] `pnpm --filter @tbe/testing test` (Vitest) doesn't collect the full-stack specs.
- [ ] The fake gateway can't be selected in production, and its page doesn't exist unless selected.
- [ ] Tests 1–5 pass.

## Blocked by

- #1412 merged into `development` (the `PaymentGateway` interface)
