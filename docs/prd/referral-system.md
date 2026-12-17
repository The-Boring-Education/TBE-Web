# PRD: Referral System: Organic Learner Invites, Milestone Tracking and Lifetime Points

> **Status:** ready-for-agent · **Specs:** [docs/specs/referral-system](../specs/referral-system/README.md), one per slice plus shared contracts (repo-only, tracked on docs PR) · **Glossary:** [CONTEXT.md](../../CONTEXT.md): **Referral Code**, **Referral Link**, **Referral Attribution**, **Joined Referral**, **Successful Referral**, **Referral Overview**, **Site Setting** · **Decision record:** [ADR 0009](../adr/0009-referral-ledger-and-attribution.md)

## Problem Statement

The Boring Education relies on learners discovering the platform organically or through direct word of mouth, yet there is no structured way inside the product for a happy learner to invite friends or see who joined because of them. Today:

- Learners who want to recommend TBE must copy generic page links by hand with no personal invite link, no referral code, and no recognition when peers join and learn.
- The codebase already defines an unused gamification action `REFER` (`20` points, categorized as `ENGAGEMENT`), but no user referral code, attribution capture, referral ledger, or API endpoint wires it up.
- Without a genuine-engagement gate, naive "reward on signup" referrals can easily be gamed with disposable or duplicate accounts.
- Without a dark-launch switch (`SiteSetting`) and a read-only Admin overview, the team cannot roll out referrals safely or monitor suspicious patterns without a code release.

## Goals

- **Drive organic learner acquisition** on the Platform (`apps/platform`) by making inviting friends effortless from `/referrals`, `/learn`, and user profile entry points.
- **Reward real learning, not fake signups**, via a two-stage milestone (`Joined` at onboarding completion, `Successful` after at least one genuine Learning Action).
- **Preserve privacy and trust** by using non-PII auto-generated short referral codes and masking referee details in the referrer's list.
- **Ship dark and monitor safely** via a `SiteSetting` rollout toggle (`referralSystem`, off by default) and a read-only Admin Referral Overview.

## Solution

A v1 **Referral System** scoped to the **Platform** (`apps/platform` + `apps/onboarding` + `apps/api` + `apps/admin`), designed cleanly so other TBE apps can adopt it later without schema rewrites:

- **Unique Referral Code & Invite Link:** Every learner receives an auto-generated, short, non-PII **Referral Code** (for example, `TBE-7K2M` — never derived from `userName`) and a shareable Platform **Referral Link** (`?ref=<code>`). Existing users get their code lazily when needed; new users get one automatically.
- **Attribution Across OAuth & Onboarding:** Visiting Platform with `?ref=<code>` stores attribution for **30 days** in browser storage and forwards it across Google OAuth and cross-origin onboarding redirects (`apps/platform` → `ONBOARDING_URL`). During onboarding (`apps/onboarding` and Platform fallback `/onboarding`), new learners (`isOnboarded: false`) can also type or edit a referral code before submitting. Once onboarding finishes, attribution is **permanently locked** and creates a `JOINED` referral record.
- **Two-Stage Milestones & Lifetime Points:**
  - **Joined:** Recorded when the referred learner finishes onboarding (`isOnboarded: true`). Earns zero points.
  - **Successful:** Promoted atomically (at most once per referred learner) when the referred learner completes their **first qualifying Learning Action** through `pointLedger.ts`. This credits the referrer with **`REFER: 20` Lifetime Points** (logged as an `ENGAGEMENT` `PointEvent`, so weekly/monthly **Period Scores** and leaderboards remain unaffected). Once `Successful`, it never reverses even if the learner later undoes that Learning Action.
- **Dedicated `/referrals` Hub & Lightweight Entry Points:** Platform adds a **`/referrals`** page reachable from the navigation/profile menu, showing the learner's code, invite link, **WhatsApp / LinkedIn / X / Copy** share buttons, summary counts (`Joined`, `Successful`, points earned), and a privacy-safe referral status list. Lightweight **"Invite Friends"** CTAs appear on **`/learn`** and optionally after learning milestones.
- **Admin Rollout Control & Read-Only Overview:** `referralSystem` is added as a `SiteSetting` (default `false` so v1 ships dark). Admin gets a read-only **Referrals** overview page showing totals, conversion (`Joined` → `Successful`), and basic anomaly indicators to flag suspicious activity.

