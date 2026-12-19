## 🤖 Local QA: Shiksha Paid Courses C6: Manage and feature course coupons

**Verdict: ✅ Ready.** The merges since the last run (C4/C5 sync, gateway fee) didn't break the C6 flow. A featured coupon shows on the landing page and the locked step, checkout pre-applies it with the gateway fee on top, and it disappears once the coupon expires.

|           |                                                                 |
| --------- | --------------------------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c6-course-coupons` at a0b5ec0        |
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
| 2 | Guards: attach 401 logged out / 403 learner, detach 403 learner, feature 403 learner, featuring a coupon that doesn't apply → 400 | ✅ (curl) |
| 3 | Landing: ₹99 with ₹499 crossed, "Launch offer: ₹99 with QALAUNCH99", Buy → checkout with the code applied: ₹499 − ₹400 + ₹2.34 gateway fee = ₹101.34 | ✅ [landing](screenshots/02b-landing-ribbon-buy.png), [checkout](screenshots/02c-checkout-coupon.png) |
| 4 | Locked step: same offer, Buy carries `coupon=QALAUNCH99` and the chapter as `next` | ✅ [shot](screenshots/03a-locked-step-offer.png) |
| 5 | Expired: `featuredCoupon: null` by slug and id (no `featuredCouponId` for learners), landing and locked step back to ₹499 / ₹999 with no coupon on Buy | ✅ [shot](screenshots/04a-landing-expired.png) |
| – | Attach / detach writes | ⏭️ local Mongo is standalone, so the route's transaction can't run here; the attachment was seeded. Covered by `course-coupons.integration.test.ts` on a replica set (passed in the last run, C6 files unchanged since). |

### Findings

None.

### Follow-ups (not in scope)

- **CodeQL fails with 7 "Database query built from user-controlled sources" alerts**, all in `apps/api/src/lib/database/queries/shiksha.ts`, which this PR doesn't change. The same alerts (555, 556, 558, 521…) are open on `development`; they show as "new" only because the C5 base branch has no CodeQL analysis to diff against.
- The ribbon advertises ₹99, but checkout charges ₹101.34 because the gateway fee (from the base merge) is added on top. This matches how the plain ₹499 price works (₹510.78 at checkout). Worth deciding whether the ribbon should say "+ fees".
- Landing sidebar: the "Price" label sits beside the offer stack and squeezes the ribbon (noted in the last run).

<details><summary>All screenshots</summary>

![](screenshots/01a-admin-coupons-tab.png)
![](screenshots/01b-admin-featured.png)
![](screenshots/02a-landing-hero.png)
![](screenshots/02b-landing-ribbon-buy.png)
![](screenshots/02c-checkout-coupon.png)
![](screenshots/03a-locked-step-offer.png)
![](screenshots/04a-landing-expired.png)
![](screenshots/04b-locked-step-expired.png)

</details>
