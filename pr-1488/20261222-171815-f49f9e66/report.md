## 🤖 Local QA: Referral System Stack (S1–S5 · PRs #1455, #1485, #1486, #1487, #1488)

**Verdict: ⚠️ Ready after fixes.** Verified full end-to-end flows locally across API, Platform, Onboarding, and Admin (`referralSystem` defaults `false`, cross-origin `?ref=` attribution + onboarding lock, Learning Action promotion to `SUCCESSFUL` with `+20` `REFER` Lifetime Points and zero `PeriodScore` mutation, privacy masking on `/referrals`, and read-only Admin Overview). Fixed 1 UI bug found during screenshot inspection (Referral Code truncating in `ReferralsHub`) with a regression test.

| | |
| --- | --- |
| **Build** | `feat/referral-system/s5-admin-overview` at `f49f9e66` (includes S4 fix `83d49628`) |
| **Stack** | Local MongoDB (`localhost:27017/tbe`), API (`:3004`), Platform (`:3000`), Admin (`:3008`), Onboarding (`:5174`) |
| **Data** | `referralSystem` Site Setting toggled via Admin UI, seeded QA course (`QA Referral Track Course`) + enrollment (`usercourses`), cleaned up after run |
| **Users** | `qa-referrer@tbe.local` (onboarded), `qa-newbie@tbe.local` (new `?ref=` user), `qa-manual@tbe.local` (manual code user), `qa-admin@tbe.local` (admin) |

### Results

| # | Check | Result |
| --- | --- | --- |
| 1 | Auth & dark-default API checks: logged-out gets `401` on `/referrals/me`, `/referrals/validate`, `/admin/referrals`; non-admin gets `403` on `/admin/referrals`; `referralSystem` defaults `false` (`enabled: false`, `reason: "DISABLED"`); spoofed `?userId=` ignored; `tbe.local` never leaked in `/validate` | ✅ |
| 2 | Admin Site Settings (`:3008/site-settings`): `Referral System` toggle flips `Off` → `On` via confirmation dialog and persists to MongoDB ([before](screenshots/01a-admin-site-settings-off.png), [after](screenshots/01b-admin-site-settings-on.png)) | ✅ |
| 3 | Platform `/learn` & `/referrals` entry points + empty/active UI: sidebar & dashboard **Invite Friends** CTAs navigate to `/referrals`; Copy Code / Copy Link work (`Copied!`); zero horizontal overflow at `390×844` mobile; renders `Friends Joined: 2`, `Successful: 1`, `Lifetime Points: 20` and masked `Rohan D.` / `Meera N.` with zero `@tbe.local` PII ([/learn](screenshots/02a-learn-invite-cta.png), [empty](screenshots/02b-referrals-empty-desktop.png), [active desktop](screenshots/05a-referrals-active-desktop.png), [active mobile](screenshots/05b-referrals-active-mobile.png)) | ✅ |
| 4 | Cross-origin `?ref=` capture & Onboarding lock: visiting `Platform /?ref=TBE-E5GZ` persists 30-day `tbe_referral_attribution` in `localStorage` + `tbe_ref` cookie; Onboarding (`:5174`) pre-fills code + shows `Referred by Asha`; Step 1–4 submit creates `JOINED` referral (`rewardPoints: 0`) and post-onboarding `POST /user/onboarding` returns `400` ([prefilled](screenshots/03a-onboarding-prefilled.png), [completed](screenshots/03b-onboarding-completed.png)) | ✅ |
| 5 | Manual referral entry & validation: invalid `TBE-0000` shows `Enter a valid referral code like TBE-7K2M.` and valid code succeeds ([invalid](screenshots/04a-onboarding-invalid-code.png)) | ✅ |
| 6 | First Learning Action milestone & DB verification: `PATCH /api/v1/user/shiksha/course` (`isCompleted: true`, followed by `isCompleted: false` undo) promotes `JOINED → SUCCESSFUL` irreversibly, credits `qa-referrer@tbe.local` with `gamifications.points = 20`, logs 1 `PointEvent` (`actionType: "REFER"`, `countedForLeaderboard: false`), and leaves `periodscores` empty (`(none)`) | ✅ |
| 7 | Admin Referrals Overview (`:3008/referrals`): displays rollout status banner (`On`), KPI strip (`2` joined, `1` successful, `50%` conversion, `20` points), status filter, and search (`qa-newbie`) ([overview](screenshots/06a-admin-referrals-overview.png), [filtered](screenshots/06b-admin-referrals-filtered.png)) | ✅ |

### Findings (fixed in `83d49628`)

| # | Severity | What QA saw | Fix | Regression test |
| --- | --- | --- | --- | --- |
| 1 | Minor (UI) | In `/referrals`, `data-testid="referral-code-value"` truncated `TBE-E5GZ` to `TBE-E5...` on desktop and `TBE-...` on `390px` mobile inside `md:col-span-5` | Removed `truncate`, added `whitespace-nowrap` and `flex-wrap` in `ReferralsHub.tsx` (`83d49628`), verified cleanly on recaptured desktop & `390px` mobile screenshots | `apps/testing/src/unit/referral/ReferralsPage.test.tsx` (`not.toHaveClass("truncate")`, `toHaveClass("whitespace-nowrap")`) |

### Local Test Verification (post-fix)

- `pnpm --filter @tbe/testing exec vitest run --config vitest.config.ts src/unit/referral/` — **3 files, 36 tests passed** (`attributionStorage`: 6, `referral`: 26, `ReferralsPage`: 4)
- `pnpm --filter @tbe/testing exec vitest run --config vitest.config.ts --no-file-parallelism src/integration/referral/` — **4 files, 32 tests passed** (`adminReferrals`: 4, `referralCode`: 15, `onboardingAttribution`: 6, `referralMilestone`: 7)
- `pnpm run check-types` — **4/4 packages passed** (`@tbe/analytics`, `@tbe/api`, `@tbe/contributor`, `@tbe/resources`)
- `pnpm turbo run lint --filter=@tbe/components --filter=@tbe/testing` — **12/12 tasks passed (0 errors)**

<details><summary>All screenshots</summary>

![Admin Site Settings Off](screenshots/01a-admin-site-settings-off.png)
![Admin Site Settings On](screenshots/01b-admin-site-settings-on.png)
![Platform Learn CTA](screenshots/02a-learn-invite-cta.png)
![Referrals Empty Desktop](screenshots/02b-referrals-empty-desktop.png)
![Onboarding Prefilled](screenshots/03a-onboarding-prefilled.png)
![Onboarding Completed](screenshots/03b-onboarding-completed.png)
![Onboarding Invalid Code](screenshots/04a-onboarding-invalid-code.png)
![Referrals Active Desktop (Fixed)](screenshots/05a-referrals-active-desktop.png)
![Referrals Active Mobile (Fixed)](screenshots/05b-referrals-active-mobile.png)
![Admin Referrals Overview](screenshots/06a-admin-referrals-overview.png)
![Admin Referrals Filtered](screenshots/06b-admin-referrals-filtered.png)

</details>
