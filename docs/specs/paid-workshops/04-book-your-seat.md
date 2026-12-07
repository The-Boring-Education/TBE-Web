# W4: Book your seat on the webinar page

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 1, 2, 3

## Parent

Index: [README](./README.md). Contracts: [00-contracts.md](./00-contracts.md).

## What to build

Switch a paid webinar's page from the outside registration link to TBE checkout, and tell learners who already hold a seat that they're in.

### Paid webinar page, before the session starts

| Viewer                                      | The booking card shows                                                                                                                                |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Signed out, or signed in without a Seat     | The price, "₹999", with the original price crossed out, and a **Book your seat** button to checkout ([§8](./00-contracts.md#8-urls-dates-and-times)). |
| Signed in, while the seat check is loading  | The card in a loading state, never the Book button, so a seat holder doesn't see a buy button flash.                                                  |
| Signed in and holds a Seat                  | **You're in**, and an **Open dashboard** button to `/learn`.                                                                                          |
| Anyone, when the webinar has no active plan | **Booking opens soon**, and no button.                                                                                                                |

- The price comes from the public detail's `price` (W2). There's no crossed-out price when `originalAmountInr` isn't above `amountInr`.
- Paid webinars never show or link to `registrationUrl`. They also drop the hard-coded "25 Slots only. Few seats left." line; W5 adds the real sold-out state.
- Signed-out learners who press **Book your seat** go to checkout, which already sends them to log in and back.
- If the seat check fails, the card falls back to **Book your seat**. Checkout still refuses a second purchase (W5).
- After the session starts, the booking card is hidden, as it is today. Certificates work as before.
- Free webinars don't change.

### Seat check

`GET /api/v1/webinar/:slug/seat` returns `{ hasSeat }` for the signed-in learner ([§7](./00-contracts.md#public-and-learner)). The learner comes from the verified token only, never from a `userId` or `email` parameter. The page calls it in the browser with `useQuery` (key `["webinar-seat", slug]`, five-minute `staleTime`, enabled only when signed in). `sendRequest` goes through Platform's same-origin proxy, which forwards the learner's session.

### Checkout

- `PRODUCT_CATALOG.WEBINAR.checkout` becomes `true`, so `/checkout` accepts `WEBINAR` ([§6](./00-contracts.md#6-checkout-and-fulfillment-hooks)).
- `PRODUCT_CONFIGS.WEBINAR` gets the name "Workshop", an icon, and three or four short reasons to buy. Don't promise a recording; the copy is reviewed in W9.
- The book link sets `next=/learn`, so after paying, the status page's continue button goes to the dashboard where W7 shows the workshop. Checkout's own default (`routes.user.dashboard`, `/dashboard`) is a 404 on Platform.

### Tests to write

Unit tests render the page with mocked data ([§9](./00-contracts.md#9-test-helpers) on mocking `@tbe/components`).

1. Paid webinar, signed out:
   - "₹999" with the original price crossed out;
   - **Book your seat** links to `/checkout?productType=WEBINAR&productId=<id>&next=%2Flearn`;
   - no "Register Now", no link to `registrationUrl`, no "25 Slots only".
2. Paid webinar, signed in, `hasSeat: true`: **You're in** and **Open dashboard** to `/learn`, and no Book button.
3. Paid webinar, signed in, seat check still loading: no Book button.
4. Paid webinar with `price: null`: **Booking opens soon** and no button.
5. `originalAmountInr` not above `amountInr`: no crossed-out price.
6. A started paid webinar shows no booking card.
7. A free webinar still shows **Register Now** to its `registrationUrl`.

Integration tests for the seat check:

8. `hasSeat` is `true` for a learner with a Seat and `false` without one. No token gives 401, an unknown slug 404. A `userId` or `email` parameter naming someone else changes nothing.

Unit test for checkout:

9. `isCheckoutProduct("WEBINAR")` is `true`, and checkout labels a `WEBINAR` order "Workshop".

## Acceptance criteria

- [ ] A paid webinar's page shows its price, with the original crossed out when it's higher, and **Book your seat** opens checkout with the URL in [§8](./00-contracts.md#8-urls-dates-and-times).
- [ ] Checkout accepts `WEBINAR`, labels it "Workshop", and after a successful payment the status page continues to `/learn`.
- [ ] A learner who holds a Seat sees **You're in** with **Open dashboard** (`/learn`), and never a buy button.
- [ ] With no active plan, the page says **Booking opens soon** and offers no button.
- [ ] Paid webinars never show or link to `registrationUrl`, and don't show the hard-coded seats line.
- [ ] `GET /api/v1/webinar/:slug/seat` behaves as in [§7](./00-contracts.md#public-and-learner).
- [ ] Free webinar pages work as before.
- [ ] Checked by hand on Dev at desktop (1440×900) and mobile (390×844) sizes: signed out, signed in without a seat, and with a seat.
- [ ] Tests 1–9 above pass in the existing unit and integration suites.

## Blocked by

- [W1](./01-workshop-fields.md): public shape without `registrationUrl` for paid webinars.
- [W2](./02-workshop-price.md): `price` on the public detail.
- [W3](./03-enroll-in-webinar.md): paying gives a Seat, so "You're in" can be checked end to end.
