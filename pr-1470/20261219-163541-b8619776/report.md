## 🤖 Local QA: Shiksha Paid Courses C15: Run checkout on a local test gateway

**Verdict: ✅ Ready.** At b861977, which merges in the course gateway fee, the test gateway is still off by default. When it's switched on, it charges the price plus the fee, and Pay, Fail and Fail-then-Pay all settle the order and unlock the course.

|           |                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c15-fake-gateway` at b861977                                           |
| **Stack** | Local Mongo, API, Platform. Default config (Cashfree sandbox), then `PAYMENT_GATEWAY=fake`         |
| **Data**  | Paid clones of a real course: `qa-c15-fee` ₹499, `qa-c15-fee-b` ₹299, `qa-c15-fee-c` ₹199, `qa-c15-fee-d` ₹999; coupon `QAC15FREE` (100%) |
| **Users** | `qa-learner@tbe.local` (not admin)                                                                |

### Recordings

| Pay with the fee                                                       | Fail, then Pay                                                                |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [![pay](videos/01-fake-pay-with-fee.gif)](videos/01-fake-pay-with-fee.mp4) | [![fail](videos/02-fake-fail-then-pay.gif)](videos/02-fake-fail-then-pay.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Test page off by default: `GET`/`POST /payment/fake/checkout` give 404 "Checkout not found" even for a real order. create-order still returns a `sandbox.cashfree.com` link, at ₹510.78 with `gatewayFee` 11.78 | ✅ |
| 2 | Pay on the test page: checkout shows ₹499 + ₹11.78 = Pay ₹510.78 → test page → Pay → PAYMENT CONFIRMED. Payment `SUCCESS` on `FAKE`, amount 510.78, fulfillment `DONE`, one enrollment, access `PURCHASE`. Checkout then says "You already have this course" | ✅ |
| 3 | Fail then Pay on one order (₹306.06): "Payment was not completed" with `FAILED`, then Pay flips it to `SUCCESS` with one enrollment | ✅ |
| 4 | 100% coupon: ₹199 → ₹0 with no fee row, "Unlock for free" goes to /learn. Payment ₹0 on `COUPON`, no `gatewayFee`, one enrollment | ✅ |
| 5 | Guard and signatures: a forged webhook gets 401 and the order stays `PENDING`. 94 payment unit and integration tests pass, including fake refused on every payment route under `NODE_ENV=production` and the fee maths. Phone checkout (390px) shows the fee rows with no sideways scroll | ✅ |

### Findings

None.

### Follow-ups (not in scope)

- The checkout header still says "Secure checkout · Cashfree" when the test gateway is on. It's local only, so it's cosmetic.
- The checkout card title says "Course" instead of the course name. This was already there before this PR.
- The production guard is covered by unit tests only. Running the API with `NODE_ENV=production` needs a build, so I didn't run it live.

<details><summary>All screenshots</summary>

![](screenshots/1-fake-page-off-by-default.png)
![](screenshots/2a-checkout-with-fee.png)
![](screenshots/2b-fake-hosted-page.png)
![](screenshots/2c-payment-confirmed.png)
![](screenshots/2d-already-owned-mobile.png)
![](screenshots/3a-payment-failed.png)
![](screenshots/3b-pay-after-fail.png)
![](screenshots/4a-free-coupon-no-fee.png)
![](screenshots/4b-free-unlocked.png)
![](screenshots/5-checkout-fee-mobile.png)

</details>
