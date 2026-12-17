# S1: Referral code generation and learner identity

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 1, 2, 16, 18

## Parent

[PRD: Referral System](../../prd/referral-system.md) · Contracts: [00-contracts.md](./00-contracts.md) · Index: [README](./README.md) · Decision: [ADR 0009](../../adr/0009-referral-ledger-and-attribution.md)

## What to build

Give every learner a unique, non-PII **Referral Code** (`TBE-XXXX`), lay down the `referralSystem` **Site Setting** default (`false`), and add the referral read/validation endpoints needed before attribution or UI slices start.

### 1. Shared constants, validation & Site Setting contract (`packages/types`, `packages/constants`, `packages/utils`)

- **`packages/types/src/siteSettings.ts`:** Add `"referralSystem"` to `SiteSettingKey`.
- **`packages/constants/src/siteSettings.ts`:** Add `referralSystem: false` to `SITE_SETTING_DEFAULTS` and add its label/description to `SITE_SETTING_DETAILS` ([00-contracts.md §2](./00-contracts.md#2-site-setting)).
- **`packages/constants/src/referral.ts`** (re-exported via `packages/constants/src/index.ts`): Define `REFERRAL_CODE_PREFIX`, `REFERRAL_CODE_ALPHABET`, `REFERRAL_CODE_SUFFIX_LENGTH`, `REFERRAL_CODE_REGEX`, `REFERRAL_STATUSES`, `REFERRAL_ATTRIBUTION_TTL_DAYS`, and `REFERRAL_ATTRIBUTION_STORAGE_KEY` ([00-contracts.md §1](./00-contracts.md#1-constants--names)).
- **`packages/utils/src/referral.ts`** (re-exported via `packages/utils/src/index.ts`): Add pure helpers `normalizeReferralCode`, `normalizeReferralEmail`, `maskRefereeName`, and `buildReferralShareUrl` (appending `?ref=<code>` cleanly to Platform base URL).

### 2. User schema & code generator (`apps/api`)

- **`apps/api/src/lib/database/models/User.ts` & `packages/types/src/database.ts`:** Add optional `referralCode?: string` (`unique: true`, `sparse: true`, `uppercase: true`, `trim: true`).
- **`apps/api/src/lib/database/queries/referral.ts`:**
  - `generateUniqueReferralCode(maxAttempts = 8)`: generates `TBE-` + 4 random chars from `REFERRAL_CODE_ALPHABET` (`crypto.randomInt`) and never derives codes from `userName`.
  - `ensureUserReferralCode(userId)`: idempotently returns the learner's existing `User.referralCode`, or atomically assigns a new unique one (`User.findOneAndUpdate({ _id: userId, $or: [{ referralCode: { $exists: false } }, { referralCode: null }, { referralCode: "" }] }, { $set: { referralCode: candidate } }, { new: true })`), retrying on duplicate key error `11000`.
  - `validateReferralCodeForUser({ code, userId, email })`: checks `getSiteSettingsFromDB()`, normalizes code, fetches referrer by `{ referralCode }` (only `_id`, `name`, `email`), checks `!referrer._id.equals(userId)` and normalized email mismatch (`normalizeReferralEmail`), and checks whether calling user is already onboarded (`isOnboarded === true`).

### 3. API routes (`apps/api`)

- **`GET /api/v1/referrals/me`** (`apps/api/src/pages/api/v1/referrals/me.ts`, protected with `withUserAuth` + `withApiHandler`):
  - Reads `SiteSetting.referralSystem`.
  - When `enabled === true`, calls `ensureUserReferralCode(req.user.id)` and returns `MyReferralsResponse` ([00-contracts.md §6](./00-contracts.md#get-apiv1referralsme--auth-withuserauth-s1--s4)) (with empty list/zero counts until S2/S3 add the `Referral` collection, or querying `Referral` once present).
  - When `enabled === false`, returns `{ enabled: false, referralCode: user.referralCode ?? null, shareUrl: ..., summary: { totalJoined: 0, totalSuccessful: 0, pointsEarned: 0 }, referrals: [] }` without generating new codes.
- **`GET /api/v1/referrals/validate`** (`apps/api/src/pages/api/v1/referrals/validate.ts`, protected with `withUserAuth` + `withApiHandler`):
  - Validates `?code=...` using `validateReferralCodeForUser` and returns `ValidateReferralResponse` ([00-contracts.md §6](./00-contracts.md#get-apiv1referralsvalidatecodetbe-7k2m--auth-withuserauth-s1--s2)). Never returns referrer email or user ID.

## Tests

- **Unit (`apps/testing/src/unit/referral/`):**
  1. `normalizeReferralCode` trims, lower-to-upper normalizes, and rejects malformed/ambiguous (`0/O/1/I`) strings.
  2. `maskRefereeName` handles single names, multi-word names, extra whitespace, and empty/null strings without leaking email.
  3. `generateUniqueReferralCode` output always matches `REFERRAL_CODE_REGEX` and never resembles a user's `userName`.
- **Integration (in-memory MongoDB, `apps/testing/src/integration/referral/referralCode.integration.test.ts`):** 4. `ensureUserReferralCode` generates one `TBE-XXXX` code and returns the exact same code on repeated or concurrent calls (sparse unique index doesn't conflict across users without codes). 5. `GET /api/v1/referrals/validate` rejects self-referrals (matching ID or differing-case email), malformed/unknown codes, `ALREADY_ONBOARDED` callers, and returns `{ valid: true, referrerFirstName }` (without leaking referrer email) for an eligible learner. 6. When `SiteSetting.referralSystem` is `false`, `validate` returns `{ valid: false, reason: "DISABLED" }` and `/me` skips new code generation.

## Acceptance criteria

- [ ] `referralSystem` exists in `SITE_SETTING_DEFAULTS` as `false`, and existing `SiteSetting` tests pass.
- [ ] `User.referralCode` has a `sparse`, `unique` index; no existing `User` documents conflict.
- [ ] Codes follow `TBE-XXXX`, exclude `0/O/1/I`, and are never derived from `userName`.
- [ ] `GET /api/v1/referrals/me` and `GET /api/v1/referrals/validate` require `withUserAuth` and never leak referrer/referee emails.
- [ ] Tests 1–6 pass cleanly alongside existing test suites.

## Blocked by

None. Can start immediately from `development`.
