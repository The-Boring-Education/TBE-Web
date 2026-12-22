# C16: Journey integration test

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 47

## Parent

Index: [README](./README.md) · Contracts: [00-contracts.md](./00-contracts.md#15-test-helpers)

## What to build

One integration suite that walks the whole story through the real route handlers, on every PR, in seconds.

`apps/testing/src/integration/shiksha/paid-course-journey.integration.test.ts` uses in-memory MongoDB, real JWTs for an admin and a learner, real route handlers (only logging and CORS mocked), and #1412's fake gateway at the gateway seam.

**Main journey.** Each step asserts through the API responses, never the database directly, except where noted:

1. The admin creates a course (₹499, crossed-out ₹999) with Chapter 1 (Free Preview, MDX), Chapter 2 (MDX), a required Mini Project, Chapter 3 and an optional Mini Project, then reorders so the required Mini Project comes after Chapter 2.
2. The admin creates a flat ₹400 coupon for the course, attaches it, features it, and publishes the course.
3. A logged-out read shows titles only and `featuredCoupon.finalAmount` 99.
4. The learner enrolls for free and reads Chapter 1. Chapter 2 is locked (no content). Completing Chapter 2 returns `403`.
5. The learner starts checkout with the coupon: an order for ₹99. The webhook delivers SUCCESS. Chapter 2 now has content, and the access reason is `PURCHASE`.
6. The learner completes the Chapters and submits the required Mini Project (30 points, once), skips the optional one, and gets the certificate. Progress shows `projectsBuilt` 1 and `projectsTotal` 2.
7. The admin's learners endpoint shows the learner with reason `PURCHASE`, their submission, and 1 of 2 projects built.

**Variants:**

- A **Free Course**: enroll, everything open, certificate.
- A **100%-off coupon**: a ₹0 order that settles without the gateway (assert the fake wasn't called).
- **Replayed webhook**: the same SUCCESS twice gives one enrollment and coupon usage counted once.
- **Late webhook**: the status-page `refreshOrder` settles it first and the webhook arrives later; there's no double fulfillment.
- **Free → Paid**: a learner who enrolled while the course was free keeps every step after the admin sets a price, and checkout refuses them `ALREADY_OWNED`.

## Acceptance criteria

- [ ] The suite runs in the existing integration workflow, in under 60 seconds.
- [ ] Every step and variant above is asserted.
- [ ] Breaking any of C1, C4, C5, C6 or C9's rules makes the suite fail. Check by temporarily reverting one rule locally, and note it in the PR.

## Blocked by

- [C4](./04-buy-a-course.md)
- [C6](./06-course-coupons.md)
- [C9](./09-mini-projects.md)
- [C10](./10-finish-screen.md)
