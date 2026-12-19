## 🤖 Local QA: feat(payments): add the gateway fee to course checkout

**Verdict: ⚠️ Ready after fixes.** The fee is right on the server, on the stored payment and at checkout. Two display fixes are in cf62ee8e.

|           |                                                                                  |
| --------- | -------------------------------------------------------------------------------- |
| **Build** | `feat/course-gateway-fee` at 4a973c6, then cf62ee8e                              |
| **Stack** | Local Mongo, API, Platform, Cashfree sandbox                                     |
| **Data**  | QA course at ₹500 (`qa-gateway-fee-course`), coupons `QAGF98` (98%) and `QAGFFREE` (100%), DSA Yatra lifetime plan (₹1,399) |
| **Users** | `qa-learner@tbe.local` (not an admin)                                            |

### Recordings

| Course checkout, coupons                                                   | DSA Yatra checkout                                                             |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| [![course](videos/02-course-checkout.gif)](videos/02-course-checkout.mp4) | [![dsa](videos/03-dsa-yatra-checkout.gif)](videos/03-dsa-yatra-checkout.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Course at ₹500: course price ₹500, gateway charges ₹11.80, total and Pay ₹511.80. The quote API returns `finalAmount 511.8, gatewayFee 11.8` | ✅ |
| 2 | 98% launch coupon: you save ₹490, charges ₹0.24, Pay ₹10.24. A sandbox order stores `amount 10.24, gatewayFee 0.24` | ✅ |
| 3 | 100% coupon: total ₹0, "Unlock for free", no charges line. The quote has no `gatewayFee` | ✅ |
| 4 | DSA Yatra lifetime: total and Pay ₹1,399, no charges line | ✅ |
| 5 | Phone (390px): summary fits, no sideways scroll | ✅ |

### Findings (fixed in cf62ee8e)

| # | Severity | What QA saw | Fix | Regression test |
| - | -------- | ----------- | --- | --------------- |
| 1 | Low | Amounts with paise showed one decimal: ₹11.8, Pay ₹511.8 | `formatInr` shows two decimals when there are paise, whole rupees stay ₹500 | `apps/testing/src/unit/platform/checkoutOrderSummaryGatewayFee.test.tsx` |
| 2 | Medium | With no coupon the summary showed only the charges and the total, so ₹500 never appeared and the sum didn't read | A "Course price" row above the charges when there's a fee and no coupon | same file |

| Before | After |
| ------ | ----- |
| ![before](screenshots/01-course-checkout-before.png) | ![after](screenshots/01-course-checkout.png) |

### Follow-ups (not in scope)

- The checkout header says "Course" rather than the course's name. That comes from development, not this PR.

<details><summary>All screenshots</summary>

![](screenshots/01-course-checkout-before.png)
![](screenshots/01-course-checkout.png)
![](screenshots/02-launch-coupon.png)
![](screenshots/03-free-coupon.png)
![](screenshots/04-dsa-yatra-checkout.png)
![](screenshots/05-course-checkout-mobile.png)

</details>
