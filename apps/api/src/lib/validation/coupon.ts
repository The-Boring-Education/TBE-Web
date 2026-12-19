import type { CouponModel } from "@/lib/interfaces";

export const couponEligibilityError = (
  coupon: CouponModel,
  productId: string,
) => {
  if (!coupon.isActive) return "Coupon is inactive";
  if (coupon.isExpired) return "Coupon has expired";
  if (coupon.isUsageLimitReached) return "Coupon usage limit reached";
  if (
    coupon.applicableProducts.length &&
    !coupon.applicableProducts.includes(productId)
  ) {
    return "Coupon not applicable to this product";
  }
  return null;
};
