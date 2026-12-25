import { expect as baseExpect, test as base } from "@playwright/test";

import {
  fullyOnboardedProductFieldsByApp,
  installOnboardingRedirectMocks,
} from "../fixtures/onboarding-redirect";
import {
  mockOwnership,
  mockPricingPlans,
  oneTimePlan,
} from "../fixtures/one-time-pricing";
import { expect, test } from "../fixtures/public.fixture";

/** Shape must satisfy `isSubscriptionPlanCatalogRow` or plans are dropped client-side. */
const mockDsaLifetimePlan = {
  productType: "DSA_YATRA",
  planKey: "lifetime",
  displayName: "Lifetime Access",
  description: "One-time payment for permanent access",
  amountInr: 499,
  originalAmountInr: 1999,
  currency: "INR",
  accessType: "ONE_TIME",
  durationMonths: 0,
  features: [
    "Complete DSA question bank",
    "Topic-wise practice sheets",
    "Progress tracking",
  ],
  isPopular: true,
  isActive: true,
  sortOrder: 1,
};

test.describe("DSA Yatra pricing page", () => {
  test("pricing page loads successfully", async ({ publicPage: page }) => {
    // Mock subscription plans API
    await page.route("**/api/proxy/subscription-plans**", (route) =>
      route.fulfill({
        status: 200,
        json: {
          status: true,
          data: [mockDsaLifetimePlan],
        },
      }),
    );

    const response = await page.goto("/pricing");
    expect(response?.status()).toBe(200);

    // Verify hero section
    await expect(
      page.getByRole("heading", { name: /one payment for/i }),
    ).toBeVisible();
  });

  test("pricing page displays plan cards from API", async ({
    publicPage: page,
  }) => {
    await page.route("**/api/proxy/subscription-plans**", (route) =>
      route.fulfill({
        status: 200,
        json: {
          status: true,
          data: [
            {
              ...mockDsaLifetimePlan,
              description: "One-time payment",
              features: ["Complete DSA question bank", "Lifetime access"],
            },
          ],
        },
      }),
    );

    await page.goto("/pricing");

    // Verify plan card content
    await expect(page.getByText("₹499")).toBeVisible();
    await expect(page.getByText("Complete DSA question bank")).toBeVisible();
  });

  test("pricing page shows error state on API failure", async ({
    publicPage: page,
  }) => {
    await page.route("**/api/proxy/subscription-plans**", (route) =>
      route.fulfill({
        status: 500,
        json: { status: false, message: "Internal server error" },
      }),
    );

    await page.goto("/pricing");

    // Should show error message
    await expect(page.getByText(/try again/i)).toBeVisible();
  });

  test("pricing page shows FAQ section", async ({ publicPage: page }) => {
    await page.route("**/api/proxy/subscription-plans**", (route) =>
      route.fulfill({
        status: 200,
        json: {
          status: true,
          data: [
            {
              ...mockDsaLifetimePlan,
              features: ["All content"],
            },
          ],
        },
      }),
    );

    await page.goto("/pricing");

    // Verify FAQ section exists
    await expect(
      page.getByRole("heading", { name: /frequently asked questions/i }),
    ).toBeVisible();
    await expect(page.getByText(/is this a one-time payment/i)).toBeVisible();
  });

  test("shows the plan as a one-time purchase with a Buy once button", async ({
    publicPage: page,
  }) => {
    await mockPricingPlans(page, [mockDsaLifetimePlan]);
    await page.goto("/pricing");

    const plans = page.getByTestId("one-time-pricing-plans");
    await expect(plans.getByText("one-time payment")).toBeVisible();
    await expect(
      plans.getByRole("button", { name: /buy once/i }),
    ).toBeVisible();
    await expect(plans.getByText(/subscribe/i)).toHaveCount(0);
    await expect(page.getByText(/cancel anytime/i)).toHaveCount(0);
  });

  test("sends a signed-out learner to login and back", async ({
    publicPage: page,
  }) => {
    await mockPricingPlans(page, [mockDsaLifetimePlan]);
    await page.goto("/pricing");

    await Promise.all([
      page.waitForURL(/\/login\?redirect=%2Fpricing/),
      page.getByRole("button", { name: /buy once/i }).click(),
    ]);
  });
});

base.describe("DSA Yatra pricing page (signed in)", () => {
  base.beforeEach(async ({ page }) => {
    await installOnboardingRedirectMocks(
      page,
      fullyOnboardedProductFieldsByApp.dsayatra,
    );
    await mockPricingPlans(page, [oneTimePlan("DSA_YATRA", "lifetime")]);
  });

  base("an owner sees that they own DSA Yatra", async ({ page }) => {
    await mockOwnership(page, true);

    await page.goto("/pricing");

    await baseExpect(page.getByTestId("one-time-pricing-owned")).toContainText(
      "You own DSA Yatra",
    );
    await baseExpect(
      page.getByRole("button", { name: /buy once/i }),
    ).toHaveCount(0);
  });

  base(
    "a learner who doesn't own it goes to checkout with lifetime",
    async ({ page }) => {
      await mockOwnership(page, false);
      await page.route("**/checkout?**", (route) =>
        route.fulfill({ contentType: "text/html", body: "<html></html>" }),
      );
      await page.goto("/pricing");

      await Promise.all([
        page.waitForURL(/\/checkout\?/),
        page.getByRole("button", { name: /buy once/i }).click(),
      ]);

      const checkout = new URL(page.url());
      baseExpect(checkout.searchParams.get("productType")).toBe("DSA_YATRA");
      baseExpect(checkout.searchParams.get("productId")).toBe("lifetime");
    },
  );
});
