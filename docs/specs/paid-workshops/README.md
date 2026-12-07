# Paid Workshops: specs

Rewire Workshop Integration. Contracts: [00-contracts.md](./00-contracts.md) · Decision: [ADR 0005](../../adr/0005-workshop-seats-live-on-the-webinar.md) · Glossary: [CONTEXT.md](../../../CONTEXT.md) · Builds on #1412 · Tracked on PR #TBD

## Why

Paid webinars send buyers to an outside registration link today. TBE never learns who paid, has nowhere to give them the joining link, and has no attendee list. These specs sell paid webinars (Workshops and Cohorts) through TBE's own checkout instead: a learner books a seat on the webinar page, pays on Platform `/checkout`, and finds the workshop on their dashboard with a Join button. Admins see who's coming and what they paid.

Most of it exists already:

- `WEBINAR` is a product type, and `resolveAuthoritativeOrderAmount` prices it from a `SubscriptionPlan`.
- The Webinar model has `enrolledUsersList`.
- #1412's payments module prices on the server, settles ₹0 orders, counts coupon use once, and fulfils each order once under a lock.

What's missing is a private joining link, the enrollment step after payment, the dashboard card and the attendee list.

## User stories

1. As a learner, I see a workshop's price on its page, with the original price crossed out.
2. As a learner, I book a seat from the workshop page and pay on TBE checkout, with a coupon if I have one.
3. As a learner who holds a seat, the workshop page tells me I'm in and takes me to my dashboard.
4. As a learner who holds a seat, my dashboard shows the workshop's title, its date and time in IST, a Join button and the community link.
5. As a learner, I can't book a workshop that's sold out, that has started, or that I already hold a seat in, so I never pay for a seat I can't use.
6. As anyone without a seat, I can never see a workshop's joining link, community link or attendees.
7. As an admin, I see each workshop's attendees with name, email, phone, amount paid and coupon, and export them as CSV.
8. As an admin, I give a free seat to a learner by email, for example a previous attendee.
9. As an admin, I set a workshop's kind, capacity, joining link and community link, and nobody else can change them.
10. As the team, we buy a seat end to end on production with a 100%-off coupon before announcing.

## Decisions

