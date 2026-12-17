# S6: Rollout and end-to-end QA on Dev and Prod

**Type:** HITL · **Label:** ready-for-human · **Status:** todo · **User stories:** 4, 5, 8, 9, 10, 11, 14, 16, 17

## Parent

[PRD: Referral System](../../prd/referral-system.md) · Contracts: [00-contracts.md](./00-contracts.md) · Index: [README](./README.md)

## What to build

Safely verify the end-to-end Platform referral journey on **Development** while the feature ships dark (`referralSystem: false`), then switch it **on** cleanly in **Production** and monitor the first cohort. Nothing in this slice is code — it is the verification and rollout runbook once S1–S5 merge.

### 1. Pre-check & Dark Deploy Verification

1. Confirm S1–S5 are merged into `development` and deployed to Dev/Preview environments.
2. Verify before toggling on that:
   - `SiteSetting.referralSystem` defaults to **`false`**.
   - `/learn`, Platform nav/profile, and onboarding render identically to before (`SiteSetting` off), and onboarding still succeeds normally for new accounts.

### 2. Enable & End-to-End Test on Dev

1. Open **Dev Admin → Site Settings** and turn **`Referral System`** **ON**.
2. **Test A — Link Attribution Across Google OAuth & Cross-Origin Onboarding:**
   - Sign in as Test Referrer A on Dev Platform, visit `/referrals`, copy Referral Code (`TBE-XXXX`) and invite link (`?ref=TBE-XXXX`).
   - Open an Incognito browser window, visit `<Dev Platform URL>/?ref=TBE-XXXX`, sign in with a brand-new Google account (Referee B).
   - Verify Dev Platform forwards `?ref=TBE-XXXX` into `ONBOARDING_URL` (`apps/onboarding`) and pre-fills the referral field.
   - Complete onboarding; confirm Referee B is locked (`isOnboarded: true`) and appears under Referrer A's `/referrals` list as **`Joined`** with masked name (and zero email shown) and Referrer A's points are unchanged (`+0`).
3. **Test B — First Learning Action & Points (`Successful` Milestone):**
   - As Referee B, complete one qualifying Learning Action on Dev Platform (e.g., complete a Shiksha course chapter or DSA question).
   - Confirm Referee B updates from **`Joined`** → **`Successful`** on Referrer A's `/referrals` page.
   - Confirm Referrer A's Lifetime Points increased by **`+20`** (`REFER`) while their Daily/Weekly/Monthly **Period Score** did **not** change.
   - Un-complete that item as Referee B and confirm `Successful` and the `+20` points do not revert.
4. **Test C — Manual Code Entry & Self-Referral Blocking:**
   - With a third new account (Referee C), sign in without `?ref=`, enter Referrer A's code manually in Onboarding, and verify `Joined`.
   - Confirm typing your own code or submitting onboarding while already onboarded shows a clear error and changes nothing.
5. **Test D — Sharing & Responsive UI:**
   - Test **WhatsApp**, **LinkedIn**, **X**, and **Copy Link / Code** buttons and `/learn` **"Invite Friends"** CTA at desktop (`1440×900`) and mobile (`390×844`) viewports.
6. **Test E — Admin Referral Overview:**
   - Open **Dev Admin → Referrals**, verify KPI totals, table search/status filter, and suspicious-activity flag section render cleanly.

### 3. Enable on Production & Rollback Plan

1. Promote S1–S5 to Production (`development` → `production`) with `referralSystem: false`.
2. Smoke-test one real referral flow on Prod using internal team test accounts, OR enable `Referral System` in **Prod Admin → Site Settings**.
3. Monitor **Prod Admin → Referrals** after 24h and 7 days for conversion rate (`Joined` → `Successful`) and any `flags`.
4. **Rollback:** If any issue arises, toggle **`Referral System` OFF** in Admin → Site Settings — entry points and new attribution stop within minutes without requiring a deploy or rollback commit.

## Acceptance criteria

- [ ] Dark-deploy check passes with `referralSystem: false` (no regressions on `/learn`, onboarding, or nav).
- [ ] Tests A–E pass end to end on Dev (cross-origin `apps/onboarding`, manual entry, self-referral block, `+20` Lifetime Points, unchanged Period Score, desktop + mobile UI, Admin Overview).
- [ ] Prod `Referral System` toggle enabled after Dev sign-off and initial conversion / anomaly metrics reviewed.

## Blocked by

- [S4](./04-platform-referrals-page-and-entry-points.md) and [S5](./05-admin-site-setting-and-overview.md) merged and deployed.
