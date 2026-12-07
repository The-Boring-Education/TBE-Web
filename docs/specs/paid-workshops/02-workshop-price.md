# W2: Workshop price

**Type:** AFK, plus one human step (seeding Dev) · **Label:** ready-for-agent · **Status:** todo · **User stories:** 1, 2

## Parent

Index: [README](./README.md). Contracts: [00-contracts.md](./00-contracts.md). Payments: #1412's `docs/payments.md`, "Add a product".

## What to build

Give the workshop a price that checkout trusts, and show it, with the original price crossed out, to anyone who opens the workshop.

- **Plan:** one active `WEBINAR` plan whose `planKey` is the webinar's `_id`, at ₹999 with the original price in `originalAmountInr` ([§5](./00-contracts.md#5-the-workshops-plan)).
- **Proof that pricing finds it:** `resolveAuthoritativeOrderAmount` already prices `WEBINAR` from plans, and #1412 keeps that. This slice adds the tests that prove it finds this plan, applies coupons that target the webinar, and refuses when the plan is missing or inactive.
- **Price on the public detail:** `GET /api/v1/webinar/:slug` gains `price` for paid webinars, read from the webinar's active plan, and `null` when there is none ([§4](./00-contracts.md#4-public-webinar-shape)). Free webinars have no `price`. `getWebinarPageProps` passes it through (as `null` when missing). W4 shows it.
- **Quote:** `GET /api/v1/payment/quote?productType=WEBINAR&productId=<webinar _id>` returns the same price checkout will charge. Nothing should need to change for this; the tests cover it.

The price only ever comes from the plan. The webinar document never stores a price.

### Seed the plan

A human with the environment's admin secret does this on Dev in this slice, and on Production in [W9](./09-live-test.md). Fill in the placeholders when seeding; the README lists them. Production gets its plan only in W9, after every slice is live: once a plan exists the API can sell the webinar, and the seat checks only arrive in W5.

1. Create the workshop with the admin-only `POST /api/v1/webinar` (W1): `isFree: false`, `kind`, `capacity`, `dateAndTime` in IST (`"2026-12-20T19:00:00+05:30"`), plus the fields every webinar already needs (`slug`, `name`, `description`, `about`, `learnings`, `whatYoullLearn`, `host`, `coverImageURL`). `joiningLink` and `communityUrl` can be added later with PATCH.
2. Read its id:

   ```bash
   WEBINAR_ID=$(curl -s "$API/api/v1/webinar/<slug>" | jq -r .data._id)
   ```

3. Upsert only this plan. Don't re-run the whole `subscription-plans.json` ([§5](./00-contracts.md#5-the-workshops-plan)):

   ```bash
   curl -s -X POST "$API/api/v1/admin/subscription-plans" \
     -H "x-admin-secret: $ADMIN_SECRET" -H "Content-Type: application/json" \
     -d '{"plans":[{"productType":"WEBINAR","planKey":"'"$WEBINAR_ID"'","displayName":"<workshop name>","amountInr":999,"originalAmountInr":<original price>,"accessType":"ONE_TIME","durationMonths":0,"isActive":true}]}'
   ```

   If #1426's admin Pricing page has shipped, creating the plan there is equivalent.

4. Check the price checkout will charge, and the price learners will see:

   ```bash
   curl -s "$API/api/v1/payment/quote?productType=WEBINAR&productId=$WEBINAR_ID" | jq .data.finalAmount   # 999
   curl -s "$API/api/v1/webinar/<slug>" | jq .data.price                                                   # { amountInr: 999, originalAmountInr: … }
   ```

### Tests to write

Integration tests use in-memory MongoDB with the real plan and coupon queries ([§9](./00-contracts.md#9-test-helpers)).

1. A `WEBINAR` plan with `planKey` set to the webinar's id: `resolveAuthoritativeOrderAmount` returns `baseAmount` 999 and `finalAmount` 999.
2. Coupons:
   - a 10% coupon whose `applicableProducts` contains the webinar's id gives 899.1;
   - a 100% coupon gives 0;
   - a coupon for a different product gives "Coupon not applicable to this product".
3. An inactive plan, or a plan for a different webinar, returns `ok: false` with the "Plan pricing not configured" error.
4. The quote endpoint returns the same amounts as tests 1 and 2.
5. Public detail:
   - a paid webinar with an active plan has `price: { amountInr: 999, originalAmountInr }`;
   - a paid webinar without one has `price: null`;
   - a free webinar has no `price`.

## Acceptance criteria

- [ ] `resolveAuthoritativeOrderAmount` and the quote endpoint price a paid webinar from its `WEBINAR` plan, with coupons targeting the webinar's id applied, as proved by tests 1–4.
- [ ] The public detail of a paid webinar has `price` from its active plan, or `null` without one, and free webinars have none.
- [ ] Page props carry `price` as an object or `null`, never `undefined`.
- [ ] No price is stored on the webinar.
- [ ] (Human) On Dev, the workshop exists and its plan is seeded, and the step 4 checks return 999 and the expected `price`.
- [ ] Tests 1–5 above pass in the existing integration suite.

## Blocked by

- [W1](./01-workshop-fields.md): paid webinars without `registrationUrl`, and admin-only create.
- #1412 merged into `development`.
