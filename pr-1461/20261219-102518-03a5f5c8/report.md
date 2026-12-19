## 🤖 Local QA: Shiksha Paid Courses C5: Support flat rupee discounts

**Verdict: ✅ Ready.** Admins can make flat and percent coupons, checkout prices both the same as the API, and a flat coupon bigger than the price unlocks for ₹0 without the gateway.

|           |                                                                 |
| --------- | --------------------------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c5-flat-coupons` at 03a5f5c          |
| **Stack** | Local Mongo, API, Platform, Admin, Cashfree sandbox             |
| **Data**  | QA course cloned at ₹499; coupons QAFLAT100, QAPCT20, QAFLAT999 |
| **Users** | qa-admin56, qa-learner56, qa-learner56b (`@tbe.local`)          |

### Recordings

| Admin coupons | Checkout with each coupon |
| ------------- | ------------------------- |
| [01-admin-coupons](videos/01-admin-coupons.webm) | [02-checkout-coupons](videos/02-checkout-coupons.webm) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Admin form: Percent / Flat ₹ toggle swaps the field; list shows "₹100 off" and "20%"; edit keeps Flat ₹100. DB: `discountType: FLAT, discountAmount: 100` and `PERCENT, discountPercentage: 20` | ✅ |
| 2 | API: learner create 403; FLAT without amount, PERCENT without percentage, ₹99.5 and an unknown type all 400 | ✅ |
| 3 | Checkout ₹499 course with QAFLAT100: "₹100 off", ₹399 due, matches `/coupon/validate` (finalAmount 399); `create-order` stores amount 399 on Cashfree sandbox | ✅ |
| 4 | Checkout with QAPCT20: "20% off", ₹399 due, matches the API | ✅ |
| 5 | QAFLAT999 on ₹499: ₹0 due, "Unlock for free", no Cashfree call; one payment `amount 0, gateway COUPON, SUCCESS, fulfillment DONE`, one enrollment, coupon usage 1 | ✅ |
| 6 | Mobile 390px checkout with lowercase `?coupon=qaflat100`: code upper-cased, ₹399, no horizontal scroll | ✅ |

### Findings

None.

### Follow-ups (not in scope)

- Coupons created from Admin store `createdBy` as `000000000000000000000000`.

<details><summary>All screenshots</summary>

![](screenshots/01a-admin-flat-form.png)
![](screenshots/01b-admin-coupon-list.png)
![](screenshots/01c-admin-flat-edit.png)
![](screenshots/02a-checkout-flat.png)
![](screenshots/02b-checkout-percent.png)
![](screenshots/03a-checkout-zero.png)
![](screenshots/03b-after-unlock.png)
![](screenshots/04-checkout-flat-mobile.png)

</details>
