# ADR 0009: Referral Ledger Collection, Single-Winner Promotion, and Cross-Origin Attribution Handoff

**Date:** 2026-12-17
**Status:** Accepted

## Context

The Boring Education wants an organic **Referral System** starting on `apps/platform`:

- Existing learners share a short, non-PII Referral Code (`TBE-XXXX`) and invite link (`?ref=<code>`).
- New learners carry attribution across Google OAuth and onboarding, and can manually enter or edit a code before onboarding finishes.
- Attribution progresses in two stages: **`JOINED`** (when onboarding finishes, 0 points) and **`SUCCESSFUL`** (when the referred learner completes their first qualifying Learning Action, awarding `REFER: 20` Lifetime Points once to the referrer).
- Referrers must never double-earn points from concurrent Learning Actions, attribution must lock permanently after `isOnboarded: true`, and `apps/platform` redirects non-onboarded users to a separate origin (`envConfig.ONBOARDING_URL` → `apps/onboarding`) on first login.

Two architectural questions needed firm answers before implementation:

1. **Where do referral identity and referral milestone state live?** Storing an array of referees on `User` or relying solely on `PointEvent` rows either bloats the auth/session `User` document or conflates attribution state (`JOINED` before any points exist) with the points ledger.
2. **How does `?ref=` survive Google OAuth and the cross-origin redirect to `apps/onboarding`?** `localStorage` on `theboringeducation.com` is unreadable by `onboarding.theboringeducation.com`.

## Decision

1. **Put `referralCode` on `User`, and model each referral relationship in its own `Referral` collection.**
   - `User` gains only an optional `referralCode` field (`sparse: true`, `unique: true`), generated lazily or at onboarding using an ambiguity-free alphabet (`TBE-XXXX`), never derived from `userName`.
   - `Referral` stores `{ referrerId, refereeId, referralCode, status: "JOINED" | "SUCCESSFUL", joinedAt, successfulAt, rewardAwarded }` with a **unique index on `refereeId`** and compound index on `{ referrerId, status, joinedAt }`. One referee can belong to at most one referrer, enforced by MongoDB.
2. **Promote `JOINED → SUCCESSFUL` atomically from `pointLedger.ts` (`recordPointEvent`).**
   - `recordPointEvent` is already the single choke point for every Learning Action (`classifyPointAction(actionType) !== "ENGAGEMENT"`).
   - After committing a non-reversal Learning Action, the Referral service attempts one atomic `Referral.findOneAndUpdate({ refereeId, status: "JOINED" }, { $set: { status: "SUCCESSFUL", successfulAt: now } })`. Only the winning request receives the document and calls `recordPointEvent` for the referrer (`actionType: "REFER"`, `itemId: refereeId`).
   - Subsequent Learning Actions see `status: "SUCCESSFUL"` and match nothing; un-completing the Learning Item never reverts `SUCCESSFUL` or deducts `REFER` points.
3. **Store pre-login attribution for 30 days on Platform AND forward `ref` in `_app.tsx`'s `ONBOARDING_URL` redirect.**
   - Platform saves `?ref=<code>` in localStorage (with a 30-day `expiresAt` timestamp) and a cookie.
   - When `apps/platform/src/pages/_app.tsx` redirects a non-onboarded learner to `envConfig.ONBOARDING_URL`, it appends `&ref=<code>` alongside `userId`, `email`, and `token` — passing attribution cleanly across origins into `apps/onboarding` (while also reading `?ref=` / storage on Platform's `/onboarding` fallback).

## Consequences

- **No double-reward races:** Even if a learner marks two chapters complete concurrently, MongoDB atomically promotes `{ refereeId, status: "JOINED" }` at most once.
- **No PII or session bloat:** `User` stays small, Admin Overview queries `Referral` directly via indexed pagination, and `/referrals` masks referee names on the server.
- **Clean multi-app expansion:** Adding attribution capture to `dsayatra`, `oncampus`, or other apps in v2 reuses the same `Referral` collection and `POST /api/v1/user/onboarding` contract by widening optional `app` metadata if desired.
- **Independent from Period Scores:** `REFER` (`20`) is logged as an `ENGAGEMENT` `PointEvent`, so weekly/monthly leaderboard fairness is preserved automatically.
