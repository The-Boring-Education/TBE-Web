# C5: Flat-amount coupons

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 38 (flat)

## Parent

Index: [README](./README.md) · Contracts: [00-contracts.md](./00-contracts.md#8-coupons)

## What to build

Coupons can take a flat rupee amount off, as well as a percentage, for every product, not only courses.

- **Model:** `discountType` and `discountAmount` ([§8](./00-contracts.md#8-coupons)). Existing coupons are `PERCENT` without a migration, because a missing value means `PERCENT`.
- **Pricing:** #1412's coupon application uses the formula in [§8](./00-contracts.md#price-after-coupon), the same for flat-priced products (sheets, courses) and plan-priced ones. `minimumAmount` is checked against the price before the discount, as today.
- **Validation route** (`POST /coupon/validate`) and the checkout quote return `discountType`, `discountAmount` or `discountPercentage`, and `finalAmount`.
- **Admin coupon form:** a discount type toggle (Percent / Flat ₹). The matching field is required. The coupon list shows "20%" or "₹100 off".
- **Checkout:** shows "₹100 off" or "20% off" and the final amount. ₹0 still settles without the gateway.

### Tests to write

1. Unit: the price after a flat coupon is `price − amount`, floored at 0. Percent is unchanged, including rounding.
2. Unit: a missing `discountType` behaves as `PERCENT`.
3. Integration: `startCheckout` with a flat coupon creates an order for the right amount. A flat coupon at least the price creates a ₹0 order that settles without the gateway.
4. Integration: the admin coupon create and update routes refuse `FLAT` without `discountAmount` and `PERCENT` without `discountPercentage`.
5. Unit (Admin): the coupon form switches fields with the type, and the list shows both formats.
6. Unit (Platform): checkout shows the flat discount and the final amount.

## Acceptance criteria

- [ ] Admins can create percent and flat coupons. Existing coupons keep working unchanged.
- [ ] Every product's checkout prices flat coupons correctly, never below ₹0.
- [ ] Tests 1–6 pass.

## Blocked by

- #1412 merged into `development`
