import { PRODUCT_CATALOG } from "@tbe/constants";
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
import type { CouponModel, InterviewSheetModel } from "@/lib/interfaces";

type InterviewSheetForPricing = Parameters<typeof calculatePriceBreakdown>[0];

export interface ResolveOrderAmountParams {
  productType: ProductType;
  productId: string;
  couponCode?: string | null;
  userId?: string;
}

export interface ResolvedOrderAmount {
  baseAmount: number;
  finalAmount: number;
  appliedCoupon?: string;
  couponCode?: string;
  /** Present when a valid coupon was applied (for checkout UI). */
  couponDescription?: string;
  couponDiscountPercentage?: number;
  couponMinimumAmount?: number;
  /** Payment gateway charges (incl. GST) already included in `finalAmount`. Course orders only. */
  gatewayFee?: number;
}

const toCouponModel = (doc: CouponModel): CouponModel => {
  const o =
    typeof (doc as { toObject?: (opts?: object) => CouponModel }).toObject ===
    "function"
      ? (doc as { toObject: (opts?: object) => CouponModel }).toObject({
          virtuals: true,
        })
      : doc;
  return { ...o, isValid: true } as CouponModel;
};

const applyCouponToFlatPrice = (
  baseAmount: number,
  productId: string,
  coupon: CouponModel,
): number => {
  const applicable =
    !coupon.applicableProducts?.length ||
    coupon.applicableProducts.includes(productId);
  if (!applicable || baseAmount < (coupon.minimumAmount ?? 0)) {
    return baseAmount;
  }
  const discount = (baseAmount * (coupon.discountPercentage ?? 0)) / 100;
  return baseAmount - discount;
};

type CouponResolution = {
  coupon?: CouponModel;
  appliedCoupon?: string;
  couponCode?: string;
};

const resolveCoupon = async ({
  couponCode,
  productId,
  productType,
  userId,
}: {
  couponCode?: string | null;
  productId: string;
  productType: ProductType;
  userId?: string;
}): Promise<
  { ok: true; data: CouponResolution } | { ok: false; error: string }
> => {
  if (!couponCode) {
    return { ok: true, data: {} };
  }

  const { data: coupon, error } = await validateCouponForProductFromDB(
    couponCode,
    productId,
    productType,
    userId,
  );

  if (error || !coupon) {
    return { ok: false, error: error || "Invalid coupon" };
  }

  const couponModel = toCouponModel(coupon as CouponModel);
  return {
    ok: true,
    data: {
      coupon: couponModel,
      appliedCoupon: coupon._id.toString(),
      couponCode: coupon.code,
    },
  };
};

/** Gateways take INR with at most two decimals; float math can produce 334.33000000000004. */
const toPaise = (amount: number): number =>
  Math.max(0, Math.round(amount * 100) / 100);

const buildResolvedAmount = (
  baseAmount: number,
  finalAmount: number,
  coupon?: CouponResolution,
): ResolvedOrderAmount => ({
  baseAmount,
  finalAmount: toPaise(finalAmount),
  ...(coupon?.appliedCoupon ? { appliedCoupon: coupon.appliedCoupon } : {}),
  ...(coupon?.couponCode ? { couponCode: coupon.couponCode } : {}),
  ...(coupon?.coupon
    ? {
        couponDescription: coupon.coupon.description,
        couponDiscountPercentage: coupon.coupon.discountPercentage,
        couponMinimumAmount: coupon.coupon.minimumAmount,
      }
    : {}),
});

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
  errorMessage,
  productId,
  productType,
  couponCode,
  userId,
}: {
  baseAmount: number;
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

  const couponResult = await resolveCoupon({
    couponCode,
    productId,
    productType,
    userId,
  });

  if (!couponResult.ok) {
    return { ok: false, error: couponResult.error };
  }

  const finalAmount = couponResult.data.coupon
    ? applyCouponToFlatPrice(baseAmount, productId, couponResult.data.coupon)
    : baseAmount;

  return {
    ok: true,
    data: buildResolvedAmount(baseAmount, finalAmount, couponResult.data),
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
        const sheetModel = sheet as unknown as InterviewSheetModel;
        const baseAmount = sheetModel.price ?? 0;
        const invalid = ensurePositivePrice(baseAmount, "Invalid sheet price");
        if (invalid) {
          return invalid;
        }

        const couponResult = await resolveCoupon({
          couponCode,
          productId,
          productType,
          userId,
        });

        if (!couponResult.ok) {
          return { ok: false, error: couponResult.error };
        }

        const breakdown = calculatePriceBreakdown(
          sheetModel as unknown as InterviewSheetForPricing,
          couponResult.data.coupon,
        );

        return {
          ok: true,
          data: buildResolvedAmount(
            baseAmount,
            breakdown.finalPrice,
            couponResult.data,
          ),
        };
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
