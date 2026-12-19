import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGetInterviewSheetByIDFromDB = vi.fn();
const mockGetACourseFromDBById = vi.fn();
const mockGetSubscriptionPlanForSaleFromDB = vi.fn();
const mockValidateCouponForProductFromDB = vi.fn();

vi.mock("../../../../api/src/lib/database", () => ({
  getInterviewSheetByIDFromDB: (...args: unknown[]) =>
    mockGetInterviewSheetByIDFromDB(...args),
  getACourseFromDBById: (...args: unknown[]) =>
    mockGetACourseFromDBById(...args),
  getSubscriptionPlanForSaleFromDB: (...args: unknown[]) =>
    mockGetSubscriptionPlanForSaleFromDB(...args),
  validateCouponForProductFromDB: (...args: unknown[]) =>
    mockValidateCouponForProductFromDB(...args),
}));

import { resolveAuthoritativeOrderAmount } from "../../../../api/src/lib/services/payment/resolveOrderAmount";

describe("resolveAuthoritativeOrderAmount guardrails", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects interview sheets without a valid price", async () => {
    mockGetInterviewSheetByIDFromDB.mockResolvedValue({
      data: { price: 0, discountPercentage: 0 },
    });

    const result = await resolveAuthoritativeOrderAmount({
      productType: "INTERVIEW_SHEET",
      productId: "sheet_1",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("Invalid sheet price");
    }
  });

  it("rejects courses without a valid price", async () => {
    mockGetACourseFromDBById.mockResolvedValue({
      data: { price: 0, status: "PUBLISHED" },
    });

    const result = await resolveAuthoritativeOrderAmount({
      productType: "SHIKSHA",
      productId: "course_1",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("This course is free");
    }
  });

  it.each([
    "PREPYATRA",
    "DSA_YATRA",
    "ONCAMPUS",
    "PROJECTS",
    "WEBINAR",
    "GENERAL",
  ] as const)("requires plan pricing for %s", async (productType) => {
    mockGetSubscriptionPlanForSaleFromDB.mockResolvedValue(null);

    const result = await resolveAuthoritativeOrderAmount({
      productType,
      productId: "plan_1",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("Plan pricing not configured");
      expect(result.error).toContain(productType);
    }
  });

  it("refuses a plan its product no longer sells", async () => {
    mockGetSubscriptionPlanForSaleFromDB.mockResolvedValue({
      amountInr: 499,
      sellable: false,
    });

    const result = await resolveAuthoritativeOrderAmount({
      productType: "ONCAMPUS",
      productId: "3months",
    });

    expect(result).toEqual({
      ok: false,
      error: "This plan is no longer on sale. Pick a plan on the pricing page.",
    });
  });

  it("returns coupon marketing fields on subscription quote when coupon applies", async () => {
    mockGetSubscriptionPlanForSaleFromDB.mockResolvedValue({
      amountInr: 1000,
      sellable: true,
    });
    mockValidateCouponForProductFromDB.mockResolvedValue({
      data: {
        _id: { toString: () => "coupon_id" },
        code: "LAUNCH20",
        description: "Launch week — 20% off",
        discountPercentage: 20,
        minimumAmount: 500,
        applicableProducts: ["lifetime"],
      },
    });

    const result = await resolveAuthoritativeOrderAmount({
      productType: "DSA_YATRA",
      productId: "lifetime",
      couponCode: "LAUNCH20",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.couponCode).toBe("LAUNCH20");
      expect(result.data.couponDescription).toBe("Launch week — 20% off");
      expect(result.data.couponDiscountPercentage).toBe(20);
      expect(result.data.couponMinimumAmount).toBe(500);
    }
  });

  describe("payment gateway fee", () => {
    const percentCoupon = (discountPercentage: number) => ({
      data: {
        _id: { toString: () => "coupon_id" },
        code: "LAUNCH",
        description: "Launch offer",
        discountPercentage,
        minimumAmount: 0,
      },
    });

    it("adds the fee to a course order after the coupon", async () => {
      mockGetACourseFromDBById.mockResolvedValue({
        data: { price: 500, status: "PUBLISHED" },
      });
      mockValidateCouponForProductFromDB.mockResolvedValue(percentCoupon(98));

      const result = await resolveAuthoritativeOrderAmount({
        productType: "SHIKSHA",
        productId: "course_1",
        couponCode: "LAUNCH",
      });

      expect(result).toMatchObject({
        ok: true,
        data: { baseAmount: 500, gatewayFee: 0.24, finalAmount: 10.24 },
      });
    });

    it("keeps a 100%-off course order at ₹0 with no fee", async () => {
      mockGetACourseFromDBById.mockResolvedValue({
        data: { price: 500, status: "PUBLISHED" },
      });
      mockValidateCouponForProductFromDB.mockResolvedValue(percentCoupon(100));

      const result = await resolveAuthoritativeOrderAmount({
        productType: "SHIKSHA",
        productId: "course_1",
        couponCode: "LAUNCH",
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.finalAmount).toBe(0);
        expect(result.data.gatewayFee).toBeUndefined();
      }
    });

    it("adds no fee to a plan-priced order", async () => {
      mockGetSubscriptionPlanForSaleFromDB.mockResolvedValue({
        amountInr: 1399,
        sellable: true,
      });

      const result = await resolveAuthoritativeOrderAmount({
        productType: "DSA_YATRA",
        productId: "lifetime",
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.finalAmount).toBe(1399);
        expect(result.data.gatewayFee).toBeUndefined();
      }
    });
  });
});
