# S4: Platform `/referrals` page and `/learn` entry points

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 1, 2, 3, 11, 12, 13, 16

## Parent

[PRD: Referral System](../../prd/referral-system.md) · Contracts: [00-contracts.md](./00-contracts.md) · Index: [README](./README.md)

## What to build

Build the learner-facing Referral Hub at **`/referrals`** in `apps/platform`, link it from Platform navigation/profile surfaces, and add lightweight **"Invite Friends"** entry points on **`/learn`** (and optionally after learning milestones). All UI obeys `SiteSetting.referralSystem`.

### 1. Routes, navigation & profile entry points

- **`packages/constants/src/routes.ts`:** Add `referrals: "/referrals"` (or under `routes.user.referrals` + top-level `routes.referrals = "/referrals"`).
- **`packages/components/src/common/Images/UserAvatar.tsx` (or Platform user profile links) & `apps/platform/src/pages/user/profile.tsx`:**
  - Add a **"Refer & Earn Points"** / **"Referrals"** link pointing to `/referrals` when `referralSystem` is enabled (in `UserAvatar` dropdown on Platform and/or as a card/tab CTA on `/user/profile`).
- **`packages/components/src/learn/LearnDashboardContainer.tsx` (used by `apps/platform/src/pages/learn/[[...slug]].tsx`):**
  - Add a compact, non-intrusive **"Invite Friends"** card/CTA linking to `/referrals` when `referralSystem` is enabled, so learners see it naturally on `/learn` without crowding active study controls.
  - Optional post-milestone prompt: a dismissible inline banner/CTA after completing a chapter/course linking to `/referrals`.

### 2. Dedicated `/referrals` page (`apps/platform/src/pages/referrals.tsx` + shared UI in `packages/components`)

- Auth-protected (unauthenticated visitors redirect cleanly to `/login?returnTo=/referrals`, preserving existing Platform protected-page pattern seen in `apps/platform/src/pages/learn/[[...slug]].tsx`).
- Fetches `GET /api/v1/referrals/me`.
- When `enabled === false`: renders a clean empty/unavailable notice ("Referral program is currently unavailable") with a button back to `/learn`.
- When `enabled === true`, renders:
  1. **Hero / Share Box:**
     - Displays the learner's short Referral Code (`TBE-7K2M`) with one-click copy (reusing `CopyButton` or button + toast).
     - Displays the full shareable Referral Link (`https://theboringeducation.com/?ref=TBE-7K2M`) with Copy Link action.
     - **Social share buttons:** **WhatsApp**, **LinkedIn**, and **X** pre-populated with a concise, friendly invite message + invite link (built via pure helper `buildReferralShareIntents` in `packages/utils/src/referral.ts`).
     - Explains the rule clearly in plain copy: _"Earn 20 Lifetime Points when a friend joins with your link and completes their first learning lesson or question."_
  2. **Summary Metrics Strip:**
     - `Friends Joined` (`summary.totalJoined`)
     - `Successful Referrals` (`summary.totalSuccessful`)
     - `Lifetime Points Earned` (`summary.pointsEarned`)
  3. **Referral Activity List:**
     - Displays each referred learner's **masked name** (`Aarav K.`), avatar fallback, status pill (`Joined` vs `Successful`), and formatted date.
     - Empty state when `referrals.length === 0` encouraging the first invite.
- Fires `@tbe/analytics` events (`REFERRAL_LINK_COPY` on link/code copy, `REFERRAL_SHARE_CLICK` on WhatsApp/LinkedIn/X click — [00-contracts.md §7](./00-contracts.md#7-analytics-events-tbeanalytics)).

## Tests

- **Unit (`apps/testing/src/unit/referral/ReferralsPage.test.tsx`):**
  1. Renders code (`TBE-7K2M`), shareable link, WhatsApp/LinkedIn/X/Copy buttons, summary counts, and masked referee rows (`Joined` / `Successful`).
  2. Never renders raw email text or unmasked PII.
  3. Renders clean empty state when `referrals` is empty.
  4. Renders unavailable state when `enabled === false`.
  5. Clicking Copy Link or Social Share invokes `trackEvent` with expected `ANALYTICS_EVENTS` name and flat params.

## Acceptance criteria

- [ ] `/referrals` is reachable from Platform navigation/profile and `/learn` CTA, requires login, and renders cleanly on mobile (390px) and desktop (1440px).
- [ ] WhatsApp, LinkedIn, X, Copy Code, and Copy Link all work with valid `?ref=<code>` URLs.
- [ ] Summary counts and `Joined` / `Successful` status list render accurate data with masked names only.
- [ ] Entry points and `/referrals` respect `SiteSetting.referralSystem` (`false` hides CTAs and shows disabled state).
- [ ] Unit tests 1–5 pass.

## Blocked by

- [S1](./01-referral-code-and-identity.md), [S2](./02-attribution-and-onboarding-lock.md), and [S3](./03-learning-action-milestone-and-points.md) merged.
