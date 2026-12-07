# W3: Enrollment after payment

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 2, 4

## Parent

Index: [README](./README.md). Contracts: [00-contracts.md](./00-contracts.md). Decision: [ADR 0005](../../adr/0005-workshop-seats-live-on-the-webinar.md).

## What to build

When a workshop order succeeds, the buyer gets exactly one Seat, however many times the payment is confirmed.

- **`enrollInWebinar(payment)`:** loads the webinar from `payment.productId` and the buyer from `payment.user`, then takes a Seat with `source: "PAYMENT"` and the order id ([§6](./00-contracts.md#enrollinwebinar)).
- **Taking a Seat:** `takeWebinarSeatInDB`, the guarded atomic update in [§3](./00-contracts.md#taking-a-seat). W8 reuses it for free seats.
- **Wiring:** `PRODUCT_CATALOG.WEBINAR.fulfillment` becomes `"WEBINAR_SEAT"`, and `fulfillPayment` calls `enrollInWebinar` for it ([§6](./00-contracts.md#6-checkout-and-fulfillment-hooks)). This is the #1412 version of "register it for WEBINAR in `PRODUCT_REGISTRY`": #1412 replaces the registry with the catalog. `checkout` stays `false` until W4, so nothing is sold yet.

### Why a guarded update and not `$addToSet`

A Seat is a subdocument with its own `_id`, `enrolledAt` and `orderId`. `$addToSet` only skips exact duplicates, so a second confirmation of the same payment would add a second entry. The filter in [§3](./00-contracts.md#taking-a-seat) makes "this learner has no entry yet" part of the same atomic update. That covers every way a payment gets confirmed more than once:

- Cashfree retries or replays the webhook;
- the webhook and the buyer's `/payment/status` refresh both settle the order;
- #1412 retries a fulfillment that failed or timed out under its lock;
- the same learner pays twice, or already has a free seat.

### What fulfillment never does

- It never checks `capacity` or whether the session has started. A buyer who has paid always gets their seat ([ADR 0005](../../adr/0005-workshop-seats-live-on-the-webinar.md)). W5 checks capacity when checkout starts.
- It never throws. A missing webinar or buyer returns `{ ok: false, error }`, which #1412 records as a failed fulfillment and retries on the buyer's next status-page visit.

### Tests to write

Integration tests use in-memory MongoDB and #1412's settle path with a fake gateway ([§9](./00-contracts.md#9-test-helpers)).

1. Settling a `WEBINAR` order as `SUCCESS` adds exactly one Seat with the buyer's `userId`, name, lowercased email, `source: "PAYMENT"`, the `orderId` and `enrolledAt`.
2. Settling the same order again, and `refreshOrder` after success, leave exactly one Seat.
3. Two concurrent `enrollInWebinar` calls for the same buyer (`Promise.all`) leave exactly one Seat.
4. A buyer who already holds a Seat, from an earlier order or an `ADMIN` free seat, gets no second Seat, and fulfillment still reports `ok`.
5. If the buyer's name or email changed after they took a Seat, another confirmation still adds nothing, because Seats match on `userId`.
6. A full workshop (seats taken equal to `capacity`) and a started workshop still give a paying buyer a Seat.
7. An order for an unknown webinar id ends with `fulfillmentStatus: "FAILED"` and an error message, and no webinar changes.
8. A ₹0 order (100%-off coupon) through `startCheckout` takes the Seat in the same request and never calls the gateway.
9. `takeWebinarSeatInDB` returns `TAKEN`, then `ALREADY_HELD` for the same learner, and `NOT_FOUND` for an unknown webinar.

## Acceptance criteria

- [ ] `PRODUCT_CATALOG.WEBINAR.fulfillment` is `"WEBINAR_SEAT"`, and `fulfillPayment` calls `enrollInWebinar` for it.
- [ ] A successful `WEBINAR` order gives the buyer exactly one Seat shaped as in [§3](./00-contracts.md#entry-shape), however many times or however concurrently the order is settled or refreshed.
- [ ] A buyer who already holds a Seat never gets a second one.
- [ ] Fulfillment never refuses because of capacity or start time, and never throws.
- [ ] A failed enrollment is stored as a failed fulfillment and retried by #1412's status-page refresh.
- [ ] `takeWebinarSeatInDB` is exported from the API's database queries for W8 to reuse.
- [ ] Tests 1–9 above pass in the existing integration suite.

## Blocked by

- [W1](./01-workshop-fields.md): the Seat shape.
- #1412 merged into `development`.
