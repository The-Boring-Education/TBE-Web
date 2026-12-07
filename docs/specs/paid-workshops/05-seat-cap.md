# W5: Seat cap

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 5

## Parent

Index: [README](./README.md). Contracts: [00-contracts.md](./00-contracts.md). Decision: [ADR 0005](../../adr/0005-workshop-seats-live-on-the-webinar.md).

## What to build

Stop selling seats a learner can't use: once a workshop is full, after it has started, or when the buyer already holds a seat.

- **Seat checks when checkout starts:** for `WEBINAR` orders, `startCheckout` runs the four checks in [§6](./00-contracts.md#seat-checks-in-startcheckout) before #1412's ownership check and pricing. A refusal writes no order and never calls the gateway. ₹0 orders (100%-off coupons) go through the same checks.
- **New refusal:** `SOLD_OUT`, which create-order returns as 409 with "This workshop is sold out." An existing Seat reuses `ALREADY_OWNED` (409), because #1412's own check only sees paid orders and would miss a free seat.
- **Sold out in public:** the public detail gains `isSoldOut` ([§4](./00-contracts.md#4-public-webinar-shape)). It's derived on read; nothing is stored.
- **Page:** when `isSoldOut` is `true` and the viewer has no Seat, the booking card shows a disabled **Sold out** button and no checkout link. A seat holder still sees **You're in**.
- **Checkout:** already shows create-order's message when an order is refused, so a learner who arrives through an old link sees "This workshop is sold out." or "You already have a seat in this workshop." No checkout change is needed beyond checking this by hand.

### Over capacity is expected

`capacity` stops new orders. It doesn't stop an order that was created before the workshop filled from being paid, and W3 always gives a paying buyer their seat. So a workshop can end a few seats over `capacity`: at most the number of checkouts that were open when it filled. That's the trade-off recorded in [ADR 0005](../../adr/0005-workshop-seats-live-on-the-webinar.md), and admins see it as seats taken against capacity in W8.

### Tests to write

Integration tests use in-memory MongoDB and `startCheckout` with a fake gateway ([§9](./00-contracts.md#9-test-helpers)).

1. With `capacity: 2`:
   - with one Seat taken, an order is created;
   - with two taken, the result is `SOLD_OUT`, create-order returns 409 "This workshop is sold out.", no payment row is written and the gateway isn't called.
2. With no `capacity`, a webinar with many Seats is never sold out.
3. A buyer who holds a Seat, from a payment or an admin, gets `ALREADY_OWNED`: 409 "You already have a seat in this workshop."
4. A started webinar gives `INVALID`: 400 "Booking for this workshop has closed."
5. A free webinar or an unknown id gives `INVALID`: 400 "This webinar can't be booked here."
6. A ₹0 order with a 100%-off coupon on a sold-out workshop is refused the same way, and the coupon's usage count doesn't change.
7. Over capacity: buyer A's order is created with one seat left; buyer B then takes it; A's payment succeeds. Both hold Seats and seats taken is `capacity + 1`.
8. Public detail: `isSoldOut` is `false` below capacity, `true` at or above it, and `false` with no capacity and for free webinars.

Unit tests for the page:

9. Sold out without a Seat: a disabled **Sold out** button and no checkout link.
10. Sold out with a Seat: **You're in**.

## Acceptance criteria

- [ ] `startCheckout` refuses `WEBINAR` orders exactly as in [§6](./00-contracts.md#seat-checks-in-startcheckout), with those statuses and messages, before pricing, with no order written and no gateway call.
- [ ] The refusals apply to ₹0 orders, and refused orders never count coupon usage.
- [ ] Orders for other product types are unchanged.
- [ ] An order created before the workshop filled still gets its Seat when paid.
- [ ] The public detail has `isSoldOut`, and the page shows **Sold out** to viewers without a Seat.
- [ ] Checkout shows the refusal message when an order is refused (checked by hand on Dev).
- [ ] Tests 1–10 above pass in the existing unit and integration suites.

## Blocked by

- [W3](./03-enroll-in-webinar.md): Seats exist and are counted.
- [W4](./04-book-your-seat.md): the booking card the sold-out state belongs to.
