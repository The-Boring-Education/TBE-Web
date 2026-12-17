# S5: Admin SiteSetting toggle and read-only Referral Overview

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 16, 17

## Parent

[PRD: Referral System](../../prd/referral-system.md) · Contracts: [00-contracts.md](./00-contracts.md) · Index: [README](./README.md)

## What to build

Surface the `referralSystem` **Site Setting** in Admin (default `false`) and add a **read-only Referral Overview** page in `apps/admin` so admins can control rollout and monitor conversion or suspicious referral patterns.

### 1. Admin API (`apps/api/src/pages/api/v1/admin/referrals.ts`)

Protected with `withAdminAuth` + `withApiHandler`:

- Supports `GET` only (`405` otherwise).
- Query params (validated with Zod):
  - `page` (positive int, default `1`)
  - `limit` (1–50, default `20`)
  - `status` (`"ALL" | "JOINED" | "SUCCESSFUL"`, default `"ALL"`)
  - `search` (optional trimmed string, matched case-insensitively against `referralCode`, or referrer/referee `name` / `email`)
- Computes and returns `AdminReferralsOverviewResponse` ([00-contracts.md §6](./00-contracts.md#get-apiv1adminreferrals--auth-withadminauth-s5)):
  - `totals`: `totalJoined`, `totalSuccessful`, `conversionRate`, `totalPointsAwarded`.
  - `flags` (read-only heuristics for suspicious activity using existing data, capped to top 20):
    1. `HIGH_UNCONVERTED_COUNT`: Referrer with `>= 5` `JOINED` referrals and `0` `SUCCESSFUL` referrals.
    2. `BURST_SAME_DOMAIN`: Referrer with `>= 3` referees sharing a non-common email domain (or identical rapid-domain pattern) within 24 hours.
    3. `RAPID_JOIN_BURST`: Referrer accumulating `>= 5` `JOINED` referrals within a single 1-hour window.
  - `referrals`: Paginated table rows showing code, status, points, timestamps, and referrer/referee `{ id, name, email }`.

### 2. Admin UI (`apps/admin`)

- **Site Settings (`apps/admin/src/pages/SiteSettingsPage.tsx`):** Automatically renders `referralSystem` switch once S1 updates `SITE_SETTING_DEFAULTS` & `SITE_SETTING_DETAILS` — verify toggle + confirmation dialog copy work cleanly for `referralSystem`.
- **`apps/admin/src/api/referralsApi.ts`:** React Query hook `useAdminReferrals({ page, limit, status, search })`.
- **`apps/admin/src/pages/ReferralsPage.tsx`:** Read-only overview page displaying:
  - Rollout status banner linking to `/site-settings` (shows whether `Referral System` is currently ON or OFF in the selected Admin environment).
  - Top summary KPI cards: `Total Referrals (Joined)`, `Successful`, `Conversion Rate`, `Lifetime Points Awarded`.
  - Suspicious Activity section (rendered when `flags.length > 0`, showing flagged referrer, code, counts, and reason badge — strictly read-only, no revoke/payout buttons in v1).
  - Searchable, status-filterable, paginated referrals table.
- **Navigation (`apps/admin/src/App.tsx` & `apps/admin/src/components/layout/Sidebar.tsx`):** Add `/referrals` route and Sidebar entry (`Referrals`).

## Tests

- **Integration (`apps/testing/src/integration/referral/adminReferrals.integration.test.ts`):**
  1. Unauthenticated or non-admin caller gets `401`/`403` on `GET /api/v1/admin/referrals`.
  2. Returns accurate `totals` (`totalJoined`, `totalSuccessful`, `conversionRate`, `totalPointsAwarded`), filters by `status` (`JOINED` vs `SUCCESSFUL`), filters by `search` (code/email), and paginates accurately.
  3. Surfaces `HIGH_UNCONVERTED_COUNT` and `RAPID_JOIN_BURST` anomaly flags when synthetic test data crosses thresholds.
  4. `SiteSettings` API includes `referralSystem` defaulting to `false` and persists admin toggle `true`/`false`.

## Acceptance criteria

- [ ] `referralSystem` is manageable in Admin → Site Settings and defaults to `false`.
- [ ] `GET /api/v1/admin/referrals` enforces `withAdminAuth` and returns accurate paginated totals, rows, and suspicious-activity flags.
- [ ] Admin Sidebar + `/referrals` page renders KPI cards, anomaly flags, filters, and pagination strictly read-only (no manual credit/revoke mutations in v1).
- [ ] `pnpm --filter @tbe/admin check-types` / build and Integration tests 1–4 pass.

## Blocked by

- [S1](./01-referral-code-and-identity.md), [S2](./02-attribution-and-onboarding-lock.md), and [S3](./03-learning-action-milestone-and-points.md) merged.
