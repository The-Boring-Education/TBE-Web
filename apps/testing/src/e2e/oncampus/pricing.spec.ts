import { expect, test as base } from "@playwright/test";

import {
  fullyOnboardedProductFieldsByApp,
  installOnboardingRedirectMocks,
} from "../fixtures/onboarding-redirect";
import {
  mockOwnership,
  mockPricingPlans,
  oneTimePlan,
} from "../fixtures/one-time-pricing";
import { test } from "../fixtures/public.fixture";

const onCampusPlan = oneTimePlan("ONCAMPUS", "oncampus");

test.describe("On Campus pricing page", () => {
  test("shows one plan as a one-time purchase", async ({
    publicPage: page,
  }) => {
    await mockPricingPlans(page, [onCampusPlan]);

    const response = await page.goto("/pricing");
    expect(response?.status()).toBe(200);

    const plans = page.getByTestId("one-time-pricing-plans");
    await expect(plans).toBeVisible();
    await expect(plans.getByRole("button")).toHaveCount(1);
    await expect(plans.getByText("one-time payment")).toBeVisible();
    await expect(page.getByText("₹499")).toBeVisible();
    await expect(page.getByRole("button", { name: /buy once/i })).toBeVisible();
    await expect(plans.getByText(/subscribe/i)).toHaveCount(0);
    await expect(page.getByText(/cancel anytime/i)).toHaveCount(0);
    await expect(page.getByText(/is this a one-time payment/i)).toBeVisible();
  });

  test("sends a signed-out learner to login and back", async ({
    publicPage: page,
  }) => {
    await mockPricingPlans(page, [onCampusPlan]);
    await page.goto("/pricing");

    await Promise.all([
      page.waitForURL(/\/login\?redirect=%2Fpricing/),
      page.getByRole("button", { name: /buy once/i }).click(),
    ]);
  });
});

base.describe("On Campus pricing page (signed in)", () => {
  base.beforeEach(async ({ page }) => {
    await installOnboardingRedirectMocks(
      page,
      fullyOnboardedProductFieldsByApp.oncampus,
    );
    await mockPricingPlans(page, [onCampusPlan]);
  });

  base("an owner sees that they own On Campus", async ({ page }) => {
    await mockOwnership(page, true);

    await page.goto("/pricing");

    await expect(page.getByTestId("one-time-pricing-owned")).toContainText(
      "You own On Campus",
    );
    await expect(
      page.getByRole("link", { name: /go to dashboard/i }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /buy once/i })).toHaveCount(
      0,
    );
  });

  base(
    "a learner who doesn't own it goes to checkout with oncampus",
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
      expect(checkout.searchParams.get("productType")).toBe("ONCAMPUS");
      expect(checkout.searchParams.get("productId")).toBe("oncampus");
    },
  );
});
