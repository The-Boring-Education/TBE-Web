import { render, screen } from "@testing-library/react";
import type { PropsWithChildren, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import PaymentStatusPage from "../../../../platform/src/pages/payment/status";

vi.mock("next/router", () => ({
  useRouter: () => ({
    isReady: true,
    query: { order_id: "order_1", next: "/shiksha/react-basics/learn" },
    push: vi.fn(),
  }),
}));

vi.mock("next/head", () => ({ default: () => null }));
vi.mock("next/link", () => ({
  default: ({ href, children }: PropsWithChildren<{ href: string }>) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock("lottie-react", () => ({ default: () => null }));

vi.mock("@tbe/components", async () => ({
  Text: (
    await import("../../../../../packages/components/src/common/Typography/Text")
  ).default,
  Button: ({ text }: { text?: ReactNode }) => (
    <button type="button">{text}</button>
  ),
  LoadingSpinner: () => null,
}));

vi.mock("@tbe/auth", () => ({ getAccessToken: () => "token" }));
vi.mock("@tbe/hooks", () => ({
  useUser: () => ({ user: { id: "u1" }, loading: false }),
}));
vi.mock("@tbe/utils", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  sendRequest: vi.fn(async () => ({
    status: true,
    data: {
      orderId: "order_1",
      paymentStatus: "SUCCESS",
      productType: "SHIKSHA",
      productId: "c1",
    },
  })),
}));

describe("payment status page", () => {
  it("announces the redirect countdown to screen readers", async () => {
    render(<PaymentStatusPage />);

    const countdown = await screen.findByText(
      /Opening automatically in/,
      {},
      {
        timeout: 2000,
      },
    );
    expect(countdown).toHaveAttribute("aria-live", "polite");
    expect(screen.getByText("Payment confirmed")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Start learning" }),
    ).toHaveAttribute("href", "/shiksha/react-basics/learn");
  });
});
