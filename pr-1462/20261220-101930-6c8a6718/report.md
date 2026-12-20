## 🤖 Local QA: Shiksha Paid Courses C6: Manage and feature course coupons

**Verdict: ✅ Ready.** The only new commits merge `development`: doc removals and a one-line Hall of Fame change. The C6 flow behaves the same as in the last run. The red checks never ran: GitHub refused every job because the account is locked over billing.

|           |                                                                 |
| --------- | --------------------------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c6-course-coupons` at 6c8a671 (base: `development`) |
| **Stack** | Local Mongo (standalone), API, Platform, Admin                  |
| **Data**  | QA Paid Backend (clone of a real course, ₹499, crossed ₹999); coupons QALAUNCH99 (₹400 off) and QAGLOBAL10 (10%, all products) |
| **Users** | qa-admin@tbe.local (admin), qa-learner@tbe.local (learner)      |

### Recordings

| Admin features a coupon | Learner sees the offer | Offer after expiry |
| --- | --- | --- |
| [![a](videos/01-admin-feature-coupon.gif)](videos/01-admin-feature-coupon.mp4) | [![b](videos/02-learner-offer.gif)](videos/02-learner-offer.mp4) | [![c](videos/03-offer-expired.gif)](videos/03-offer-expired.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Coupons tab: Make featured on QALAUNCH99 shows the Featured badge and saves `featuredCouponId`; all-products coupons have Detach disabled | ✅ [shot](screenshots/01b-admin-featured.png) |
| 2 | Guards: attach 401 logged out / 403 learner, detach and feature 403 learner, featuring a coupon that doesn't apply → 400 | ✅ (curl) |
| 3 | Landing: ₹99 with ₹499 crossed and the Launch offer ribbon; Buy opens checkout with the code applied: ₹499 − ₹400 + ₹2.34 gateway fee = ₹101.34 | ✅ [landing](screenshots/02b-landing-ribbon-buy.png), [checkout](screenshots/02c-checkout-coupon.png) |
| 4 | Locked step: same offer, Buy carries `coupon=QALAUNCH99` and the chapter as `next` | ✅ [shot](screenshots/03a-locked-step-offer.png) |
| 5 | Expired: `featuredCoupon: null` by slug and id, landing and locked step back to ₹499 / ₹999, no coupon on Buy | ✅ [shot](screenshots/04a-landing-expired.png) |
| 6 | In place of CI: the C6 integration test plus the admin coupon, course editor and locked-step unit tests (29/29), and `@tbe/api check-types` | ✅ |
| – | Attach / detach writes in the browser | ⏭️ local Mongo is standalone, so the route's transaction can't run; the attachment was seeded. Covered by the integration test on a replica set (row 6). |

### Findings

None.

### Follow-ups (not in scope)

- CI: every job fails within seconds with "The job was not started because your account is locked due to a billing issue". Re-run once billing is fixed.
- The ribbon advertises ₹99, but checkout charges ₹101.34 with the gateway fee. This is consistent with how the plain price works; consider "+ fees" on the ribbon.
- Landing sidebar: the "Price" label sits beside the offer stack and squeezes the ribbon.

<details><summary>All screenshots</summary>

![](screenshots/01a-admin-coupons-tab.png)
![](screenshots/01b-admin-featured.png)
![](screenshots/02b-landing-ribbon-buy.png)
![](screenshots/02c-checkout-coupon.png)
![](screenshots/03a-locked-step-offer.png)
![](screenshots/04a-landing-expired.png)
![](screenshots/04b-locked-step-expired.png)

</details>