## Users

- **Referrer (Existing Learner):** Studies on Platform, wants a quick way to recommend TBE to peers via WhatsApp/LinkedIn/X or a copied link, and wants transparent status updates (`Joined` vs `Successful`) and Lifetime Points credit when friends actually start learning.
- **Referee (New / Non-Onboarded Learner):** Discovers TBE through a friend's link or code, signs in via Google OAuth, completes onboarding without losing attribution, and optionally enters/corrects a referral code before completing onboarding.
- **Admin:** Controls v1 availability per environment via Site Settings, monitors adoption and conversion, and checks for suspicious clusters or stagnant signups via the read-only overview.

## User Stories

### Sharing & referral identity

1. As a learner, I want an auto-generated, short Referral Code (like `TBE-7K2M`) and shareable invite link, so that I don't expose my username or configure anything before inviting friends.
2. As an existing learner who joined before referrals launched, I want my Referral Code generated automatically the first time I visit `/referrals`, so that I can start referring immediately.
3. As a learner, I want one-click share buttons for **WhatsApp**, **LinkedIn**, **X**, and **Copy Link / Code**, so that sharing takes seconds on desktop and mobile.

### Attribution & onboarding

4. As an invited visitor clicking `?ref=<code>`, I want my referral attribution remembered across landing, Google login, and onboarding (even across the external onboarding app redirect), so that I don't have to re-type the code.
5. As a new user who arrived without a referral link (or heard a code verbally), I want an optional field during onboarding to enter or change a referral code, with instant valid/invalid feedback, before my onboarding completes.
6. As a new user who forgets or mistypes a code, I want invalid referral codes clearly rejected with helpful feedback (never silently breaking my onboarding if left optional/cleared).
7. As the platform, once a learner completes onboarding (`isOnboarded: true`), I want their referral attribution locked permanently, so that historical cohorts cannot be tampered with retroactively.

### Milestones & points

8. As a referrer, I want to see friends move from **Joined** (after onboarding) to **Successful** (after their first genuine Learning Action), so that I know who actually started studying.
9. As a referrer, I want to earn **`20` Lifetime Points** (`REFER`) automatically when a referred learner reaches `Successful`, with zero points granted at `Joined`, so that real engagement is rewarded rather than empty signups.
10. As a competitive learner on the Period leaderboard, I want referral points to count only toward **Lifetime Points** and never toward daily/weekly/monthly **Period Scores**, so that studying stays the only way to climb Period Leaderboards.

### Entry points & status tracking

11. As a learner, I want a dedicated **`/referrals`** page accessible from the Platform navigation/profile menu showing my code, invite link, summary counts, and list of referred learners (`Joined` / `Successful`), so that everything lives in one clear place.
12. As a learner actively studying on **`/learn`**, I want a lightweight **"Invite Friends"** entry point (and optional subtle prompts after learning milestones), so that I discover referrals at moments of high satisfaction without cluttering my study view.

### Privacy & anti-abuse

13. As a referred learner, I want only my display name / masked name, avatar, milestone status, and date shown on my referrer's `/referrals` list — never my email address or learning details — so that my privacy is protected.
14. As the platform, I want self-referrals blocked by both user ID and normalized email, so that a learner cannot refer themselves.
15. As the platform, I want referral reward promotion (`JOINED` → `SUCCESSFUL`) claimed atomically at most once per referred learner, so that concurrent learning actions can never double-credit a referrer.

### Admin rollout & overview

16. As an admin, I want referrals controlled by a **`SiteSetting`** (`referralSystem`, off by default), so that we can deploy safely, verify in Dev/Preview, and enable or pause referrals without a release.
17. As an admin, I want a **read-only Referral Overview** in the Admin app showing overall referral counts, conversion rate, recent referrals, and suspicious-activity indicators, so that I can monitor abuse without needing database scripts.

### Developers

