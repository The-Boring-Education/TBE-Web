## 🤖 Local QA: Shiksha Paid Courses C6: Manage and feature course coupons

**Verdict: ✅ Ready.** A featured coupon shows up as the price, a ribbon and a pre-applied Buy link on the landing page and the locked step, and it disappears once the coupon expires.

|           |                                                                 |
| --------- | --------------------------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c6-course-coupons` at 54aafb1        |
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
| 1 | Coupons tab: attached coupon lists with "Make featured"; all-products coupons show the badge with Detach disabled; Make featured saves `featuredCouponId` | ✅ [shot](screenshots/01b-admin-featured.png) |
| 2 | Attach/detach routes: 401 logged out, 403 learner; featuring a coupon that doesn't apply → 400; learner PATCH → 403 | ✅ (curl) |
| 3 | Landing: ₹99 with ₹499 crossed, "Launch offer: ₹99 with QALAUNCH99", Buy → `/checkout?…&coupon=QALAUNCH99`, checkout shows Total due ₹99 | ✅ [shot](screenshots/02b-landing-ribbon-buy.png), [checkout](screenshots/02c-checkout-coupon.png) |
| 4 | Locked step: same offer, Buy carries `coupon=QALAUNCH99` and the chapter as `next` | ✅ [shot](screenshots/03a-locked-step-offer.png) |
| 5 | Expired coupon: API returns `featuredCoupon: null` by slug and id (no `featuredCouponId` leaked), landing and locked step fall back to ₹499 / ₹999 with no coupon on Buy; admin still sees it as Featured + Expired | ✅ [shot](screenshots/05a-landing-expired.png) |
| 6 | Mobile 390: offer and Buy fit, no horizontal scroll | ✅ [shot](screenshots/04a-landing-offer-mobile.png) |
| – | Attach / detach writes | ⏭️ local Mongo is standalone, so the route's transaction returns 500 here ("Transaction numbers are only allowed on a replica set member"). Covered by `course-coupons.integration.test.ts` on a replica set: 10/10 passed locally. Attachment was seeded instead. |

### Findings

None blocking.

### Follow-ups (not in scope)

- Landing sidebar: the "Price" label sits beside the new offer stack, so the ribbon gets squeezed (most visible at 390px). Stacking the label above the offer would read better.
- Local QA can't exercise attach/detach until local Mongo runs as a single-node replica set.

<details><summary>All screenshots</summary>

![](screenshots/01a-admin-coupons-tab.png)
![](screenshots/01b-admin-featured.png)
![](screenshots/02a-landing-offer.png)
![](screenshots/02b-landing-ribbon-buy.png)
![](screenshots/02c-checkout-coupon.png)
![](screenshots/03a-locked-step-offer.png)
![](screenshots/04a-landing-offer-mobile.png)
![](screenshots/05a-landing-expired.png)
![](screenshots/05b-locked-step-expired.png)
![](screenshots/05c-admin-expired-featured.png)

</details>
