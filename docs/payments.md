# Payments

How TBE sells things, and how to plug a new product into checkout.

## How a purchase flows

```
Product app (pricing page / PaymentCard)
  └─ buildCheckoutUrl({ productType, productId, coupon?, next }) ──► Platform /checkout
        └─ POST /api/v1/payment/create-order   (signed-in buyer only)
              └─ startCheckout()  ── prices on the server, then:
                    ├─ ₹0 after coupon → order settles immediately (no gateway)
                    └─ otherwise → Cashfree hosted checkout
Cashfree ──► POST /api/v1/payment/webhook ──► settleOrder()
Buyer returns to Platform /payment/status ──► GET /api/v1/payment/order-status ──► refreshOrder()
```

Everything after the browser lives in one module, [`apps/api/src/lib/services/payment`](../apps/api/src/lib/services/payment/index.ts):

| Function                          | Job                                                                                                                                          |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `resolveAuthoritativeOrderAmount` | Price from the database (sheet price, course price or `SubscriptionPlan`), coupon applied, rounded to paise. Never trusts the client.        |
| `startCheckout`                   | Refuses one-time products the buyer already owns, prices the order, creates the gateway session (or settles a free order).                   |
| `settleOrder`                     | The only way an order changes state. Safe to call any number of times, in any order.                                                         |
| `refreshOrder`                    | For the status page: asks the gateway when the webhook is late, and retries a failed fulfillment.                                            |
| `checkPaymentStatusFromDB`        | "Does this user have paid access?" App-wide products need an active Access Record that hasn't ended; item products need a `SUCCESS` payment. |
| `applyInterviewSheetPaywall`      | Server-side paywall for interview sheets; every endpoint that returns sheet questions must use it.                                           |

Cashfree sits behind the `PaymentGateway` interface (`gateway.ts`); `cashfree.ts` is the only file that knows Cashfree's API. Tests pass a fake gateway.

## Order rules

- An order moves `PENDING → SUCCESS`, `PENDING → FAILED` or `FAILED → SUCCESS` (a failed attempt can be retried on the same order). `SUCCESS` is final: a late or replayed `FAILED` webhook never takes access away.
- The update that marks an order `SUCCESS` also sets `fulfillmentStatus: PENDING`. Fulfillment (enrollment or subscription) is claimed with a short lock, so the webhook and the status page can race without enrolling twice. A failure is stored as `fulfillmentStatus: FAILED` and retried the next time the order is settled or refreshed.
- Course orders (`pricing: "COURSE"`) add the payment gateway fee on top of the price after the coupon: `COURSE_GATEWAY_FEE` (2% plus 18% GST on it, matching Cashfree) via `calculateGatewayFee`. The order `amount` includes it and `gatewayFee` stores it. A ₹0 order has no fee.
- Coupon usage (`currentUsage`) is counted once, when the order first becomes `SUCCESS`. `maxUsage` is checked when the order is created.
- An order for an app-wide product (`fulfillment: ACCESS_RECORD`) creates one Access Record in the `Subscription` collection, keyed by `orderId` and marked with its `source`. For a `ONE_TIME` product (DSA Yatra, On-Campus) it is Lifetime Access whatever the plan says. For a `SUBSCRIPTION` product (Prep Yatra) its length comes from `SubscriptionPlan.durationMonths` (`0` = lifetime), and renewing early starts the new period when the current one ends.
- Payments that succeeded before fulfillment tracking existed have no `fulfillmentStatus` and are never re-fulfilled.

## Add a product

1. Add the product type to `PRODUCT_TYPE` in `packages/constants/src/database.ts` (and the API copy in `apps/api/src/lib/constants/database.ts`; TypeScript flags a mismatch).
2. Add one entry to [`PRODUCT_CATALOG`](../packages/constants/src/productCatalog.ts):
   - `accessType`: `ONE_TIME` (owned forever) or `SUBSCRIPTION` (expires).
   - `pricing`: where the server reads the price. Plan-priced products use `SUBSCRIPTION_PLAN`.
   - `fulfillment`: what a successful payment grants. App-wide products use `ACCESS_RECORD`; most other new products use `NONE`.
   - `checkout: true` to sell it on Platform `/checkout`.
3. For plan-priced products, create the plans in the admin panel's **Pricing** page (or `pnpm --filter @tbe/api run seed:subscription-plans`). `planKey` is the `productId` the app sends. Plan keys are lowercase slugs, prices are above 0, and a crossed-out price is 0 or at least the price. For an app-wide one-time product (`ONE_TIME` + `ACCESS_RECORD`), only active one-time plans with no duration are sold; the Pricing page marks the rest "Not sellable".
4. Link to checkout from the product app:

   ```ts
   window.location.href = `${getPlatformCheckoutOrigin()}${buildCheckoutUrl({
     productType: "MY_PRODUCT",
     productId: planKey,
     next: `${window.location.origin}/dashboard`,
   })}`;
   ```

5. Gate content on the server with `checkPaymentStatusFromDB(viewerId, productId, productType)`, where `viewerId` comes from the verified token (`getOptionalUserId(req)` or `getAuthenticatedUserId(req, res)`), never from a `userId` query parameter. In the browser, `usePaymentStatus` / `usePaymentAccess` only decide what to show.
6. Optional: add marketing copy to `PRODUCT_CONFIGS` in `packages/constants/src/productConfigs.ts`, and the app's origin to `packages/utils/src/paymentRedirect.ts` if buyers should return to that app.

## Operations

- Orders paid but not fulfilled: `db.payments.find({ status: "SUCCESS", fulfillmentStatus: "FAILED" })`. The error is in `fulfillmentError`; the buyer's next visit to `/payment/status` retries it. For DSA Yatra and On-Campus, the admin panel's **Purchases → Payments** tab shows the same list (filter "Access failed").
- Grant or revoke DSA Yatra / On-Campus access: admin panel **Purchases → Access holders** (`GET`/`POST /api/v1/admin/product-access`, `POST /api/v1/admin/product-access/revoke`). Both need a note; the acting admin is recorded on the Access Record. Revoking ends every active record for that learner and product, and never changes payments.
- Webhook signature: HMAC-SHA256 of `x-webhook-timestamp + raw body` with `CASHFREE_SECRET_KEY`, compared in constant time. There is no development bypass; use the status page (which polls Cashfree) when testing on localhost.
