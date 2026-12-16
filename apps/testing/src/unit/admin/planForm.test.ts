import {
  EMPTY_PLAN_FORM,
  formToPayload,
  type PlanFormData,
  validatePlanForm,
} from "@admin/components/pricing/planForm";
import { describe, expect, it } from "vitest";

const form = (overrides: Partial<PlanFormData> = {}): PlanFormData => ({
  ...EMPTY_PLAN_FORM,
  productType: "ONCAMPUS",
  planKey: "oncampus",
  amountInr: "1199",
  originalAmountInr: "4788",
  ...overrides,
});

describe("admin plan form", () => {
  it("accepts a one-time plan", () => {
    expect(validatePlanForm(form())).toBeNull();
  });

  it("accepts a crossed-out price of 0 or equal to the price", () => {
    expect(validatePlanForm(form({ originalAmountInr: "0" }))).toBeNull();
    expect(validatePlanForm(form({ originalAmountInr: "1199" }))).toBeNull();
  });

  it.each([
    [{ productType: "" }, "Pick a product"],
    [{ planKey: "On Campus" }, "lowercase slug"],
    [{ planKey: "one_time" }, "lowercase slug"],
    [{ planKey: "" }, "lowercase slug"],
    [{ amountInr: "0" }, "Price must be above 0"],
    [{ amountInr: "" }, "Price must be above 0"],
    [{ originalAmountInr: "999" }, "Crossed-out price"],
    [{ accessType: "SUBSCRIPTION" as const, durationMonths: "0" }, "1 month"],
    [{ sortOrder: "1.5" }, "whole number"],
  ])("rejects %o", (overrides, message) => {
    expect(validatePlanForm(form(overrides))).toContain(message);
  });

  it("builds the API payload: trimmed text, numbers, one feature per line", () => {
    expect(
      formToPayload(
        form({
          displayName: "  Lifetime  ",
          features: "All sheets\n\n  Mock interviews  ",
          durationMonths: "6",
          sortOrder: "2",
        }),
      ),
    ).toEqual({
      productType: "ONCAMPUS",
      planKey: "oncampus",
      displayName: "Lifetime",
      description: "",
      amountInr: 1199,
      originalAmountInr: 4788,
      accessType: "ONE_TIME",
      durationMonths: 0,
      features: ["All sheets", "Mock interviews"],
      isPopular: false,
      isActive: true,
      sortOrder: 2,
    });
  });

  it("keeps the duration of a time-limited plan", () => {
    expect(
      formToPayload(
        form({
          productType: "PREPYATRA",
          planKey: "3months",
          accessType: "SUBSCRIPTION",
          durationMonths: "3",
        }),
      ).durationMonths,
    ).toBe(3);
  });
});
