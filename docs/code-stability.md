# TBE-Web code stability backlog

Parallel work tracker: pick an unchecked `[ ]` item, branch, implement, PR, then check the box in your PR description or a follow-up docs PR.

**Conventions:** Link PRs next to items when done. Prefer small, reviewable PRs per section.

---

## How to run tests locally

- Unit + API-style Vitest: `pnpm test:unit`, `pnpm test:api`, `pnpm test:ci` (from repo root; see [package.json](../package.json))
- Integration (in-repo folder): `pnpm --filter @tbe/testing test:integration`
- E2E: `pnpm test:e2e` / `pnpm test:e2e -- --project=<app>` (see [apps/testing/playwright.config.ts](../apps/testing/playwright.config.ts))

---

## 1. Refactoring

- [ ] **Finish splitting** [apps/api/src/lib/interfaces/database.ts](../apps/api/src/lib/interfaces/database.ts) into domain modules (`document-models`, `payloads`, `study-guide`, etc.); update all imports; remove duplication; keep a thin barrel if needed.
- [ ] **Deduplicate Gamification context**: single source in `@tbe/components` (or `@tbe/hooks` if app-agnostic); [apps/quizes](../apps/quizes) imports provider from package; delete or re-export-only local copy.
- [ ] **Reduce `any` in hot paths**: prioritize [apps/api/src/lib/database/queries/prepyatra.ts](../apps/api/src/lib/database/queries/prepyatra.ts), [apps/api/src/pages/api/v1/devrel/dashboard.ts](../apps/api/src/pages/api/v1/devrel/dashboard.ts), [apps/api/src/lib/interfaces/database.ts](../apps/api/src/lib/interfaces/database.ts) / new splits; then [packages/utils/src/functions.ts](../packages/utils/src/functions.ts) and shared hooks.
- [ ] **Standardize env names**: audit `MONGODB_URI` vs `MONGO_URI` usage across apps and [turbo.json](../turbo.json); document canonical names in one place.
- [ ] **API handler pattern**: extract repeated CORS/auth/DB connect blocks (where not already) into shared middleware/helpers in [apps/api/src](../apps/api/src); align with [.cursorrules](../.cursorrules) patterns.
- [ ] **Scripts vs lib**: ensure one-off scripts in [apps/api/scripts](../apps/api/scripts) reuse query layer; avoid divergent business logic.

---

## 2. Code quality

- [ ] **CI naming clarity**: rename or document that "Integration" workflow runs `test:api` (Vitest `src/api`), not `src/integration`; optionally add a job for `test:integration` with Mongo service or document memory-server-only scope.
- [ ] **Extend `test:ci`**: include `pnpm --filter @tbe/testing test:integration` once stable in CI; or split workflows: "API unit", "DB integration".
- [x] **Vitest config** ([apps/testing/vitest.config.ts](../apps/testing/vitest.config.ts)): React plugin typed (`PluginOption`, no `as any`); `tsconfigRaw` loads real [apps/testing/tsconfig.json](../apps/testing/tsconfig.json) for transforms; `@/lib/auth` alias added for auth route tests.
- [ ] **ESLint cleanup**: address remaining `eslint-disable` files ([packages/utils/src/initMiddleware.ts](../packages/utils/src/initMiddleware.ts), [packages/components/src/prepyatra/showcase/RecruiterContactsShowcase.tsx](../packages/components/src/prepyatra/showcase/RecruiterContactsShowcase.tsx), etc.) with scoped rules or fixes.
- [ ] **Coverage**: raise thresholds gradually after adding tests; publish `coverage/` or CI summary artifact from Vitest.
- [ ] **TODO/FIXME sweep**: resolve or ticket items in e.g. [packages/components/src/quizes/GamificationCard.tsx](../packages/components/src/quizes/GamificationCard.tsx), [apps/api/src/lib/database/queries/enhancedQuiz.ts](../apps/api/src/lib/database/queries/enhancedQuiz.ts).

---

## 3. Tests — unit

### 3a. Packages

