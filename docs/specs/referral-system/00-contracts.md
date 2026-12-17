# Referral System: shared contracts

Index: [README](./README.md) · PRD: [referral-system.md](../../prd/referral-system.md) · Decision: [ADR 0009](../../adr/0009-referral-ledger-and-attribution.md) · Glossary: [CONTEXT.md](../../../CONTEXT.md)

Every name, constant, data model, and API shape shared by more than one slice is defined here once. Slice specs link to these sections instead of redefining them.

## 1. Constants & Names

Introduced in **S1**:

```ts
export const REFERRAL_CODE_PREFIX = "TBE-";
/** Unambiguous uppercase alphanumeric characters (excludes 0, O, 1, I). */
export const REFERRAL_CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const REFERRAL_CODE_SUFFIX_LENGTH = 4;
export const REFERRAL_CODE_REGEX = /^TBE-[A-HJ-NP-Z2-9]{4,8}$/;

export const REFERRAL_STATUSES = ["JOINED", "SUCCESSFUL"] as const;
export type ReferralStatus = (typeof REFERRAL_STATUSES)[number];

/** Pre-login ?ref= persistence window on Platform (30 days). */
export const REFERRAL_ATTRIBUTION_TTL_DAYS = 30;
export const REFERRAL_ATTRIBUTION_STORAGE_KEY = "tbe_referral_attribution";

/** Existing @tbe/constants / api constants entry reused in S3 (20 Lifetime Points). */
// UserPointsActionType: "REFER" (value = 20, category = "ENGAGEMENT")
```

**Normalization helper (`normalizeReferralCode`):** trims whitespace, uppercases, and validates against `REFERRAL_CODE_REGEX`. Returns `string | null`.

**Email normalization helper (`normalizeReferralEmail`):** `email.trim().toLowerCase()` (used for self-referral matching).

## 2. Site Setting

Introduced in **S1** (type/constant/default) and surfaced in Admin UI in **S5**:

- Add `"referralSystem"` to `SiteSettingKey` in `packages/types/src/siteSettings.ts`.
- Add `referralSystem: false` to `SITE_SETTING_DEFAULTS` in `packages/constants/src/siteSettings.ts` so the feature ships **dark (off) by default**.
- Add entry to `SITE_SETTING_DETAILS`:
  - `label`: `"Referral System"`
  - `description`: `"Enables the /referrals learner page, /learn Invite Friends prompts, and onboarding referral code attribution."`

Backend rule: helpers read `getSiteSettingsFromDB()` (or equivalent existing `siteSetting.ts` query) so toggling `referralSystem` takes effect immediately without redeployment.

## 3. Data Models

### `User.referralCode` addition (`apps/api/src/lib/database/models/User.ts`) — S1

```ts
referralCode: {
  type: String,
  unique: true,
  sparse: true,
  uppercase: true,
  trim: true,
}
```

- Sparse unique index ensures existing users without a code don't collide on `null`/`undefined`.
- Never derived from `userName`.

### `Referral` model (`apps/api/src/lib/database/models/Referral.ts`) — S2

Registered in `DATABASE_MODELS.REFERRAL = "Referral"` and exported from `apps/api/src/lib/database/models/index.ts`.

| Field          | Type     | Required | Notes                                                    |
| -------------- | -------- | -------- | -------------------------------------------------------- |
| `referrerId`   | ObjectId | yes      | Ref `User`, indexed                                      |
| `refereeId`    | ObjectId | yes      | Ref `User`, **unique index** (max one referrer per user) |
| `referralCode` | String   | yes      | Snapshot of code applied at onboarding (`TBE-XXXX`)      |
| `status`       | String   | yes      | `"JOINED" \| "SUCCESSFUL"`, default `"JOINED"`           |
| `app`          | String   | yes      | Default `"platform"` (prepares for multi-app v2)         |
| `joinedAt`     | Date     | yes      | Timestamp when onboarding locked attribution             |
| `successfulAt` | Date     | no       | Set atomically when first Learning Action completes      |
| `rewardPoints` | Number   | yes      | `0` while `JOINED`; `20` when `SUCCESSFUL`               |
| `rewardedAt`   | Date     | no       | Set alongside `successfulAt` when `REFER` event commits  |
| `createdAt`    | Date     | auto     | Mongoose timestamps                                      |
| `updatedAt`    | Date     | auto     | Mongoose timestamps                                      |

