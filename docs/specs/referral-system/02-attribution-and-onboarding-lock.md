# S2: Attribution capture, cross-origin handoff, and onboarding lock

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 4, 5, 6, 7, 14, 16, 18

## Parent

[PRD: Referral System](../../prd/referral-system.md) · Contracts: [00-contracts.md](./00-contracts.md) · Index: [README](./README.md) · Decision: [ADR 0009](../../adr/0009-referral-ledger-and-attribution.md)

## What to build

Create the `Referral` ledger collection, capture `?ref=<code>` across Google OAuth and cross-origin onboarding redirects (`apps/platform` → `apps/onboarding` and Platform `/onboarding` fallback), allow manual entry/edit before onboarding finishes, and permanently lock attribution on onboarding completion.

### 1. `Referral` collection (`apps/api`)

- **`apps/api/src/lib/constants/database.ts`:** Add `REFERRAL: "Referral"` to `DATABASE_MODELS`.
- **`apps/api/src/lib/database/models/Referral.ts`** & export from `models/index.ts`: Implement schema and indexes from [00-contracts.md §3](./00-contracts.md#referral-model-appsapisrclibdatabasemodelsreferralts--s2).
- **`apps/api/src/lib/database/queries/referral.ts`:** Add `createJoinedReferral({ referrerId, refereeId, referralCode, now })`:
  - Inserts `{ referrerId, refereeId, referralCode, status: "JOINED", app: "platform", joinedAt: now, rewardPoints: 0 }`.
  - Handles duplicate key (`11000` on unique `refereeId`) idempotently by returning existing record without erroring or altering its referrer.

### 2. Onboarding API enforcement (`apps/api/src/pages/api/v1/user/onboarding.ts`)

- Parse optional `referralCode` from `req.body`.
- Keep existing auth (`withUserAuth(..., { ownerRequired: true })`) and validation intact.
- When `referralCode` (non-empty trimmed string) is supplied:
  1. Check `SiteSetting.referralSystem` — if `false`, ignore `referralCode` so onboarding succeeds uninterrupted.
  2. Check `alreadyOnboarded` (`existingUser?.isOnboarded === true`): return `400 Bad Request` (`"Referral attribution is locked after onboarding."`).
  3. Validate code via `validateReferralCodeForUser` (must exist, not belong to caller by ID or `normalizeReferralEmail(referrer.email) === normalizeReferralEmail(existingUser.email)`): on failure return `400 Bad Request` before setting `isOnboarded: true`.
  4. Proceed with `onboardUserToDB(...)`, then call `createJoinedReferral(...)` (`rewardPoints: 0`, status `"JOINED"`).
- Also ensure new user creation or onboarding completion assigns `User.referralCode` if missing (when `referralSystem` is `true`).

### 3. Pre-login attribution capture & cross-origin handoff (`packages/utils`, `apps/platform`)

- **`packages/utils/src/referral.ts`:** Implement `saveReferralAttribution(code, now)`, `getStoredReferralCode(now)`, and `clearReferralAttribution()` using `localStorage` (`REFERRAL_ATTRIBUTION_STORAGE_KEY`, **30-day TTL**) + `tbe_ref` cookie fallback ([00-contracts.md §4](./00-contracts.md#4-attribution-storage--cross-origin-handoff-s2)).
- **`apps/platform/src/pages/_app.tsx`:**
  - On route changes / initial mount, if `router.query.ref` is a valid code (`normalizeReferralCode`), call `saveReferralAttribution`.
  - Inside `ensureOnboardingAndSession`, when redirecting an un-onboarded learner to `envConfig.ONBOARDING_URL`, read `getStoredReferralCode()` and append `params.append("ref", code)` alongside `userId`, `email`, `productId`, `from`, `redirect`, and `token`.

### 4. Onboarding manual referral input (`apps/onboarding`, `apps/platform/src/pages/onboarding.tsx`)

- Check `referralSystem` setting (returned via public settings or validation response; keep onboarding form fast and non-blocking if settings fetch fails). When enabled:
  - Read initial `ref` from URL search param (`searchParams.get("ref")`) first, then `getStoredReferralCode()`.
  - Display an optional **"Have a referral code? (Optional)"** input on Onboarding (both `apps/onboarding` and `apps/platform/src/pages/onboarding.tsx`) so learners can view, type, or edit a code before submitting.
  - Validate on blur / debounce via `GET /api/v1/referrals/validate?code=...` (`Authorization: Bearer <token>`), showing clear valid (`Referred by <FirstName>`) or invalid/self-referral message.
  - Include normalized `referralCode` in the `POST /api/v1/user/onboarding` payload when non-empty; clear stored attribution (`clearReferralAttribution()`) on success; emit `REFERRAL_CODE_APPLY` analytics event ([00-contracts.md §7](./00-contracts.md#7-analytics-events-tbeanalytics)).

## Tests

- **Unit (`apps/testing/src/unit/referral/attributionStorage.test.ts`):**
  1. `saveReferralAttribution` stores uppercase code with `expiresAt = capturedAt + 30 days`.
  2. `getStoredReferralCode` returns code before 30 days, returns `null` and cleans up storage once expired (`now > expiresAt`), and rejects malformed codes.
- **Integration (`apps/testing/src/integration/referral/onboardingAttribution.integration.test.ts`):** 3. Valid `referralCode` on first `POST /api/v1/user/onboarding` sets `isOnboarded: true`, creates `Referral` with `status: "JOINED"`, `rewardPoints: 0`, and awards **0** `PointEvent` rows to the referrer. 4. Submitting onboarding a second time (`isOnboarded === true`) with a different or new `referralCode` returns `400` and preserves original `Referral` untouched (permanent lock). 5. Self-referral (same `_id` OR matching normalized email like `Riya+test@example.com` vs exact case `RIYA@GMAIL.COM`) returns `400` and creates no `Referral` row. 6. Unique index on `refereeId` prevents two `Referral` records for one learner even under concurrent requests. 7. When `SiteSetting.referralSystem` is `false`, onboarding with a `referralCode` still completes `isOnboarded: true` smoothly without creating a `Referral`.

## Acceptance criteria

- [ ] `Referral` model and unique `refereeId` index exist and are exported from `@api/lib/database/models`.
- [ ] `?ref=<code>` persists 30 days across landing, login, and OAuth redirect, and is forwarded to `ONBOARDING_URL`.
- [ ] New users can manually enter or edit an optional referral code in both `apps/onboarding` and Platform `/onboarding`.
- [ ] Self-referrals and already-onboarded modifications are rejected cleanly; empty referral code does not block onboarding.
- [ ] Tests 1–7 pass.

## Blocked by

- [S1](./01-referral-code-and-identity.md) merged.
