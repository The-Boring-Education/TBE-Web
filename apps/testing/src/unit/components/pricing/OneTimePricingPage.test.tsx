import { routes } from "@tbe/constants";
import { fireEvent, render, screen } from "@testing-library/react";
import { Star } from "lucide-react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  useUser: vi.fn(),
  usePaymentStatus: vi.fn(),
  useQuery: vi.fn(),
}));

vi.mock("next/router", () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));

vi.mock("next/head", () => ({ default: () => null }));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("framer-motion", async () => {
  const { createElement } = await import("react");
  const motionProps = new Set([
    "initial",
    "animate",
    "exit",
    "transition",
    "whileInView",
    "whileHover",
    "whileTap",
    "viewport",
  ]);
  const motion = new Proxy(
    {},
    {
      get:
        (_target, tag: string) =>
        ({ children, ...props }: Record<string, unknown>) =>
          createElement(
            tag,
            Object.fromEntries(
              Object.entries(props).filter(([key]) => !motionProps.has(key)),
            ),
            children as ReactNode,
          ),
    },
  );
  return {
    motion,
    AnimatePresence: ({ children }: { children: ReactNode }) => children,
  };
});

vi.mock("@tbe/hooks", () => ({
  useUser: () => mocks.useUser(),
  usePaymentStatus: (props: unknown) => mocks.usePaymentStatus(props),
}));

vi.mock("@tbe/query", () => ({
  useQuery: (options: unknown) => mocks.useQuery(options),
  queryKeys: {
    payment: {
      plans: (productType: string) => ["payment", "plans", productType],
    },
  },
  CACHE_TIMES: { STANDARD: {} },
}));

vi.mock("@tbe/utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tbe/utils")>()),
  getPlatformCheckoutOrigin: () => "https://platform.test",
}));

import { OneTimePricingPage } from "../../../../../../packages/components/src/common/pricing/OneTimePricingPage";

const lifetimePlan = {
  productType: "DSA_YATRA",
  planKey: "lifetime",
  displayName: "Lifetime Access",
  description: "",
  amountInr: 499,
  originalAmountInr: 1999,
  currency: "INR",
  accessType: "ONE_TIME",
  durationMonths: 0,
  features: ["Complete DSA question bank"],
  isPopular: true,
  isActive: true,
  sortOrder: 1,
};

const renderPage = () =>
  render(
    <OneTimePricingPage
      productType="DSA_YATRA"
      productName="DSA Yatra"
      accessPlanKey="lifetime"
      dashboardHref={routes.dsayatra.dashboard}
      seo={{ title: "Pricing", description: "Pay once" }}
      hero={{ badge: "PRICING", title: "Invest once", subtitle: "Lifetime" }}
      stats={[{ icon: Star, value: "400+", label: "Problems" }]}
      highlight={{ icon: Star, title: "Free tier", body: "Some free" }}
      faqItems={[]}
      trustSignals={[{ icon: Star, text: "Lifetime Access Guarantee" }]}
    />,
  );

const originalLocation = window.location;

describe("OneTimePricingPage", () => {
  beforeEach(() => {
    mocks.useUser.mockReturnValue({ user: null });
    mocks.usePaymentStatus.mockReturnValue({
      isPurchased: null,
      isLoading: false,
    });
    mocks.useQuery.mockReturnValue({
      data: [lifetimePlan],
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        href: "http://localhost/pricing",
        origin: "http://localhost",
        pathname: "/pricing",
        search: "",
      },
    });
  });

  afterEach(() => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
  });

  it("shows the plan as a one-time purchase with no subscription wording", () => {
    const { container } = renderPage();

    expect(screen.getByTestId("one-time-pricing-plans")).toBeVisible();
    expect(screen.getByText("one-time payment")).toBeVisible();
    expect(screen.getByRole("button", { name: /buy once/i })).toBeVisible();
    expect(container.textContent).not.toMatch(
      /subscribe|cancel anytime|per month/i,
    );
  });

  it("sends signed-out learners to login and back", () => {
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: /buy once/i }));

    expect(window.location.href).toBe(
      `${routes.login}?redirect=${encodeURIComponent("/pricing")}`,
    );
  });

  it("sends signed-in learners to Platform checkout with the plan key", () => {
    mocks.useUser.mockReturnValue({ user: { id: "learner-1" } });
    mocks.usePaymentStatus.mockReturnValue({
      isPurchased: false,
      isLoading: false,
    });
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: /buy once/i }));

    const checkout = new URL(window.location.href);
    expect(checkout.origin).toBe("https://platform.test");
    expect(checkout.searchParams.get("productType")).toBe("DSA_YATRA");
    expect(checkout.searchParams.get("productId")).toBe("lifetime");
    expect(checkout.searchParams.get("next")).toBe(
      `http://localhost${routes.dsayatra.dashboard}`,
    );
    expect(mocks.usePaymentStatus).toHaveBeenCalledWith({
      userId: "learner-1",
      productId: "lifetime",
      productType: "DSA_YATRA",
      isPremium: true,
    });
  });

  it("shows owners that they own the product instead of the buy button", () => {
    mocks.useUser.mockReturnValue({ user: { id: "learner-1" } });
    mocks.usePaymentStatus.mockReturnValue({
      isPurchased: true,
      isLoading: false,
    });
    renderPage();

    expect(screen.getByTestId("one-time-pricing-owned")).toHaveTextContent(
      "You own DSA Yatra",
    );
    expect(
      screen.getByRole("link", { name: /go to dashboard/i }),
    ).toHaveAttribute("href", routes.dsayatra.dashboard);
    expect(screen.queryByRole("button", { name: /buy once/i })).toBeNull();
  });

  it("offers a retry when plans fail to load", () => {
    const refetch = vi.fn();
    mocks.useQuery.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error("Failed to load pricing plans"),
      refetch,
    });
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: /try again/i }));

    expect(screen.getByText("Failed to load pricing plans")).toBeVisible();
    expect(refetch).toHaveBeenCalled();
  });
});
