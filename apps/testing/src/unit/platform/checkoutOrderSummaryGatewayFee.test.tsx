import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CheckoutOrderSummary } from "../../../../platform/src/checkout/CheckoutOrderSummary";
import { formatInr } from "../../../../platform/src/checkout/formatters";
import type { CheckoutQuote } from "../../../../platform/src/checkout/types";

const renderSummary = (quote: CheckoutQuote) =>
  render(
    <CheckoutOrderSummary
      isQuoting={false}
      quote={quote}
      quoteError={null}
      onRetry={() => {}}
    />,
  );

describe("formatInr", () => {
  it("shows whole rupees without decimals and paise with two", () => {
    expect(formatInr(500)).toBe("₹500");
    expect(formatInr(511.8)).toBe("₹511.80");
    expect(formatInr(0.24)).toBe("₹0.24");
  });
});

describe("CheckoutOrderSummary gateway fee", () => {
  it("shows the course price above the charges when there is no coupon", () => {
    renderSummary({ baseAmount: 500, finalAmount: 511.8, gatewayFee: 11.8 });

    expect(screen.getByText("Course price")).toBeInTheDocument();
    expect(screen.getByText("₹500")).toBeInTheDocument();
    expect(screen.getByText("₹11.80")).toBeInTheDocument();
    expect(screen.getByText("₹511.80")).toBeInTheDocument();
  });

  it("shows the saving instead of the course price when a coupon applies", () => {
    renderSummary({ baseAmount: 500, finalAmount: 10.24, gatewayFee: 0.24 });

    expect(screen.queryByText("Course price")).not.toBeInTheDocument();
    expect(screen.getByText("You save")).toBeInTheDocument();
    expect(screen.getByText("₹490")).toBeInTheDocument();
    expect(screen.getByText("₹10.24")).toBeInTheDocument();
  });

  it("shows no charges or course price row without a fee", () => {
    renderSummary({ baseAmount: 1399, finalAmount: 1399 });

    expect(screen.queryByText("Course price")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Payment gateway charges (incl. GST)"),
    ).not.toBeInTheDocument();
  });
});