Compound indexes:

- `{ refereeId: 1 }` (`unique: true`)
- `{ referrerId: 1, status: 1, joinedAt: -1 }`
- `{ joinedAt: -1 }` (for Admin overview sorting)

## 4. Attribution Storage & Cross-Origin Handoff (S2)

Because `apps/platform` (`theboringeducation.com`) and `apps/onboarding` (`onboarding.theboringeducation.com`) run on different origins:

1. On any `apps/platform` route load, if query parameter `ref` is present and matches `REFERRAL_CODE_REGEX` after normalization, persist:
   ```ts
   interface StoredReferralAttribution {
     code: string;
     capturedAt: number; // epoch ms
     expiresAt: number; // capturedAt + 30 days
   }
   ```
   in `localStorage` (`REFERRAL_ATTRIBUTION_STORAGE_KEY`) and mirror in a first-party cookie (`tbe_ref=<code>; Max-Age=2592000; Path=/; SameSite=Lax`).
2. Whenever `getStoredReferralCode()` is read and `Date.now() > expiresAt`, discard it and return `null`.
3. In `apps/platform/src/pages/_app.tsx`, when redirecting a non-onboarded learner (`isOnboarded === false`) to `envConfig.ONBOARDING_URL`:
   - Read `getStoredReferralCode()`.
   - If non-null, append `params.append("ref", storedCode)` to the redirect URL parameters alongside `userId`, `email`, `productId`, `from`, `redirect`, and `token`.
4. Both `apps/onboarding` and fallback `apps/platform/src/pages/onboarding.tsx` pre-fill the optional referral code field from `searchParams.get("ref")` first, falling back to `getStoredReferralCode()`, allowing manual edit until submit.
5. Upon successful onboarding completion, clear the stored attribution.

## 5. Privacy Masking Helper (S4)

Server-side only (`maskRefereeName(name?: string | null): string`):

- Trim whitespace. If empty, return `"Learner"`.
- Single word `"Aarav"` → `"Aarav"`.
- Multiple words `"Aarav Kumar"` → `"Aarav K."` (first name + uppercase first letter of last word + `.`).
- **Rule:** Referee `email`, `phone`, `contactNo`, and internal IDs are never serialized in `/api/v1/referrals/me`.

## 6. API Endpoints

All routes live under `apps/api/src/pages/api/v1/` and use `withApiHandler` + standard `sendAPIResponse`.

### `GET /api/v1/referrals/me` — Auth: `withUserAuth` (S1 + S4)

Returns the signed-in learner's Referral Code (lazily generating and saving it on `User` if unset when `referralSystem` is `true`), shareable invite URL, summary metrics, and masked referee list.

Response `data`:

```ts
interface MyReferralsResponse {
  enabled: boolean; // reflects SiteSetting.referralSystem
  referralCode: string | null; // null only if feature disabled & user had no code
  shareUrl: string | null; // e.g. `${platformUrl}/?ref=${referralCode}`
  summary: {
    totalJoined: number; // status JOINED or SUCCESSFUL
    totalSuccessful: number; // status SUCCESSFUL
    pointsEarned: number; // total REFER points awarded
  };
  referrals: Array<{
    id: string;
    refereeName: string; // masked via maskRefereeName
    refereeImage?: string;
    status: ReferralStatus;
    joinedAt: string;
    successfulAt?: string;
  }>;
}
```

