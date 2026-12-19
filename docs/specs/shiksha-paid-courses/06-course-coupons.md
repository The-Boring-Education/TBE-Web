# C6: Course coupons and Featured Coupon

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 9 (coupon), 38, 39, 40

## Parent

Index: [README](./README.md) · Contracts: [00-contracts.md](./00-contracts.md#8-coupons)

## What to build

Admins manage a course's offers from the course editor, and the landing page advertises one.

- **Coupons tab** in the course editor:
  - A list of Coupons that apply to this Course ([§8](./00-contracts.md#attaching)), with code, discount, expiry, uses / max uses and status. Coupons that apply to everything (empty `applicableProducts`) show an "All products" badge and can't be detached here.
  - **Attach existing**: search by code, then `POST /api/v1/admin/shiksha/[courseId]/coupons`. All-products coupons can't be attached, because that would narrow them ([§8](./00-contracts.md#attaching)).
  - **Detach**: `DELETE /api/v1/admin/shiksha/[courseId]/coupons/[couponId]`. Detaching a coupon's last product is refused; the UI offers "Deactivate coupon" instead.
  - **Create for this course**: the coupon form (C5), pre-filled with this course in `applicableProducts`.
  - **Make featured** and **Remove featured**: set or clear `featuredCouponId`. Only an active Coupon that applies to the course can be featured.
- **Everything-free warning:** every coupon form in Admin (here and on the Coupons page) asks for the typed confirmation in [§8](./00-contracts.md#everything-free-warning).
- **Public read:** course reads include `featuredCoupon` ([§8](./00-contracts.md#featured-coupon)), or `null` when it can't be used.
- **Landing and course page:**
  - When `featuredCoupon` is set, the price shows the final amount with the course price crossed out, and a ribbon reads "Launch offer: ₹99 with LAUNCH99", with the expiry if any.
  - Buy pre-applies the code through checkout's `coupon` parameter. The Locked Step card does the same.
- Saving or removing a Featured Coupon triggers landing revalidation once C11 exists ([§13](./00-contracts.md#13-revalidation)).

### Tests to write

1. Integration: attach adds the course id once (twice is still once). Detach removes it, and detaching the Featured Coupon clears `featuredCouponId`. Both are admin-only.
2. Integration: attaching an all-products coupon returns `400` and leaves it applying to everything. Detaching a coupon's last product returns `409` and leaves it unchanged.
3. Integration: featuring a coupon that's inactive, expired or doesn't apply is refused with `400`.
4. Integration: the public course read returns `featuredCoupon` with the right `finalAmount` for percent and flat coupons. It returns `null` once the coupon expires, is used up, is deactivated, or has a `minimumAmount` above the course price, and never includes usage counts.
5. Unit (Admin): the Coupons tab lists applicable coupons, the "All products" badge disables detach, and the everything-free confirmation blocks save until "FREE" is typed.
6. Unit (Platform): with a Featured Coupon, the page shows the final price, the crossed-out price and the ribbon, and Buy links carry `coupon=<code>`.

## Acceptance criteria

- [ ] Admins can attach, detach, create and feature coupons from the course editor.
- [ ] The landing page and Buy buttons use the Featured Coupon only while it's usable.
- [ ] Saving a coupon that would make every product free needs an explicit typed confirmation.
- [ ] Attaching or detaching from a course can never turn a coupon into an all-products coupon, or narrow one.
- [ ] Tests 1–6 pass.

## Blocked by

- [C2](./02-course-editor.md)
- [C4](./04-buy-a-course.md)
- [C5](./05-flat-coupons.md)