- [ ] **Hooks without tests**: add unit tests for `useStudyGuide`, `useDsaTopicSummaries` / `useDsaQuestionsForTopic`, `useAdmin`, `useCertificate`, `useCashfreePayment`, `usePaymentAccess`, `useResumeEvaluation`, `useNotifications`, `useUnskilledGraphData`, `useSkillPlaylist`, etc. ([packages/hooks/src](../packages/hooks/src)). **Progress:** `useLeaderboard` — [useLeaderboard.test.ts](../apps/testing/src/unit/hooks/useLeaderboard.test.ts); `useGamification` — [useGamification.test.ts](../apps/testing/src/unit/hooks/useGamification.test.ts); `usePyGamification` — [usePyGamification.test.ts](../apps/testing/src/unit/hooks/usePyGamification.test.ts); `useDailyPrepEncouragement` — [useDailyPrepEncouragement.test.ts](../apps/testing/src/unit/hooks/useDailyPrepEncouragement.test.ts); `useQuestionStarred` — [useQuestionStarred.test.ts](../apps/testing/src/unit/hooks/useQuestionStarred.test.ts); onboarding config — [onboarding-config.test.ts](../apps/testing/src/unit/onboarding/onboarding-config.test.ts); `useOnboarding` — [useOnboarding.test.ts](../apps/testing/src/unit/hooks/useOnboarding.test.ts).
- [ ] **Utils**: extend coverage for [packages/utils/src](../packages/utils/src) beyond existing quiz/onboarding/dsa tests (auth, analytics edge cases).

### 3b. Components

- [ ] **High-traffic UI**: add RTL tests for critical `@tbe/components` containers (e.g. prep/workspace cards, payment flows) prioritizing regressions seen in production. **Progress (Prep Yatra pages in package):** full-page compositions live under [packages/components/src/prepyatra/pages](../packages/components/src/prepyatra/pages) (`PrepYatraLandingPage`, `PrepYatraDashboardPage`, `PrepYatraPricingPage`, `PrepYatraLoginPage`, `PrepYatraPublicJourneyPage`); app routes re-export them from [apps/prep-yatra/src/pages](../apps/prep-yatra/src/pages). **Progress (On Campus pages in package):** [packages/components/src/oncampus/pages](../packages/components/src/oncampus/pages) (`OnCampusLandingPage`, `OnCampusLoginPage`); re-exported from [apps/oncampus/src/pages](../apps/oncampus/src/pages) (`/`, `/campus-prep`, `/login`). **Progress (DSA Yatra pages in package):** [packages/components/src/dsayatra/pages](../packages/components/src/dsayatra/pages) (`DsaYatraLandingPage`, `DsaYatraLoginPage`, `DsaYatraNotFoundPage`); re-exported from [apps/dsayatra/src/pages](../apps/dsayatra/src/pages) (`/`, `/login`, `404`).
- [ ] **Quizzes app alignment**: after Gamification dedupe, add tests that assert provider wiring in [apps/quizes](../apps/quizes).

### 3c. API (handler-level unit tests)

- [ ] **Auth routes**: [apps/api/src/pages/api/v1/auth](../apps/api/src/pages/api/v1/auth) — login, token, session, refresh, logout, callbacks. **Progress:** `session` — [auth-session.test.ts](../apps/testing/src/unit/api-routes/auth-session.test.ts); `logout` (POST) — [auth-logout.test.ts](../apps/testing/src/unit/api-routes/auth-logout.test.ts); `token` (POST auth code exchange) — [auth-token.test.ts](../apps/testing/src/unit/api-routes/auth-token.test.ts); `refresh` (POST) — [auth-refresh.test.ts](../apps/testing/src/unit/api-routes/auth-refresh.test.ts); `login` (GET OAuth start) — [auth-login.test.ts](../apps/testing/src/unit/api-routes/auth-login.test.ts).
- [ ] **Admin routes**: dashboard, users, content, coupons, quiz analytics, mentorship — batch by domain.
- [ ] **Projects / webinar / youfocus / unskilled**: greenfield tests per handler group.
- [ ] **Interview prep** sub-routes: study-guide, aptitude, sheet CRUD, company-types, upload — fill gaps beyond [interview-prep-index](../apps/testing/src/unit/api-routes/interview-prep-index.test.ts) / [dsa-sheet](../apps/testing/src/unit/api-routes/dsa-sheet.test.ts).
- [ ] **Shiksha** nested chapter/bulk routes.
- [x] **Payment**: webhook signature, idempotency, out-of-order events, coupon limits, subscription terms and the sheet paywall run against in-memory MongoDB in [payments.integration.test.ts](../apps/testing/src/integration/payments/payments.integration.test.ts); see [payments.md](./payments.md).

---

## 4. Tests — integration