### `GET /api/v1/referrals/validate?code=TBE-7K2M` — Auth: `withUserAuth` (S1 + S2)

Checks if a code is valid, referral system is enabled, and not a self-referral for the calling user.

Response `data`:

```ts
interface ValidateReferralResponse {
  valid: boolean;
  reason?:
    | "DISABLED"
    | "INVALID_FORMAT"
    | "NOT_FOUND"
    | "SELF_REFERRAL"
    | "ALREADY_ONBOARDED";
  referrerFirstName?: string; // only first token of referrer's name when valid
}
```

### `POST /api/v1/user/onboarding` extension (`apps/api/src/pages/api/v1/user/onboarding.ts`) — S2

- Accepts optional `referralCode?: string` in request body alongside existing onboarding fields (`userName`, `occupation`, `purpose`, `contactNo`, `from`).
- Guards when `referralCode` is non-empty:
  1. Check `SiteSetting.referralSystem`: if `false`, ignore `referralCode` silently so onboarding completes normally.
  2. If caller `existingUser.isOnboarded === true`: return `400 Bad Request` (`REFERRAL_LOCKED_AFTER_ONBOARDING`) — attribution cannot be attached/changed post-onboarding.
  3. Validate format + look up referrer + block self-referral (`referrer._id.equals(userId)` or `normalizeReferralEmail(referrer.email) === normalizeReferralEmail(existingUser.email)`): return `400 Bad Request` (`INVALID_REFERRAL_CODE` / `SELF_REFERRAL_NOT_ALLOWED`).
  4. Persist user onboarding (`isOnboarded: true`) and create `Referral { referrerId, refereeId: userId, referralCode, status: "JOINED", app: "platform", joinedAt: now, rewardPoints: 0 }` idempotently (ignore `E11000` duplicate on `refereeId`).

### `GET /api/v1/admin/referrals` — Auth: `withAdminAuth` (S5)

Query params: `page` (default `1`), `limit` (default `20`, max `50`), `status` (`ALL | JOINED | SUCCESSFUL`), `search` (matches referrer email/name/code or referee email/name).

Response `data`:

```ts
interface AdminReferralsOverviewResponse {
  enabled: boolean; // SiteSetting.referralSystem
  totals: {
    totalJoined: number; // all Referral docs
    totalSuccessful: number;
    conversionRate: number; // 0-100 rounded to 1 decimal
    totalPointsAwarded: number;
  };
  flags: Array<{
    referrerId: string;
    referrerName: string;
    referrerEmail: string;
    referralCode: string;
    reason: "HIGH_UNCONVERTED_COUNT" | "BURST_SAME_DOMAIN" | "RAPID_JOIN_BURST";
    joinedCount: number;
    successfulCount: number;
    detail: string;
  }>;
  referrals: Array<{
    id: string;
    referralCode: string;
    status: ReferralStatus;
    rewardPoints: number;
    joinedAt: string;
    successfulAt?: string;
    referrer: { id: string; name: string; email: string };
    referee: { id: string; name: string; email: string };
  }>;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
```

## 7. Analytics Events (`@tbe/analytics`)

Add typed entries to `ANALYTICS_EVENTS` in `packages/analytics/src/events.ts` (snake_case, flat params):

| Event Constant         | Event Name             | Required Flat Params                         | Fired When                                   |
| ---------------------- | ---------------------- | -------------------------------------------- | -------------------------------------------- |
| `REFERRAL_CODE_APPLY`  | `referral_code_apply`  | `source: string`, `via: "link" \| "manual"`  | New learner completes onboarding with a code |
| `REFERRAL_LINK_COPY`   | `referral_link_copy`   | `source: string`, `target: "link" \| "code"` | Referrer copies invite link or code          |
| `REFERRAL_SHARE_CLICK` | `referral_share_click` | `channel: "whatsapp" \| "linkedin" \| "x"`   | Referrer clicks a social share button        |