18. As a developer, I want referral identity (`User.referralCode`) and referral attribution/milestones (`Referral` collection) cleanly separated from `PointEvent`, and documented in shared contracts (`00-contracts.md`), so that future TBE apps or v2 milestone perks can extend v1 cleanly.

## Functional Requirements & Business Rules

Confirmed v1 product rules from requirements clarification:

1. **App Scope (v1):** **Platform only** (`apps/platform`, plus its onboarding flow through `apps/onboarding` and fallback `/onboarding`, backed by `apps/api` and monitored in `apps/admin`). Structure contracts cleanly so additional TBE apps can opt in later.
2. **Referral Code Generation:**
   - Format: `TBE-XXXX` (upper-case alphanumeric suffix, ambiguity-free alphabet excluding `0`, `O`, `1`, `I`, normalized case-insensitively on lookup).
   - Auto-generated and unique (`unique`, `sparse` index on `User.referralCode`). Never derived from `userName`.
   - Generated lazily on demand (when visiting `/referrals` / requesting `GET /api/v1/referrals/me`) and during onboarding/user creation when feature is enabled.
3. **Attribution & Cross-Origin Persistence:**
   - Shareable link points to Platform home (or landing URL) with `?ref=<CODE>`.
   - Capturing `?ref=` persists it in first-party storage/cookie with a **30-day TTL**.
   - When Platform redirects a non-onboarded learner to the external onboarding app (`envConfig.ONBOARDING_URL` in `apps/platform/src/pages/_app.tsx`), it forwards `ref` in the redirect query params alongside `userId`, `email`, and `token`.
   - During onboarding, the new learner may view, enter, or edit the optional referral code. Empty input skips attribution. Non-empty invalid or self-referential codes return a clear validation error without completing attribution until corrected or cleared.
4. **Eligibility & One-Time Lock:**
   - **Strict new-user rule:** Only learners with `isOnboarded === false` may apply or change a referral code.
   - **Permanent lock:** Submitting onboarding (`POST /api/v1/user/onboarding` with `isOnboarded: true`) permanently locks attribution. Users who are already onboarded cannot attach or modify a referrer later.
   - **One referrer per referee:** Enforced at the database level via a unique index on `Referral.refereeId`.
5. **Self-Referral Blocking:**
   - Blocked whenever referrer `_id === referee._id` OR `normalizeEmail(referrer.email) === normalizeEmail(referee.email)` (handles case differences and Gmail dot/plus aliases if configured consistently, at minimum case-insensitive trimmed match).
