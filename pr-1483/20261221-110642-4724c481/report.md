## 🤖 Local QA: refactor(checkout): plainer copy and readable sizes in the course purchase flow

**Verdict: ⚠️ Ready after 1 fix.** The new copy, coupon box and success screen all show up as the PR says, prices match the API, and the free order wrote one payment and one enrollment. The countdown's `aria-live` never reached the DOM, now fixed.

|           |                                                                 |
| --------- | --------------------------------------------------------------- |
| **Build** | `refactor/unslop-ui-content` at 292d601, fix in 4724c481        |
| **Stack** | Local Mongo, API, Platform                                      |
| **Data**  | 2 paid course clones (₹499, ₹299), coupons QA150TWENTY (20%, min ₹100) and QA150FREE (100%) |
| **Users** | qa-learner-150@tbe.local (non-admin)                            |

### Recordings

| Landing → checkout → coupon → free order | Payment status after the fix |
| ---------------------------------------- | ---------------------------- |
| [![a](videos/01-landing-to-checkout.gif)](videos/01-landing-to-checkout.mp4) | [![b](videos/03-payment-status-after-fix.gif)](videos/03-payment-status-after-fix.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Course landing eyebrow reads "Shiksha course" in sentence case ([shot](screenshots/01-landing-eyebrow.png)) | ✅ |
| 2 | Checkout: one "Secure payment by Cashfree" line, flat background, visible "Coupon code" label, indigo focus ring on the input (Tailwind now generates it), "Total" ([shot](screenshots/03-coupon-focus.png)) | ✅ |
| 3 | Coupon: "QA150TWENTY applied, QA twenty off, 20% off, minimum order ₹100", "List price"/"You save"/"Total ₹408.42" same as the quote API; ✕ is "Remove coupon" and clears it back to ₹510.78 ([shot](screenshots/04-coupon-applied.png)) | ✅ |
| 4 | 100% coupon shows "Get it free"; order went through: 1 payment SUCCESS/DONE, 1 enrollment, coupon usage 1 ([shot](screenshots/05-get-it-free.png)) | ✅ |
| 5 | `/payment/status`: "Payment confirmed", "The full course is open to you now.", Start learning goes to the course, countdown redirects; countdown is `aria-live="polite"` after the fix ([shot](screenshots/06-payment-confirmed.png)) | ✅ after fix |
| 6 | Mobile 390px: checkout with coupon and the status page, no horizontal scroll ([checkout](screenshots/08-checkout-mobile.png), [status](screenshots/07-payment-confirmed-mobile.png)) | ✅ |

### Findings (fixed in 4724c481)

| # | Severity | What QA saw | Fix | Regression test |
| - | -------- | ----------- | --- | --------------- |
| 1 | Low (a11y) | The countdown on `/payment/status` had no `aria-live` in the DOM: `Text` only forwards its own props, so the PR's "announced with aria-live" never happened (pre-existing, the PR claims it) | Render the countdown as a plain `<p>` | `apps/testing/src/unit/platform/paymentStatus.test.tsx` (red without the fix) |

### Follow-ups (not in scope)

- `Text` in `@tbe/components` silently drops `aria-*`/`id`/other props everywhere. Worth forwarding the rest props.
- Free (100% coupon) orders go straight to the course and never show `/payment/status`, so learners don't see the new success screen on that path. Existing behaviour.
- "Projects built: 1 of 1" on the finish screen wasn't checked in the browser (no local course with a mini project); the unit test covers it.

<details><summary>All screenshots</summary>

![](screenshots/01-landing-eyebrow.png)
![](screenshots/02-checkout-desktop.png)
![](screenshots/03-coupon-focus.png)
![](screenshots/04-coupon-applied.png)
![](screenshots/05-get-it-free.png)
![](screenshots/06-payment-confirmed.png)
![](screenshots/07-payment-confirmed-mobile.png)
![](screenshots/08-checkout-mobile.png)

</details>
