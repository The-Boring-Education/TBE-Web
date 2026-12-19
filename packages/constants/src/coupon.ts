import type { CouponDiscount } from "@tbe/types";

export const COUPON_DISCOUNT_TYPES = ["PERCENT", "FLAT"] as const;

export const couponDiscountError = ({
  discountType = "PERCENT",
  discountPercentage,
  discountAmount,
}: CouponDiscount): string | null => {
  if (discountType === "FLAT") {
    return Number.isSafeInteger(discountAmount) && (discountAmount ?? 0) >= 1
      ? null
      : "Discount amount must be a positive whole number of rupees";
  }
  if (discountType !== "PERCENT") return "Invalid discount type";
  return typeof discountPercentage === "number" &&
    discountPercentage >= 1 &&
    discountPercentage <= 100
    ? null
    : "Discount percentage must be between 1 and 100";
};

export const couponDiscountFields = (coupon: CouponDiscount) =>
  coupon.discountType === "FLAT"
    ? { discountType: "FLAT" as const, discountAmount: coupon.discountAmount }
    : {
        discountType: "PERCENT" as const,
        discountPercentage: coupon.discountPercentage,
      };

export const priceAfterCoupon = (price: number, coupon: CouponDiscount) =>
  Math.max(
    0,
    coupon.discountType === "FLAT"
      ? price - (coupon.discountAmount ?? 0)
      : Math.round(price * (1 - (coupon.discountPercentage ?? 0) / 100)),
  );

export const couponDiscountLabel = (
  coupon: CouponDiscount,
  format: "list" | "offer" = "list",
) =>
  coupon.discountType === "FLAT"
    ? `₹${coupon.discountAmount} off`
    : `${coupon.discountPercentage}%${format === "offer" ? " off" : ""}`;
