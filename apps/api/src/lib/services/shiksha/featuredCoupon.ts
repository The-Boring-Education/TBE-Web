import { couponDiscountFields, priceAfterCoupon } from "@tbe/constants";
import type { FeaturedCoupon } from "@tbe/types";

import { getCouponByIdFromDB } from "@/lib/database";
import { couponEligibilityError } from "@/lib/validation/coupon";

export const resolveFeaturedCoupon = async (
  couponId: unknown,
  courseId: string,
  price: number | null | undefined,
): Promise<FeaturedCoupon | null> => {
  if (
    typeof couponId !== "string" ||
    !/^[a-f\d]{24}$/i.test(couponId) ||
    !price ||
    price <= 0
  )
    return null;
  const { data: coupon } = await getCouponByIdFromDB(couponId);
  if (
    !coupon ||
    couponEligibilityError(coupon, courseId) ||
    price < coupon.minimumAmount
  )
    return null;
  return {
    code: coupon.code,
    ...couponDiscountFields(coupon),
    finalAmount: priceAfterCoupon(price, coupon),
    ...(coupon.expiryDate && { expiresAt: coupon.expiryDate.toISOString() }),
  };
};
