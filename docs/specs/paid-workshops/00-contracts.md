# Paid Workshops: shared contracts

Index: [README](./README.md) · Decision: [ADR 0005](../../adr/0005-workshop-seats-live-on-the-webinar.md) · Glossary: [CONTEXT.md](../../../CONTEXT.md) · Payments guide: `docs/payments.md` (added by #1412)

Every name and shape that more than one slice uses is defined here, once. Slice specs link to these sections instead of redefining them. Each section says which slice introduces it. If a slice needs to change a contract, it changes it here, in the same PR.

These contracts build on the payments module from #1412: `PRODUCT_CATALOG`, `startCheckout`, `settleOrder`, `refreshOrder`, `fulfillPayment` and `getOptionalUserId`. The names `development` uses before #1412 merges (`PRODUCT_REGISTRY`, `ENROLLMENT_HANDLERS`, `processPostPaymentEnrollment`) are gone after it.

## 1. Names

```ts
type WebinarKind = "WORKSHOP" | "COHORT";
type SeatSource = "PAYMENT" | "ADMIN";

/** #1412's union in @tbe/constants gains one value (W3). */
type ProductFulfillment = /* existing values */ "WEBINAR_SEAT";

/** #1412's StartCheckoutResult refusal reasons gain one value (W5). */
type CheckoutRefusal =
  "INVALID" | "ALREADY_OWNED" | "GATEWAY" | "INTERNAL" | "SOLD_OUT";
```

| Term              | In code                                                                                                        |
| ----------------- | -------------------------------------------------------------------------------------------------------------- |
| Paid webinar      | A Webinar with `isFree: false`. Only paid webinars are sold through checkout.                                  |
| Workshop / Cohort | A paid webinar whose `kind` is `WORKSHOP` / `COHORT`. Learner-facing labels: "Workshop", "Cohort".             |
| Seat              | An `enrolledUsersList` entry with a `userId` ([§3](#3-seats)).                                                 |
| Seats taken       | `enrolledUsersList.length`.                                                                                    |
| Started           | `dateAndTime <= now`, the existing `isProgramActive` check. `dateAndTime` is stored as ISO 8601 with `+05:30`. |

## 2. Webinar fields

Introduced in W1. Every other existing field is unchanged.

| Field               | Type                             | Rules                                                                                         | Public             |
| ------------------- | -------------------------------- | --------------------------------------------------------------------------------------------- | ------------------ |
| `kind`              | `WebinarKind`                    | Defaults to `WORKSHOP`.                                                                       | yes                |
| `capacity`          | integer ≥ 1, or `null`           | `null` or missing means unlimited.                                                            | yes                |
| `joiningLink`       | string                           | An absolute `https:` URL. Attendee-only.                                                      | **never**          |
| `communityUrl`      | string                           | An absolute `https:` URL. Attendee-only.                                                      | **never**          |
| `registrationUrl`   | string                           | Now required only when `isFree` is `true`.                                                    | free webinars only |
| `enrolledUsersList` | `WebinarSeat[]` ([§3](#3-seats)) | New Seats only through [Taking a Seat](#taking-a-seat). Paid webinars take no legacy entries. | **never**          |

- Validation runs on create and on PATCH, with schema validators on. A bad value gives 400 and changes nothing.
- `joiningLink` and `communityUrl` accept `null` or `""` to clear. Anything that isn't an absolute `https:` URL is rejected, including `http:`, `javascript:` and relative paths.
- Documents without the new fields read as `kind: "WORKSHOP"`, `capacity: null` and no links. Nothing is backfilled.

## 3. Seats

### Entry shape

Introduced in W1. Written by W3 and W8.

```ts
interface WebinarSeat {
  userId: ObjectId; // the learner who holds the Seat
  name: string; // the learner's name when the Seat was taken
  email: string; // lowercased
  source: SeatSource;
  orderId?: string; // PAYMENT only: the order that paid for it
  addedBy?: string; // ADMIN only: the admin's email
  enrolledAt: Date;
}
```

- Every new field is optional in the schema, because the ~900 legacy entries on free webinars are only `{ name, email }`. Every entry these slices write has all the fields for its source.
- A learner holds at most one Seat per webinar, matched by `userId`. A later change to their name or email never creates a second one.
- On a paid webinar every entry is a Seat. Legacy `{ name, email }` entries are only ever added to free webinars ([§7](#admin-writes)).

### Taking a Seat

Introduced in W3 and reused by W8. It is the only way a new Seat is written: one atomic update whose filter skips webinars where this learner already holds a Seat.

```ts
await Webinar.updateOne(
  { _id: webinarId, "enrolledUsersList.userId": { $ne: seat.userId } },
  { $push: { enrolledUsersList: seat } },
);
// modifiedCount 1 → TAKEN. 0 → ALREADY_HELD, or NOT_FOUND if the webinar doesn't exist.
```

```ts
function takeWebinarSeatInDB(input: {
  webinarId: string;
  seat: WebinarSeat;
}): Promise<{
  data?: { status: "TAKEN" | "ALREADY_HELD" | "NOT_FOUND" };
  error?: string;
}>;
```

- A plain `$addToSet` of the entry is **not** enough. It compares whole subdocuments, and every attempt carries a fresh `_id`, `enrolledAt` and `orderId`, so a replayed webhook would add the learner again.
- MongoDB applies the filter and the push atomically on one document, so concurrent attempts for the same learner produce exactly one Seat.
- Taking a Seat never looks at `capacity` ([§6](#6-checkout-and-fulfillment-hooks), [ADR 0005](../../adr/0005-workshop-seats-live-on-the-webinar.md)).
- It never throws. Failures come back as `error`, following the API's query-function convention.

## 4. Public webinar shape

Introduced in W1. W2 adds `price`, W5 adds `isSoldOut`.

- Every response to a non-admin caller that contains webinar data goes through **one public serializer**: the list, the detail, and any later public surface such as Site Search entries.
- It never includes `joiningLink`, `communityUrl` or `enrolledUsersList`. For paid webinars it never includes `registrationUrl` either.

```ts
interface PublicWebinarDetailExtras {
  /** W2. Paid webinars only; null when the webinar has no active plan. */
  price: { amountInr: number; originalAmountInr: number } | null;
  /** W5. true when capacity is set and seats taken >= capacity. Always false for free webinars. */
  isSoldOut: boolean;
}
```

- `originalAmountInr` comes from the plan. When it isn't above `amountInr`, there's no crossed-out price.
- Page props built from this shape use `null`, never `undefined`, for missing values: Next.js can't serialize `undefined` from `getServerSideProps`.
- The certificate flow's public registration check, `GET /api/v1/webinar/:slug?email=`, keeps returning only `{ isRegistered }`. It's a known gap listed in the README, not changed here.

## 5. The workshop's plan

Introduced in W2.

| Field               | Value                                 |
| ------------------- | ------------------------------------- |
| `productType`       | `"WEBINAR"`                           |
| `planKey`           | the webinar's `_id`                   |
| `displayName`       | the workshop's name                   |
| `amountInr`         | `999`                                 |
| `originalAmountInr` | the original price, shown crossed out |
| `accessType`        | `"ONE_TIME"`                          |
| `durationMonths`    | `0`                                   |
| `isActive`          | `true`                                |

- There is one plan per paid webinar, and its `planKey` is the webinar's `_id` (24 lowercase hex characters) because:
  - checkout sends it as `productId`, and `resolveAuthoritativeOrderAmount` reads the plan where `planKey` equals `productId`;
  - coupons match `applicableProducts` against `productId`, and the admin coupon picker lists webinars by `_id`;
  - fulfillment finds the webinar from `payment.productId`.
- The price lives only in the plan. To change it, edit the plan, never the webinar.
- Without an active plan the webinar can't be bought: `resolveAuthoritativeOrderAmount` returns its "Plan pricing not configured" error, and the page shows "Booking opens soon" (W4).
- Seed the plan on its own through the admin API ([W2](./02-workshop-price.md#seed-the-plan)). Don't re-run the whole local `subscription-plans.json` to add it: that re-applies every plan in the file and can undo prices changed in Admin.

## 6. Checkout and fulfillment hooks

Changes to #1412's payments module:

| Hook                                  | Change                                                 | Slice |
| ------------------------------------- | ------------------------------------------------------ | ----- |
| `PRODUCT_CATALOG.WEBINAR.fulfillment` | `"NONE"` → `"WEBINAR_SEAT"`                            | W3    |
| `fulfillPayment`                      | `WEBINAR_SEAT` calls `enrollInWebinar(payment)`        | W3    |
| `PRODUCT_CATALOG.WEBINAR.checkout`    | `false` → `true`, so Platform `/checkout` accepts it   | W4    |
| `PRODUCT_CONFIGS.WEBINAR`             | New entry: name "Workshop", an icon and reasons to buy | W4    |
| `startCheckout`                       | Seat checks for `WEBINAR`, before pricing (below)      | W5    |
| create-order's refusal → status map   | `SOLD_OUT` → 409                                       | W5    |

`PRODUCT_CATALOG.WEBINAR` keeps `accessType: "ONE_TIME"` and `pricing: "SUBSCRIPTION_PLAN"`. If #1426 has merged, the fulfillment union also has `ACCESS_RECORD`; nothing here changes because of it.

### enrollInWebinar

Introduced in W3.

```ts
function enrollInWebinar(payment: PaymentModel): Promise<FulfillmentResult>;
// FulfillmentResult = { ok: true } | { ok: false; error: string }  (from #1412)
```

1. Load the webinar by `payment.productId` and the buyer by `payment.user`. If either is missing, return `{ ok: false }` with the reason. #1412 stores that as `fulfillmentStatus: "FAILED"` and retries it when the buyer next opens `/payment/status`.
2. Take a Seat ([§3](#taking-a-seat)) with `source: "PAYMENT"`, `orderId: payment.orderId`, and the buyer's name and lowercased email.
3. `TAKEN` and `ALREADY_HELD` both return `{ ok: true }`.

It never refuses a buyer who has paid, even if the webinar is full or has started.

### Seat checks in startCheckout

Introduced in W5. For `productType: "WEBINAR"` only, in this order, before #1412's own ownership check and pricing:

| #   | Check                                      | Refusal         | HTTP | Message                                     |
| --- | ------------------------------------------ | --------------- | ---- | ------------------------------------------- |
| 1   | The webinar exists and is paid             | `INVALID`       | 400  | "This webinar can't be booked here."        |
| 2   | It hasn't started                          | `INVALID`       | 400  | "Booking for this workshop has closed."     |
| 3   | The buyer doesn't hold a Seat              | `ALREADY_OWNED` | 409  | "You already have a seat in this workshop." |
| 4   | No `capacity`, or seats taken < `capacity` | `SOLD_OUT`      | 409  | "This workshop is sold out."                |

- A refusal writes no order and never calls the gateway. It applies to ₹0 orders (100%-off coupons) too.
- An order created before the workshop filled can still be paid and fulfilled, so seats taken can end above `capacity` ([ADR 0005](../../adr/0005-workshop-seats-live-on-the-webinar.md)).

## 7. Endpoints

### Public and learner

| Request                          | Auth            | Response `data`                                  | Slice      |
| -------------------------------- | --------------- | ------------------------------------------------ | ---------- |
| `GET /api/v1/webinar`            | none            | public webinars ([§4](#4-public-webinar-shape))  | W1         |
| `GET /api/v1/webinar/:slug`      | none            | one public webinar, with `price` and `isSoldOut` | W1, W2, W5 |
| `GET /api/v1/webinar/:slug/seat` | learner (token) | `{ hasSeat: boolean }`                           | W4         |
| `GET /api/v1/user/dashboard`     | learner (token) | existing keys plus `enrolledWebinars` (below)    | W6         |

- **Seat check:** the learner comes from the verified token only. No token gives 401, an unknown slug 404, and other methods 405. It matches Seats by `userId`.
- **Dashboard:** `enrolledWebinars` lists only webinars where the verified learner holds a Seat: ones that haven't started first, soonest first, then started ones, most recent first. It never includes `enrolledUsersList` or anything about other attendees.

```ts
interface DashboardWebinar {
  _id: string;
  slug: string;
  name: string;
  kind: WebinarKind;
  dateAndTime: string; // as stored, e.g. "2026-12-20T19:00:00+05:30"
  joiningLink: string | null;
  communityUrl: string | null;
}
```

### Admin writes

Introduced in W1. `POST /api/v1/webinar`, `PATCH /api/v1/webinar/:slug` and `DELETE /api/v1/webinar/:slug` need an admin JWT or `x-admin-secret`. Without one they return 401/403 and change nothing.

- PATCH can set any field in [§2](#2-webinar-fields). A body containing `enrolledUsersList` gives 400, because Seats only change through Taking a Seat.
- The legacy `users` array, which adds `{ name, email }` registrations, keeps working for free webinars. On a paid webinar it gives 400; admins add people there with W8's Add by email.
- Example, used in W2 and W9:

  ```bash
  curl -s -X PATCH "$API/api/v1/webinar/<slug>" \
    -H "x-admin-secret: $ADMIN_SECRET" -H "Content-Type: application/json" \
    -d '{"kind":"WORKSHOP","capacity":100,"joiningLink":"https://meet.google.com/abc-defg-hij","communityUrl":"https://chat.whatsapp.com/<invite>"}'
  ```

### Admin attendees

Introduced in W8. Every request needs an admin JWT (`withVerifiedAdminAuth`); otherwise 401/403.

```http
GET  /api/v1/admin/webinars
GET  /api/v1/admin/webinars/:webinarId/attendees
POST /api/v1/admin/webinars/:webinarId/attendees      { "email": "learner@example.com" }
```

```ts
interface AdminWebinarRow {
  _id: string;
  slug: string;
  name: string;
  isFree: boolean;
  kind: WebinarKind;
  dateAndTime: string;
  capacity: number | null;
  seatsTaken: number;
}

interface WebinarAttendeeRow {
  userId: string | null; // null for legacy entries
  name: string;
  email: string;
  phone: string | null; // the learner's contactNo
  source: SeatSource | "LEGACY";
  amountPaidInr: number; // from the Seat's order; 0 for ADMIN and LEGACY
  couponCode: string | null; // from the Seat's order
  orderId: string | null;
  addedBy: string | null;
  enrolledAt: string | null; // ISO 8601
}

// GET …/attendees → data:
interface WebinarAttendees {
  webinar: AdminWebinarRow;
  attendees: WebinarAttendeeRow[]; // oldest Seat first, legacy entries last
  totals: { paidSeats: number; freeSeats: number; revenueInr: number };
}
```

- `GET /admin/webinars` lists every webinar, newest `dateAndTime` first.
- **Add by email:** only for paid webinars. The email is trimmed and matched case-insensitively, and it must belong to an existing TBE account.
  - **200** `{ added: true, attendee, overCapacity }` after Taking a Seat with `source: "ADMIN"` and `addedBy` set to the admin's email. `overCapacity` is `true` when seats taken now exceed `capacity`; admins may go over.
  - **200** `{ added: false, reason: "ALREADY_HELD" }` when the learner already holds a Seat.
  - **400** for a missing or invalid email, or a free webinar ("Free seats are for paid webinars."). **404** for an unknown webinar, and **404** "No TBE account uses this email." when there's no account; they sign up first, then the admin adds them.

## 8. URLs, dates and times

| Destination  | URL                                                                                                                                                     |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Book a seat  | `buildCheckoutUrl({ productType: "WEBINAR", productId: <webinar _id>, next: "/learn" })` → `/checkout?productType=WEBINAR&productId=<id>&next=%2Flearn` |
| Dashboard    | `/learn` (`routes.learn`). Not `routes.user.dashboard`: that's `/dashboard`, which is a 404 on Platform.                                                |
| Webinar page | `/webinar/<slug>`                                                                                                                                       |

- **IST everywhere:** dates and times shown to learners and admins format **both** the date and the time with `timeZone: "Asia/Kolkata"`, e.g. "Sun, Dec 20, 2026 · 7:00 PM IST". The shared `formatDate` sets the time zone on the time only, so on a UTC server or browser a 00:30 IST session shows the previous day. Don't reuse it as is.
- **Private links** open in a new tab with `rel="noopener noreferrer"`.

## 9. Test helpers

- **In-memory MongoDB:** `startMongo` and `clearCollections` from the leaderboard integration helper, `apps/testing/src/integration/leaderboard/mongo.ts`.
- **Payments:** #1412's `startCheckout` and `refreshOrder` take a `PaymentGateway`, and tests pass a fake one. Nothing calls Cashfree.
- **Tokens:** sign real access tokens with `signAccessToken`, with `AUTH_JWT_SECRET` set.
- **Page tests:** tests that mock `@tbe/components` with explicit factories must stub every new export the page uses.
