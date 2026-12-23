# C4: Buy a Paid Course

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 16, 17, 18

## Parent

Index: [README](./README.md) · Contracts: [00-contracts.md](./00-contracts.md) · Payments guide: `docs/payments.md` (#1412)

## What to build

A learner buys a Paid Course on Platform checkout and lands back on the step they were reading, unlocked.

- **Catalog:** confirm `PRODUCT_CATALOG.SHIKSHA` is one-time, priced from the Course (`price`), fulfilled with `COURSE_ENROLLMENT`, and sold on checkout.
- **Pricing:** `resolveAuthoritativeOrderAmount` for SHIKSHA uses `isPaidCourse`. A Free Course is refused as `INVALID` ("This course is free"), and only PUBLISHED courses can be bought.
- **Already has access:** `startCheckout` refuses a learner who already has Full Access to the Course ([§5](./00-contracts.md#5-course-access)) with `ALREADY_OWNED`. That covers Owners and learners who enrolled while the course was free. Checkout shows "You already have this course" and a link to continue learning.
- **Fulfillment:** `COURSE_ENROLLMENT` enrolls the buyer if they aren't enrolled, and never creates a second enrollment however often the order is settled or refreshed. A buyer who was already enrolled keeps their progress. The enrollment's `enrolledWhileFree` stays as it was; access comes from the Purchase.
- **₹0:** a 100%-off coupon settles at once without the gateway (#1412), and the learner goes straight to `next`.
- **Return:** `/payment/status` sends the learner to `next`, the learn URL of the step they were on. That step now opens. The Locked Step card and course page refetch access after returning, with no stale "locked" state.
- **Course page:** a learner with Full Access sees "Continue learning" instead of Buy.

### Tests to write

Integration tests use in-memory MongoDB and #1412's settle path with a fake gateway.

1. Settling a SHIKSHA order as `SUCCESS` enrolls the buyer once. A second settle and `refreshOrder` leave one enrollment.
2. Two concurrent settles leave one enrollment.
3. A buyer already enrolled (with progress) keeps their progress after the Purchase, and gains Full Access with reason `PURCHASE`.
4. `startCheckout` refuses an Owner and a learner enrolled while the course was free with `ALREADY_OWNED`. It refuses a Free Course and a DRAFT course with `INVALID`.
5. A 100%-off coupon gives a ₹0 order that settles in the same request without calling the gateway, and the buyer has Full Access.
6. After a successful order, the course read for the buyer returns every step's content.
7. Unit (Platform): checkout shows the "already have this course" state, and the course page shows "Continue learning" when `hasFullAccess` is true.

## Acceptance criteria

- [ ] A learner can buy a Paid Course, with or without a coupon, and is returned to the step they were on, unlocked.
- [ ] One Purchase gives exactly one enrollment, however the order is settled.
- [ ] Learners with Full Access can't start a checkout for that Course.
- [ ] A ₹0 order never touches the gateway.
- [ ] Tests 1–7 pass.

## Blocked by

- [C1](./01-course-access.md)
- #1412 merged into `development`
