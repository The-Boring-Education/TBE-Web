# S3: First Learning Action promotion and Lifetime Points reward

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 8, 9, 10, 15, 18

## Parent

[PRD: Referral System](../../prd/referral-system.md) · Contracts: [00-contracts.md](./00-contracts.md) · Index: [README](./README.md) · Decision: [ADR 0009](../../adr/0009-referral-ledger-and-attribution.md)

## What to build

Promote a referred learner from **`JOINED`** to **`SUCCESSFUL`** atomically on their **first qualifying non-reversal Learning Action**, and credit the referrer with **`REFER: 20` Lifetime Points** without touching Period Scores.

### 1. Referral promotion helper (`apps/api/src/lib/database/queries/referral.ts`)

Add `promoteReferralOnLearningAction({ refereeId, app, now })`:

1. Short-circuit immediately if `SiteSetting.referralSystem` is `false`?
   - Note: Even if toggled off later, wait — check PRD rule cleanly: if `SiteSetting.referralSystem` is `false`, skip new promotion (`return null`) so admins have an instant kill-switch on reward awarding.
2. Perform a single atomic claim:
   ```ts
   const claimed = await Referral.findOneAndUpdate(
     { refereeId: toObjectId(refereeId), status: "JOINED" },
     {
       $set: {
         status: "SUCCESSFUL",
         successfulAt: now,
         rewardPoints: 20, // matching USER_POINTS.REFER
         rewardedAt: now,
       },
     },
     { new: true },
   ).lean();
   ```
   - If `!claimed`, return immediately (either user was not referred, or referral was already promoted earlier).
3. Credit the referrer via the existing **Point Ledger**:
   ```ts
   await recordPointEvent({
     userId: claimed.referrerId.toString(),
     actionType: "REFER",
     itemId: claimed.refereeId.toString(),
     app: app ?? "platform",
     now,
   });
   ```
   - Because `classifyPointAction("REFER") === "ENGAGEMENT"`, `pointLedger.ts` increments `Gamification.points` by `20`, appends a `PointEvent` (`countedForLeaderboard: false`), and leaves `PeriodScore` (`DAILY`, `WEEKLY`, `MONTHLY`) completely untouched.

### 2. Hook inside `pointLedger.ts` (`apps/api/src/lib/database/queries/pointLedger.ts`)

- In `recordPointEvent(input)`:
  - Determine if the event is a **qualifying non-reversal Learning Action**:
    `!input.isReversal && classifyPointAction(input.actionType) !== "ENGAGEMENT"` (i.e. `"BASE"` or `"BONUS"` Learning Actions) AND `Boolean(input.itemId)`.
  - Notice that checking this in `pointLedger.ts` covers **every** Learning Action in Platform (Shiksha chapter completion, DSA/interview question completion, quiz completion, etc.) identically in one place — regardless of whether the Pace Limit allowed leaderboard credit for that click!
  - Important anti-recursion guard: `"REFER"` itself has `classifyPointAction("REFER") === "ENGAGEMENT"`, so calling `recordPointEvent` for `"REFER"` can never re-enter referral promotion.
  - Wrap `promoteReferralOnLearningAction` in a non-blocking `try/catch` (logging failures via `logger.error`) AFTER the referee's own PointEvent commits, so a transient referral error never rolls back a learner's own chapter/question completion! (In case of failure before `recordPointEvent("REFER")` commits, rollback `rewardedAt`/`status` or log clearly for repair.) Better yet: award `"REFER"` first or only set `rewardedAt` cleanly, or verify `PointEvent` in the same helper so `status: "SUCCESSFUL"` and `PointEvent` stay consistent! Document clearly in implementation: set `status: "SUCCESSFUL"` atomically as claim, call `recordPointEvent({ actionType: "REFER", ... })`, and if `recordPointEvent` throws, revert claim `{ status: "JOINED", $unset: { successfulAt: "", rewardedAt: "" }, $set: { rewardPoints: 0 } }` best-effort before logging.

### 3. Update `GET /api/v1/referrals/me` (`apps/api/src/lib/database/queries/referral.ts`)

- Query `Referral.find({ referrerId }).sort({ joinedAt: -1 }).populate("refereeId", "name image")`.
- Compute `summary`:
  - `totalJoined`: total docs
  - `totalSuccessful`: docs where `status === "SUCCESSFUL"`
  - `pointsEarned`: sum of `rewardPoints` (`totalSuccessful * 20`)
- Map each item through `maskRefereeName(referee?.name)` ([00-contracts.md §5](./00-contracts.md#5-privacy-masking-helper-s4)) — never select or return `email`.

## Tests

Integration suite in `apps/testing/src/integration/referral/referralMilestone.integration.test.ts` (reusing `leaderboard/mongo.ts`):

1. Completing first non-reversal Learning Action (`COMPLETE_COURSE_CHAPTER`) transitions referee's `Referral` from `JOINED` → `SUCCESSFUL`, sets `successfulAt` and `rewardPoints: 20`, increments referrer's `Gamification.points` by `20`, creates one `PointEvent` with `actionType: "REFER"`, `countedForLeaderboard: false`, and leaves referrer's `PeriodScore` (`DAILY`/`WEEKLY`/`MONTHLY`) at `0`.
2. Completing a second Learning Action (e.g., `COMPLETE_QUESTION`) by the same referee is a no-op on `Referral` and awards `0` extra referral points.
3. Completing an `ENGAGEMENT` action (e.g., `ENROLL_COURSE`) does **not** promote `JOINED` → `SUCCESSFUL`.
4. Un-completing (`isReversal: true`) the referee's only Learning Action keeps `Referral.status === "SUCCESSFUL"` and leaves the referrer's `+20` Lifetime Points untouched (irreversible).
5. Firing two concurrent `recordPointEvent` Learning Actions for the same referee awards `REFER` (`+20`) to the referrer **at most once**.
6. `GET /api/v1/referrals/me` returns updated `summary` counts and masked `refereeName` (`"Aarav K."`), with zero `email` fields in the payload.

## Acceptance criteria

- [ ] First qualifying Learning Action promotes `JOINED → SUCCESSFUL` once and awards `20` Lifetime Points (`REFER`).
- [ ] Referrer's `PeriodScore` is never modified by referral rewards.
- [ ] Subsequent Learning Actions, Engagement Actions, un-completions, and concurrent requests never duplicate or claw back referral rewards.
- [ ] Tests 1–6 pass cleanly.

## Blocked by

- [S2](./02-attribution-and-onboarding-lock.md) merged.
