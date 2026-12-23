import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CheckoutDiscountSection } from "../../../../platform/src/checkout/CheckoutDiscountSection";
import { CheckoutOrderSummary } from "../../../../platform/src/checkout/CheckoutOrderSummary";

vi.mock("@tbe/components", () => ({ Text: "span", Button: "button" }));

describe("Checkout coupon", () => {
  it("shows the flat discount and final price", () => {
    const quote = {
      couponCode: "SAVE",
      discountType: "FLAT",
      discountAmount: 100,
      baseAmount: 199,
      finalAmount: 99,
    } as const;
    render(
      <>
        <CheckoutDiscountSection
          couponDraft="SAVE"
          onCouponDraftChange={vi.fn()}
          onApply={vi.fn()}
          onRemove={vi.fn()}
          hasCouponInUrl
          quote={quote}
          couponApplyError={null}
          activeBannerMatch={null}
          otherPricingBanners={[]}
          bannersError={false}
          onUseOffer={vi.fn()}
        />
        <CheckoutOrderSummary
          isQuoting={false}
          quote={quote}
          quoteError={null}
          onRetry={vi.fn()}
        />
      </>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("₹100 off");
    expect(screen.getByText("₹99")).toBeVisible();
  });
});