6. **Two-Stage Milestone Lifecycle:**
   - **`JOINED`:** Created inside onboarding completion when a valid non-self referral code was supplied. Awards **0 points**.
   - **`SUCCESSFUL`:** Triggered inside `pointLedger.ts` (`recordPointEvent`) immediately after the referee records their **first qualifying non-reversal `LEARNING_ACTION`** (e.g., completing a chapter, question, or quiz — any action where `classifyPointAction(actionType)` is not `"ENGAGEMENT"`).
   - Promotion uses an atomic single-winner update (`status: "JOINED"` → `"SUCCESSFUL"`) so only one concurrent request can claim and award the referrer.
   - Once `SUCCESSFUL`, the state and points are **irreversible** in v1 (subsequent un-completion of that Learning Item by the referee does not revert `SUCCESSFUL` or deduct the referrer's points).
7. **Rewards (v1):**
   - Referrer earns **`REFER` = `20` Lifetime Points** (already configured in `@tbe/constants`), recorded once via `recordPointEvent({ userId: referrerId, actionType: "REFER", itemId: refereeId, app: "platform" })`.
   - `REFER` is classified as `ENGAGEMENT`: updates `Gamification.points` and `PointEvent`, **never** increments `PeriodScore` or Period Leaderboards.
   - **No coupons, cash payouts, financial discounts, or v2 tiered perks** in v1.
   - **No hard referral cap** per referrer in v1.
8. **Learner UI (`/referrals` & Entry Points):**
   - Dedicated `/referrals` page reachable from Platform user navigation/profile menu.
   - Shows: (a) referral code + copy action, (b) shareable invite link + WhatsApp / LinkedIn / X / Copy buttons, (c) summary counts (`Joined`, `Successful`, `Referral Points Earned`), and (d) list of referred learners with masked identity (first name + last initial, e.g. `"Aarav K."`, avatar if set, status badge, joined/completed date — **never email**).
   - Lightweight **"Invite Friends"** CTA on `/learn` (`LearnDashboardContainer`) and optional subtle prompt after learning milestones linking to `/referrals`.
9. **Rollout Control & Admin Overview:**
   - `SiteSetting` key `referralSystem` defaults to **`false`** (`SITE_SETTING_DEFAULTS.referralSystem = false`).
   - When `referralSystem` is `false`: Platform entry points and onboarding referral input are hidden, `/referrals` shows a clean disabled/unavailable state, and referral endpoints refuse writes or attribution safely without blocking normal onboarding.
   - Admin gets a read-only **Referrals** overview page listing total referrals, `Joined` vs `Successful` breakdown, recent referrals, top referrers, and suspicious-activity signals (e.g., high referral volume with 0% `Successful` conversion or burst joins from identical email domains).

## User Flows

### Flow 1: Referrer invites a friend

1. Learner opens Platform nav/profile menu (or clicks **"Invite Friends"** on `/learn`) → navigates to `/referrals`.
2. Page calls `GET /api/v1/referrals/me`; API generates `User.referralCode` if absent (e.g. `TBE-7K2M`) and returns summary stats + privacy-masked referral list.
3. Learner clicks **WhatsApp / LinkedIn / X / Copy** → copies or shares `https://theboringeducation.com/?ref=TBE-7K2M`.

### Flow 2: Invited learner arrives via `?ref=<code>` link

1. Visitor opens `https://theboringeducation.com/?ref=TBE-7K2M`.
2. Platform client captures `ref=TBE-7K2M` in localStorage/cookie with a **30-day expiry**.
3. Visitor clicks Login → completes **Google OAuth**.
4. Platform sees `user.isOnboarded === false`. `_app.tsx` redirects to `ONBOARDING_URL` (or `/onboarding` fallback) and forwards `&ref=TBE-7K2M` in query params.
5. Onboarding form pre-fills the referral code field (`TBE-7K2M`) and validates it live (showing valid status / optional referrer first name). The user can keep or edit it.
6. User completes onboarding → `POST /api/v1/user/onboarding` marks `isOnboarded: true`, creates `Referral { status: "JOINED" }`, clears stored `ref`, and permanently locks attribution.

### Flow 3: New learner enters referral code manually during onboarding

1. New learner signs up directly without an invite link and lands on Onboarding (`isOnboarded === false`).
2. Learner sees an optional **"Have a referral code?"** input, enters `TBE-7K2M`, and sees immediate validation (`Valid code`).
3. Submitting onboarding locks attribution and creates the `JOINED` referral record.

### Flow 4: Referee completes first Learning Action → Referrer earns points

1. Referred learner studies a Shiksha chapter, DSA question, or quiz on Platform, triggering `recordPointEvent` with a non-reversal Learning Action.
2. Point Ledger commits the learner's points and checks for a `JOINED` referral for `refereeId`.
3. Referral service atomically transitions `Referral.status` from `JOINED` to `SUCCESSFUL` (setting `successfulAt`) and records `REFER` (`+20` Lifetime Points) for `referrerId`.
4. Referrer sees the friend update from `Joined` to `Successful` and their points total increase by `20` on `/referrals`.

## Implementation Decisions

- **Identity on `User`, Relationship in `Referral` ([ADR 0009](../adr/0009-referral-ledger-and-attribution.md)):** Storing only `referralCode` on `User` keeps authentication/session documents tiny, while a separate `Referral` collection (`refereeId` unique index, indexed `referrerId` + `status`) models the two-stage lifecycle, concurrency-safe `JOINED → SUCCESSFUL` claim, and fast Admin overview queries without bloating `User`.
- **Single-Winner Promotion in `pointLedger.ts`:** `recordPointEvent` is already the single choke point for every Learning Action across TBE. Triggering referral promotion there ensures every qualifying Learning Action counts identically without duplicating checks across chapter, question, or quiz API routes.
- **Cross-Origin Handoff at `_app.tsx`:** Because Platform (`theboringeducation.com`) and `apps/onboarding` (`onboarding.theboringeducation.com`) run on separate origins, `localStorage` alone cannot bridge them. Storing attribution with a 30-day TTL on Platform **and** passing `ref` in `_app.tsx`'s redirect query string (just like `token` is passed today) solves cross-origin loss cleanly.
- **Server-Side Privacy Masking:** Masking referee names (`"Aarav K."`) happens on the API response (`GET /api/v1/referrals/me`) so raw emails or full PII never reach the referrer's browser network tab.
- **Analytics Tracking (`@tbe/analytics`):** Add typed `ANALYTICS_EVENTS` entries (`referral_link_copy`, `referral_share_click`, `referral_code_apply`, `referral_joined`, `referral_successful`) following `packages/analytics/src/events.ts` conventions.

## Confirmed Requirements vs. Assumptions & Open Questions

### Confirmed Requirements (Q1–Q6)

- **Platform only** in v1; clean contracts for future multi-app expansion.
- **Two-stage milestone:** `Joined` (onboarding completed) and `Successful` (first genuine Learning Action completed).
- **Reward:** **`REFER: 20` Lifetime Points** awarded to the referrer only on `Successful` (no coupons, cash, or dual-sided referee bonus in v1).
- **Both auto-generated code (`TBE-XXXX`, not from `userName`) and shareable `?ref=` link**; persists across OAuth + onboarding; manual entry/edit allowed before onboarding completes.
- **UI & Admin:** Dedicated `/referrals` page (WhatsApp/LinkedIn/X/Copy, counts, `Joined`/`Successful` list), `/learn` lightweight CTA + optional milestone prompt, `SiteSetting` rollout switch (off by default), and read-only Admin overview.
- **Eligibility & Anti-abuse:** Self-referral blocked (ID + normalized email), strictly `isOnboarded: false` only, permanent lock on onboarding completion, no hard cap in v1, privacy masking (no emails shown to referrers), irreversible `Successful` state, 30-day attribution TTL.

### Explicit v1 Assumptions

- **Qualifying first Learning Action:** Any non-reversal `PointEvent` processed by `pointLedger.ts` whose `classifyPointAction(actionType)` is `"BASE"` or `"BONUS"` (i.e., not `"ENGAGEMENT"`). Even if the action fails the leaderboard Pace Limit for Period Score, completing a real Learning Item still qualifies as genuine learning.
- **Same-app vs cross-app Learning Action:** Since v1 targets Platform, any Learning Action recorded while studying on Platform (Shiksha chapters, Platform interview/DSA questions, quizzes) qualifies; if the referred learner triggers a tracked Learning Action through `apps/api`, `pointLedger.ts` promotes the referral consistently.
- **Share templates:** Reuse `@tbe/utils` social share helpers (`socialMediaTemplates.ts` / `socialMedia.ts`) for WhatsApp, LinkedIn, and X URLs.

### Open Questions (for v2 / Post-Launch Monitoring)

1. Should **v2** introduce tiered milestone perks (e.g., bonus badge or course discount after 5 `Successful` referrals) or a welcome bonus for the referee? _(Out of scope for v1.)_
2. Should **v2** extend attribution entry points to sibling apps (`dsayatra`, `oncampus`, `prepyatra`, `techyatra`, `resumeyatra`)? _(Architecture prepares for it; deferred to v2.)_
3. If suspicious `Joined`-without-`SUCCESSFUL` bursts are observed in Admin Referral Overview during Dev/Prod monitoring, what automated rate limit or max cap should be introduced in v1.1?

## Acceptance Criteria

- [ ] A learner visiting `/referrals` receives a unique `TBE-XXXX` Referral Code (not equal to their `userName`) and shareable `?ref=` link, with working WhatsApp, LinkedIn, X, and Copy actions.
- [ ] Pre-login `?ref=<code>` survives Google OAuth and cross-origin redirect to `apps/onboarding` (and in-app `/onboarding`), pre-filling the onboarding referral code input.
- [ ] A non-onboarded learner can enter or edit a referral code manually; self-referrals (by ID or normalized email) and unknown codes are rejected cleanly; attribution locks permanently once onboarding completes.
- [ ] Already-onboarded learners cannot apply or overwrite a referral code.
- [ ] Completing onboarding creates one `Referral` record in `JOINED` status and grants `0` points.
- [ ] Completing the referee's first qualifying Learning Action atomically promotes `Referral` to `SUCCESSFUL` and awards `20` Lifetime Points (`REFER`) to the referrer once (never incrementing Period Score, and never reversing if the Learning Item is later un-completed).
- [ ] Concurrent first Learning Actions by the same referee promote and reward the referrer at most once.
- [ ] `/referrals` displays masked referee names and statuses without exposing referee emails.
- [ ] When `SiteSetting.referralSystem` is `false`, referral entry points and writes are disabled gracefully without impacting normal signup/onboarding or learning.
- [ ] Admin App displays a working `SiteSetting` switch (`referralSystem`, default `false`) and a read-only Referral Overview with totals, conversion stats, and suspicious-activity indicators.

## Edge Cases & Abuse Prevention

- **Self-referral (same account or same email):** Rejected server-side on validation and onboarding submit (`400 Bad Request`).
- **Two concurrent onboarding requests or duplicate client retries:** Unique index on `Referral.refereeId` prevents duplicate referral rows for the same referee; onboarding idempotency checks `alreadyOnboarded` before reading/writing referral attribution.
- **Invalid or malformed `?ref=` URL parameter (e.g., XSS characters, expired link, nonexistent code):** Sanitized against `/^TBE-[A-Z2-9]{4,8}$/` pattern; unrecognized codes in `?ref=` fail softly (never crash landing or block signup — onboarding simply shows empty/invalid hint).
- **Concurrent first Learning Actions:** Single atomic `findOneAndUpdate({ refereeId, status: "JOINED" }, { $set: { status: "SUCCESSFUL", successfulAt: now } })` ensures only the winning write awards `REFER`.
- **SiteSetting toggled off mid-onboarding:** If an admin disables `referralSystem` while a user is mid-form, `POST /api/v1/user/onboarding` ignores referral attachment cleanly so the user can still finish onboarding without getting stuck!
- **Referee un-completes their only Learning Item:** `Referral.status` stays `SUCCESSFUL` and the referrer's `20` Lifetime Points remain intact.

## Testing Decisions

- **Integration tests (in-memory MongoDB, reusing `apps/testing/src/integration/leaderboard/mongo.ts`):**
  - Lazy Referral Code generation uniqueness and non-PII format (`TBE-XXXX`).
  - Onboarding attribution: valid `?ref=` → `JOINED`, manual code entry/edit, permanent lock when `isOnboarded === true`, self-referral rejection (same ID & normalized email case difference), duplicate referee prevention, `SiteSetting` disabled fallback (onboarding still succeeds).
  - Promotion & points: `pointLedger.ts` promotion `JOINED → SUCCESSFUL` on first `LEARNING_ACTION`, `REFER: 20` awarded to `Gamification.points` only (`PeriodScore` unchanged), second Learning Action is a no-op, reversal of first Learning Action keeps `SUCCESSFUL`, concurrent Learning Actions award once.
  - Admin overview query: filters, totals, and suspicious-activity flags; non-admin `401/403` guard.
- **Unit tests:** Code generator format/alphabet & normalization, attribution storage TTL serialization, name privacy masker, validation schemas, and `/referrals` UI component states.
- **E2E / Manual QA (`S6`):** End-to-end verification in Dev for `?ref=` capture → OAuth → `apps/onboarding` → `/learn` → `Successful` milestone, plus mobile/desktop checks on `/referrals` and Admin overview.

## Out of Scope

- Coupons, cash payouts, wallet withdrawals, or financial referral discounts.
- Dual-sided referee signup bonuses or tiered referral milestone rewards (deferred to v2).
- Referral entry points inside sibling apps (`dsayatra`, `oncampus`, `prepyatra`, `techyatra`, `resumeyatra`).
- Referral fraud IP/device fingerprinting (no new IP PII table in v1; Admin overview relies on signup timing, conversion anomalies, and email domain clustering).
- Retroactive attribution for already-onboarded learners.
