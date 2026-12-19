import {
  couponDiscountFields,
  priceAfterCoupon,
  PRODUCT_CATALOG,
} from "@tbe/constants";
import type { CouponDiscount } from "@tbe/types";
import {
  calculateGatewayFee,
  calculatePriceBreakdown,
  isPaidCourse,
} from "@tbe/utils";

import { COURSE_STATUS_PUBLISHED } from "@/lib/constants";
import type { ProductType } from "@/lib/constants/database";
import {
  getACourseFromDBById,
  getInterviewSheetByIDFromDB,
  getSubscriptionPlanForSaleFromDB,
  validateCouponForProductFromDB,
} from "@/lib/database";

type InterviewSheetForPricing = Parameters<typeof calculatePriceBreakdown>[0];

export interface ResolveOrderAmountParams {
  productType: ProductType;
  productId: string;
  couponCode?: string | null;
  userId?: string;
}

export interface ResolvedOrderAmount extends CouponDiscount {
  baseAmount: number;
  finalAmount: number;
  appliedCoupon?: string;
  couponCode?: string;
  /** Present when a valid coupon was applied (for checkout UI). */
  couponDescription?: string;
  couponDiscountPercentage?: number;
  couponDiscountAmount?: number;
  couponExpiryDate?: string;
  couponMinimumAmount?: number;
  /** Payment gateway charges (incl. GST) already included in `finalAmount`. Course orders only. */
  gatewayFee?: number;
}

/** Gateways take INR with at most two decimals; float math can produce 334.33000000000004. */
const toPaise = (amount: number): number =>
  Math.max(0, Math.round(amount * 100) / 100);

const ensurePositivePrice = (
  price: number,
  message: string,
): { ok: false; error: string } | null => {
  if (!price || price <= 0) {
    return { ok: false, error: message };
  }
  return null;
};

const resolveFlatPrice = async ({
  baseAmount,
  price = baseAmount,
  errorMessage,
  productId,
  productType,
  couponCode,
  userId,
}: {
  baseAmount: number;
  price?: number;
  errorMessage: string;
  productId: string;
  productType: ProductType;
  couponCode?: string | null;
  userId?: string;
}): Promise<
  | {
      ok: true;
      data: ResolvedOrderAmount;
    }
  | { ok: false; error: string }
> => {
  const invalid = ensurePositivePrice(baseAmount, errorMessage);
  if (invalid) {
    return invalid;
  }

  if (!couponCode) {
    return { ok: true, data: { baseAmount, finalAmount: toPaise(price) } };
  }
  const { data: coupon, error } = await validateCouponForProductFromDB(
    couponCode,
    productId,
    productType,
    userId,
  );
  if (error || !coupon)
    return { ok: false, error: error || "Invalid coupon code" };
  if (price < coupon.minimumAmount) {
    return {
      ok: false,
      error: `Coupon requires a minimum order of ₹${coupon.minimumAmount}`,
    };
  }

  return {
    ok: true,
    data: {
      baseAmount,
      finalAmount: toPaise(priceAfterCoupon(price, coupon)),
      ...couponDiscountFields(coupon),
      appliedCoupon: coupon._id.toString(),
      couponCode: coupon.code,
      couponDescription: coupon.description,
      couponMinimumAmount: coupon.minimumAmount,
      couponExpiryDate: coupon.expiryDate?.toISOString(),
      ...(coupon.discountType === "FLAT"
        ? { couponDiscountAmount: coupon.discountAmount }
        : { couponDiscountPercentage: coupon.discountPercentage }),
    },
  };
};

const resolveOrderAmount = async ({
  productType,
  productId,
  couponCode,
  userId,
}: ResolveOrderAmountParams): Promise<
  | {
      ok: true;
      data: ResolvedOrderAmount;
    }
  | { ok: false; error: string }
> => {
  try {
    switch (PRODUCT_CATALOG[productType]?.pricing) {
      case "INTERVIEW_SHEET": {
        const { data: sheet, error } =
          await getInterviewSheetByIDFromDB(productId);
        if (error || !sheet) {
          return { ok: false, error: error || "Interview sheet not found" };
        }
        const breakdown = calculatePriceBreakdown(
          sheet as InterviewSheetForPricing,
        );
        return resolveFlatPrice({
          baseAmount: breakdown.originalPrice,
          price: breakdown.finalPrice,
          errorMessage: "Invalid sheet price",
          couponCode,
          productId,
          productType,
          userId,
        });
      }

      case "COURSE": {
        const { data: course, error } = await getACourseFromDBById(productId);
        if (error || !course) {
          return { ok: false, error: error || "Course not found" };
        }
        if (course.status !== COURSE_STATUS_PUBLISHED) {
          return { ok: false, error: "Course not found" };
        }
        if (!isPaidCourse(course)) {
          return { ok: false, error: "This course is free" };
        }
        return resolveFlatPrice({
          baseAmount: course.price,
          errorMessage: "Invalid course price",
          productId,
          productType,
          couponCode,
          userId,
        });
      }

      case "SUBSCRIPTION_PLAN": {
        const plan = await getSubscriptionPlanForSaleFromDB(
          productType,
          productId,
        );
        if (plan && !plan.sellable) {
          return {
            ok: false,
            error:
              "This plan is no longer on sale. Pick a plan on the pricing page.",
          };
        }

        return resolveFlatPrice({
          baseAmount: plan?.amountInr ?? 0,
          errorMessage: `Plan pricing not configured or inactive for ${productType} / ${productId}. Ask an admin to seed subscription plans.`,
          productId,
          productType,
          couponCode,
          userId,
        });
      }

      default:
        return { ok: false, error: "Unsupported product type" };
    }
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Failed to resolve order amount",
    };
  }
};

/**
 * Server-side price resolution for Cashfree orders. Never trust client-supplied amounts.
 * Course orders add the payment gateway fee on top of the price after the coupon; a ₹0 order stays ₹0.
 */
export const resolveAuthoritativeOrderAmount = async (
  params: ResolveOrderAmountParams,
): Promise<
  | {
      ok: true;
      data: ResolvedOrderAmount;
    }
  | { ok: false; error: string }
> => {
  const resolved = await resolveOrderAmount(params);
  if (
    !resolved.ok ||
    PRODUCT_CATALOG[params.productType]?.pricing !== "COURSE"
  ) {
    return resolved;
  }

  const gatewayFee = calculateGatewayFee(resolved.data.finalAmount);
  if (gatewayFee <= 0) {
    return resolved;
  }

  return {
    ok: true,
    data: {
      ...resolved.data,
      gatewayFee,
      finalAmount: toPaise(resolved.data.finalAmount + gatewayFee),
    },
  };
};