- [ ] **Wire `src/integration` into CI** (MongoDB service container or consistent memory-server) and document required env vars. **Progress:** memory-server suites run locally via `pnpm --filter @tbe/testing test:integration` ([onboarding API](../apps/testing/src/integration/onboarding/onboarding-api.integration.test.ts), [migration](../apps/testing/src/integration/migration/content-migrate.integration.test.ts), [smoke contract](../apps/testing/src/integration/e2e/smoke-coverage.integration.test.ts)).
- [ ] **Database query integration**: optional tests that call Mongoose models against `mongodb-memory-server` for critical queries (user enrollment, quiz attempt lifecycle, prep logs).
- [ ] **Migration suite**: expand [content-migrate.integration.test.ts](../apps/testing/src/integration/migration/content-migrate.integration.test.ts) for additional `ENTITY_MAP` entities and failure modes. **Progress:** DSA questions, interview sheets (incremental update), quizzes skip-without-contentId, aptitude topics, study guides, **projects**, courses dry-run; failure-mode coverage (e.g. `updateOne` errors) still open.

---

## 5. Tests — E2E

- [x] **Expand Playwright matrix in CI** ([.github/workflows/test-e2e.yml](../.github/workflows/test-e2e.yml)): matrix now includes all registered Playwright projects (`platform`, `prep-yatra`, `quizes`, `techyatra`, `dsayatra`, `resume-yatra`, `oncampus`, `onboarding`); projects without specs pass via `--pass-with-no-tests`.
- [x] **Smoke flows per app**: add one smoke spec per app under `apps/testing/src/e2e/<app>/` with:
  - public landing (or login) renders successfully
  - one critical journey for that app (e.g., enrollment, quiz start, prep dashboard)
  - stable selectors (`getByRole`, `data-testid`) and deterministic mocks/fixtures where needed
  - rollout order: `platform` → `quizes` → `prep-yatra` → `oncampus` → remaining apps
  - progress: smoke coverage now includes `platform`, `prep-yatra`, `quizes`, `dsayatra`, `oncampus`, `techyatra`, `resume-yatra`, and `onboarding` (`smoke.spec.ts`); contract guard — [smoke-coverage.integration.test.ts](../apps/testing/src/integration/e2e/smoke-coverage.integration.test.ts) (required app folders + minimum test count).
- [x] **Product onboarding gate → standalone onboarding app**: E2E for each app that uses `useProductOnboardingGate` — authenticated user with incomplete product onboarding is redirected to `NEXT_PUBLIC_ONBOARDING_URL` (Playwright starts aux `@tbe/onboarding` + injects URL into app `webServer` env). Specs: `onboarding-redirect.spec.ts` under `prep-yatra`, `techyatra`, `dsayatra`, `oncampus`, `resume-yatra`; shared JWT + API mocks in [onboarding-redirect.ts](../apps/testing/src/e2e/fixtures/onboarding-redirect.ts).
- [ ] **API + E2E contract**: add optional contract-mode runs that point E2E to a running `@tbe/api`:
  - add a dedicated script/profile (e.g., `test:e2e:contract`) that exports API URL env vars and starts required services
  - run a focused critical set (auth, enrollment, quiz attempt start) against live API responses
  - keep this lane non-blocking initially; promote to required after flake budget is stable

---

## 6. Security follow-ups

- [ ] **One API proxy**: replace the six drifted `apps/*/src/pages/api/proxy/[...path].ts` copies with one shared handler (drop the catch-all `path` param and hop-by-hop headers everywhere, no URL logging, no localhost fallback in production, a timeout).
- [ ] **Revocable sessions**: refresh tokens live 30 days and logout cannot revoke them; add a per-user token version checked on refresh.
- [ ] **One-time auth codes**: `/auth/token` accepts the same auth code until it expires; bind it with PKCE or store used code ids.
- [ ] **Shared rate limits**: `lib/utils/rateLimit.ts` counts per process, so it does little on serverless; move counters to a shared store if limits matter.
- [ ] **Remaining `?userId=` reads**: routes such as `/gamification?userId=` still read another user's data by id; derive the user from the token.
- [ ] **Platform type errors**: `apps/platform` has ~115 pre-existing `tsc` errors, so only `@tbe/api` is type-checked in CI so far.

## 7. Observability & stability (optional follow-ups)

- [ ] **Flake policy**: document retry limits, timeouts ([playwright.config.ts](../apps/testing/playwright.config.ts)), and Vitest `hookTimeout` for CI.
- [ ] **Sentry/source maps**: verify release mapping for production apps (if applicable).

---

## Appendix — inventory (snapshot)

- API route files (~126): [apps/api/src/pages/api](../apps/api/src/pages/api)
- Vitest unit/api tests: [apps/testing/src/unit](../apps/testing/src/unit), [apps/testing/src/api](../apps/testing/src/api)
- Vitest integration (Mongo memory / contracts): [apps/testing/src/integration](../apps/testing/src/integration)
- E2E specs: [apps/testing/src/e2e](../apps/testing/src/e2e)
