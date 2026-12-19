## 🤖 Local QA: Shiksha Paid Courses C4: Buy a paid course

**Verdict: ✅ Ready.** A learner buys from a locked step and lands back on it, unlocked, with their progress; buyers and grandfathered learners can't pay twice.

|           |                                                                                   |
| --------- | --------------------------------------------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c4-buy-course` at c9e6bbf                              |
| **Stack** | Local Mongo, API, Platform, Cashfree sandbox (server-side order only)             |
| **Data**  | `qa-paid-js` (₹499, PUBLISHED, steps 1–2 free preview), `qa-draft-js` (DRAFT), coupon `QAFREE49` (100% off) |
| **Users** | `qa-buyer`, `qa-grandfather` (legacy enrollment, no `enrolledWhileFree`), `qa-preview` — all `@tbe.local` |

### Recordings

| Buy with a ₹0 coupon | Buyer comes back | Grandfathered learner | Failed payment → Retry |
| --- | --- | --- | --- |
| [![a](videos/01-buy-with-free-coupon.gif)](videos/01-buy-with-free-coupon.mp4) | [![b](videos/02-buyer-returns.gif)](videos/02-buyer-returns.mp4) | [![c](videos/03-grandfathered-learner.gif)](videos/03-grandfathered-learner.mp4) | [![d](videos/04-failed-payment-retry.gif)](videos/04-failed-payment-retry.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Buy from locked step 3 with a 100% coupon: "Unlock for free" skips the gateway and lands on `learn?chapterId=<step 3>`, now open; step 1 still done (1/5). DB: one enrollment, ₹0 payment `SUCCESS` / `DONE` via `COUPON` | ✅ |
| 2 | Buyer back on checkout: "You already have this course" + "Continue learning" → the step they came from; course page says "Continue learning →" | ✅ |
| 3 | Grandfathered learner (0/5 done): checkout says "You already have this course"; course page says "Continue learning →" (preview learner at 0/5 still sees "Start Learning →"); API `create-order` → 409 "You already own this product", no payment row | ✅ |
| 4 | API guards: free course → 400 "This course is free"; DRAFT → 400 "Course not found"; logged out → 401; spoofed body `userId` → 403; paid course → ₹499 PENDING sandbox order | ✅ |
| 5 | Failed SHIKSHA order: status page shows "Retry" back to checkout with the same course and `next` | ✅ |
| 6 | Mobile 390px: owned checkout and course page, no horizontal scroll | ✅ |

### Findings

None.

### Follow-ups (not in scope)

- Checkout's product card says "Course", not the course's name.
- Owned checkout without `next` sends "Continue learning" to `/learn`, not the course page.
- Real gateway payment (Cashfree sandbox page) wasn't clicked through: this run only opens localhost.

<details><summary>All screenshots</summary>

![](screenshots/01a-locked-step.png) ![](screenshots/01b-checkout-paid.png) ![](screenshots/01c-checkout-free-coupon.png) ![](screenshots/01d-step-unlocked.png)
![](screenshots/02a-buyer-checkout-owned.png) ![](screenshots/02b-buyer-course-page.png) ![](screenshots/03a-grandfather-checkout-owned.png) ![](screenshots/03b-grandfather-course-page.png)
![](screenshots/04a-preview-course-page.png) ![](screenshots/05a-checkout-owned-mobile.png) ![](screenshots/05b-course-page-mobile.png) ![](screenshots/06a-status-unpaid-order.png)
![](screenshots/06b-status-failed-retry.png) ![](screenshots/06c-retry-checkout.png)

</details>
