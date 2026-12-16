import type { Page } from "@playwright/test";

/** Shape must satisfy `isSubscriptionPlanCatalogRow` or plans are dropped client-side. */
export const oneTimePlan = (productType: string, planKey: string) => ({
  productType,
  planKey,
  displayName: "Lifetime Access",
  description: "",
  amountInr: 499,
  originalAmountInr: 1999,
  currency: "INR",
  accessType: "ONE_TIME",
  durationMonths: 0,
  features: ["Everything in the product", "All future updates"],
  isPopular: true,
  isActive: true,
  sortOrder: 1,
});

export async function mockPricingPlans(page: Page, plans: unknown[]) {
  await page.route("**/api/proxy/subscription-plans**", (route) =>
    route.fulfill({ status: 200, json: { status: true, data: plans } }),
  );
}

export async function mockOwnership(page: Page, purchased: boolean) {
  await page.route("**/api/proxy/payment/checkstatus**", (route) =>
    route.fulfill({
      status: 200,
      json: { status: purchased, data: { purchased } },
    }),
  );
}