1. **Built on #1412.** These specs use #1412's payments module: `PRODUCT_CATALOG`, `startCheckout`, `settleOrder` and `fulfillPayment`. "Register `enrollInWebinar` for WEBINAR in `PRODUCT_REGISTRY`" becomes `PRODUCT_CATALOG.WEBINAR.fulfillment: "WEBINAR_SEAT"` there, because #1412 replaces the registry.
2. **One id for everything.** A paid webinar's `_id` is checkout's `productId`, its plan's `planKey`, and what coupons match on ([§5](./00-contracts.md#5-the-workshops-plan)).
3. **A Seat always belongs to a TBE account.** Paid Seats come from the order's buyer, and free seats need an existing account, so Seats are matched by `userId` alone.
4. **Seats are taken with a guarded update, not a bare `$addToSet`** ([§3](./00-contracts.md#taking-a-seat)), so replayed webhooks and races never add a learner twice.
5. **Capacity is checked when checkout starts, never after payment.** A buyer who has paid always gets their seat, so a workshop can end a few seats over capacity ([ADR 0005](../../adr/0005-workshop-seats-live-on-the-webinar.md)).
6. **Booking closes when the session starts**, for Workshops and Cohorts alike.
7. **Joining and community links are attendee-only.** They appear only on the dashboard. The webinar page says "You're in" and links there.
8. **"My workshops" lives on `/learn`**, the dashboard learners use. Book links pass `next=/learn`, because `/dashboard` is a 404 on Platform.
9. **W9 uses a 100%-off coupon**, so it waits for #1412's ₹0 orders. That order settles without Cashfree; the card payment path is the one #1412 already uses for every other product.
10. **Dates and times are shown in IST**, for the date as well as the time.

## Found while writing these specs

Fixed in W1, which can ship before anything else:

- `GET /api/v1/webinar` is public and returns every webinar's `enrolledUsersList`: about 900 attendee names and emails today.
- `PATCH` and `DELETE /api/v1/webinar/:slug` have no auth. Anyone can edit or delete a webinar, and after W1 that would include its joining link.

Not fixed here, left for follow-ups:

- `routes.user.dashboard` is `/dashboard`, a 404 on Platform, and it's checkout's default `next` for Platform products. W4 passes `next=/learn` for workshops only.
- `GET /api/v1/webinar/:slug?email=` tells anyone whether an email registered for a webinar. The certificate flow uses it.
- `formatDate` formats the date in the runtime's time zone and only the time in IST, so the webinar page, rendered on a UTC server, shows the previous day for sessions before 05:30 IST.

## Out of scope

- Booking confirmation and reminder emails. The dashboard is the only place the joining link appears.
- Removing a seat or refunding from Admin. W9 removes its test seats by hand.
- An Admin form for workshop fields. W1's admin-only PATCH covers it.
- Waitlists, seat holds, cohort session schedules, recordings, and points for attending.
- Changing legacy free-webinar registrations.

## Placeholders

Fill these in when seeding (W2 on Dev, W9 on Production), and record them in the PR: the workshop's name and slug, its date and time in IST, its original price, its capacity and its community link.

## How to work a slice

1. Wait until its blockers have merged. W2 and W3 also need #1412 merged into `development`.
2. Branch from `development` as `feat/paid-workshops/wN-short-name`.
3. Open a PR titled `Paid Workshops WN: <slice name>` and link the slice's spec.
4. Meet every acceptance criterion, including the tests listed in the spec. If a decision changes, update the contracts or the spec in the same PR.
5. When the PR merges, set the slice's status below to `done` and tick it on this PR's checklist.

## Dependency graph

```mermaid
graph LR
  P1412["PR 1412: payments module"] --> W2
  P1412 --> W3
  W1 --> W2
  W1 --> W3
  W2 & W3 --> W4
  W3 & W4 --> W5
  W3 --> W6
  W6 --> W7
  W3 --> W8
  W5 & W7 & W8 --> W9
```

| #   | Spec                                                                            | Type | Label           | Blocked by | Status |
| --- | ------------------------------------------------------------------------------- | ---- | --------------- | ---------- | ------ |
| W1  | [Workshop fields, private links and admin-only writes](./01-workshop-fields.md) | AFK  | ready-for-agent | none       | todo   |
| W2  | [Workshop price](./02-workshop-price.md)                                        | AFK  | ready-for-agent | W1, #1412  | todo   |
| W3  | [Enrollment after payment](./03-enroll-in-webinar.md)                           | AFK  | ready-for-agent | W1, #1412  | todo   |
| W4  | [Book your seat on the webinar page](./04-book-your-seat.md)                    | AFK  | ready-for-agent | W1, W2, W3 | todo   |
| W5  | [Seat cap](./05-seat-cap.md)                                                    | AFK  | ready-for-agent | W3, W4     | todo   |
| W6  | [Workshops in the dashboard API](./06-dashboard-api.md)                         | AFK  | ready-for-agent | W3         | todo   |
| W7  | [My workshops card](./07-my-workshops-card.md)                                  | AFK  | ready-for-agent | W6         | todo   |
| W8  | [Admin attendees](./08-admin-attendees.md)                                      | AFK  | ready-for-agent | W3         | todo   |
| W9  | [Live test on production](./09-live-test.md)                                    | HITL | ready-for-human | W1–W8      | todo   |

W1 can start now. Once #1412 has merged, W2 and W3 can be built in parallel, and after W3, W4, W6 and W8 can too. W2 ends with one human step: seeding the plan on Dev needs the admin secret.

## Testing across slices

- **Integration tests** (in-memory MongoDB, [§9](./00-contracts.md#9-test-helpers)) cover the public shape, admin-only writes, Taking a Seat, fulfillment, the seat checks in `startCheckout` with a fake gateway, the dashboard query and the admin attendee endpoints.
- **Unit tests** cover the webinar page states, the My workshops card, IST formatting and the CSV builder.
- **No new E2E.** W9 is the end-to-end check, on Production.
- Only the payment gateway is faked, so Seats, plans and coupons are always exercised for real.
