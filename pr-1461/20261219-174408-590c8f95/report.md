## 🤖 Local QA: Shiksha Paid Courses C5: Support flat rupee discounts

**Verdict: ⚠️ Ready after 1 fix.** Flat and percent coupons still price right now that C4's gateway fee sits on top of them, and a coupon bigger than the price still unlocks for ₹0 with no fee. The "Build testing" check was red because of this PR's admin coupons test; fixed in 590c8f95 and green on CI.

|           |                                                                 |
| --------- | --------------------------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c5-flat-coupons` at f507b5e, fix 590c8f95 |
| **Stack** | Local Mongo, API, Platform, Cashfree sandbox                    |
| **Data**  | QA course cloned at ₹499; coupons QAFLAT100, QAPCT20, QAFLAT999 |
| **Users** | qa-admin88, qa-learner88, qa-learner88b (`@tbe.local`)          |

Admin code hasn't changed since the last run at 03a5f5c (form and list passed there), so this run covers what the C4 merge changed: the gateway fee on course checkout.

### Recordings

| Checkout with each coupon |
| ------------------------- |
| [01-checkout-coupons](videos/01-checkout-coupons.webm) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | QAFLAT100 on ₹499: "₹100 off", You save ₹100, gateway charges ₹9.42, ₹408.42 due; `/payment/quote` returns the same | ✅ |
| 2 | QAPCT20: "20% off", ₹9.42 fee, ₹408.42 due | ✅ |
| 3 | QAFLAT999: ₹0, no fee line, "Unlock for free" → /learn with no Cashfree call; payment `amount 0, gateway COUPON, SUCCESS, DONE`, one enrollment, coupon usage 1 | ✅ |
| 4 | `create-order` with QAFLAT100 stores `amount 408.42, gatewayFee 9.42` on Cashfree sandbox | ✅ |
| 5 | Phone 390px: lowercase `?coupon=qaflat100`, fee line fits, no sideways scroll | ✅ |
| 6 | `apps/testing` build (CI "Build testing") | ✅ after fix |

### Findings (fixed in 590c8f95)

| # | Severity | What QA saw | Fix | Regression test |
| - | -------- | ----------- | --- | --------------- |
| 1 | CI blocker | `pnpm run build` in apps/testing: `Cannot find module '@/api/couponsApi'` from `../admin/src/pages/CouponsPage.tsx`. The new coupons test imported the Admin page by relative path, so Admin's own `@/` imports joined the testing type check | Import it through the `@admin` alias like the other Admin tests | The testing build itself; `coupons.test.tsx` still passes |

| Before | After |
| ------ | ----- |
| ![](screenshots/05a-testing-build-before.png) | ![](screenshots/05b-testing-build-after.png) |

### Follow-ups (not in scope)

- CodeQL flags 2 high alerts in `apps/api/src/lib/database/queries/shiksha.ts:203` and `:398` ("query built from user-controlled sources"). That file isn't in this PR's diff against C4.
- `/coupon/validate` returns `finalAmount` with the course gateway fee included but no `gatewayFee` field. Only the interview-sheet page calls it today, so nothing shows it wrong.

<details><summary>All screenshots</summary>

![](screenshots/01a-checkout-flat.png)
![](screenshots/02-checkout-percent.png)
![](screenshots/03a-checkout-zero.png)
![](screenshots/03b-after-unlock.png)
![](screenshots/04-checkout-flat-mobile.png)
![](screenshots/05a-testing-build-before.png)
![](screenshots/05b-testing-build-after.png)

</details>
