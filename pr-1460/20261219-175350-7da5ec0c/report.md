## 🤖 Local QA: Shiksha Paid Courses C4: Buy a paid course

**Verdict: ✅ Ready.** After the merge from development, course checkout adds the gateway fee to the price and the order stores the same amount. A ₹0 coupon still skips the gateway and lands back on the step. The CodeQL redirect alert on `checkout.tsx:296` is a false positive: every hostile `next` falls back to `/learn`.

|           |                                                                                   |
| --------- | --------------------------------------------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c4-buy-course` at 7da5ec0                              |
| **Stack** | Local Mongo, API, Platform, Cashfree sandbox (orders created server-side only)    |
| **Data**  | `qa-paid-js` (₹499, PUBLISHED, steps 1–2 free preview), coupons `QAFREE89` (100%) and `QAHALF89` (50%) |
| **Users** | `qa-buyer`, `qa-redirect`, `qa-mobile`, `qa-grandfather` (old enrollment from before paid courses) — all `@tbe.local` |

### Recordings

| Gateway fee at checkout | Buy with a ₹0 coupon | Hostile `next` | Grandfathered learner |
| --- | --- | --- | --- |
| [![a](videos/01-paid-checkout-gateway-fee.gif)](videos/01-paid-checkout-gateway-fee.mp4) | [![b](videos/02-buy-with-free-coupon.gif)](videos/02-buy-with-free-coupon.mp4) | [![c](videos/03-hostile-next.gif)](videos/03-hostile-next.mp4) | [![d](videos/04-grandfathered-learner.gif)](videos/04-grandfathered-learner.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Checkout from locked step 3: course price ₹499 + gateway charges ₹11.78 = Pay ₹510.78. With 50% off: save ₹249.50, charges ₹5.89, Pay ₹255.39. Orders created via the API store `amount` 510.78 / `gatewayFee` 11.78 and 255.39 / 5.89 | ✅ |
| 2 | 100% coupon: total ₹0 with no gateway charges, "Unlock for free" lands on `learn?chapterId=<step 3>`, now open, step 1 still done (1/5). DB: one enrollment, ₹0 order `SUCCESS` / `DONE` via `COUPON`, no `gatewayFee` | ✅ |
| 3 | Hostile `next` (CodeQL alert): `https://evil.example/…` after a ₹0 unlock lands on `/learn`; `//evil.example`, `/\evil.example`, `javascript:` and `evil.theboringeducation.com.evil.example` all give a "Continue learning" link to `/learn` | ✅ |
| 4 | Grandfathered learner: checkout says "You already have this course", "Continue learning" goes back to the step; course page says "Continue learning →" at 0/5; API `create-order` → 409, no payment row | ✅ |
| 5 | Mobile 390px: fee lines and Pay ₹510.78 fit, no sideways scroll | ✅ |

### Findings

None.

### Follow-ups (not in scope)

- Failing checks are Vercel deployment rate limits, not code.
- The CodeQL alert can be dismissed as a false positive (`resolvePaymentSuccessContinueHref` only allows localhost and theboringeducation.com hosts), or silenced by passing `next` through the status page as before.
- The checkout product card says "Course", not the course's name.
- The real Cashfree payment page wasn't clicked through, because this run only opens localhost.

<details><summary>All screenshots</summary>

![](screenshots/01a-locked-step.png) ![](screenshots/01b-checkout-gateway-fee.png) ![](screenshots/01c-checkout-half-coupon-fee.png)
![](screenshots/02a-checkout-free-coupon.png) ![](screenshots/02b-step-unlocked.png)
![](screenshots/03a-hostile-next-after-unlock.png) ![](screenshots/03b-hostile-next-owned-link.png)
![](screenshots/04a-grandfather-checkout-owned.png) ![](screenshots/04b-grandfather-course-page.png)
![](screenshots/05a-checkout-fee-mobile.png)

</details>
