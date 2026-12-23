import { render, screen } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { expect, it, vi } from "vitest";

import CheckoutPage from "../../../../platform/src/pages/checkout";

const next = "/shiksha/react/learn?chapter=hooks";

vi.mock("next/router", () => ({
  useRouter: () => ({
    isReady: true,
    query: { productType: "SHIKSHA", productId: "react", next },
  }),
}));
vi.mock("@tbe/hooks", () => ({
  useUser: () => ({ user: { id: "learner" } }),
  useCashfreePayment: () => ({ isCashfreeLoaded: false }),
}));
vi.mock("@tbe/components", () => ({
  Text: ({ children }: PropsWithChildren) => <span>{children}</span>,
  Button: ({ text }: { text: string }) => <span>{text}</span>,
}));
vi.mock("../../../../platform/src/checkout/useCheckoutPricing", () => ({
  useCheckoutPricing: () => ({ alreadyOwned: true, otherPricingBanners: [] }),
}));

it("returns an existing owner to their step instead of asking for payment", () => {
  render(<CheckoutPage />);
  expect(screen.getByText("You already have this course")).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Continue learning" }),
  ).toHaveAttribute("href", next);
});
