import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockLogger } = vi.hoisted(() => ({
  mockLogger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

vi.mock("@tbe/constants", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tbe/constants")>();
  return {
    ...actual,
    getCashfreePgBaseUrl: () => "https://api.cashfree.com/pg",
    getCashfreeMode: () => "production" as const,
    paymentConfig: {
      ...actual.paymentConfig,
      CASHFREE_CLIENT_ID: "live_app_1234567890",
      CASHFREE_SECRET_KEY: "cfsk_ma_prod_super_secret",
      CASHFREE_BASE_URL: "https://api.cashfree.com/pg",
    },
  };
});

vi.mock("../../../../api/src/lib/utils/logger", () => ({
  logger: mockLogger,
}));

import { cashfreeGateway } from "../../../../api/src/lib/services/payment/cashfree";

describe("Cashfree checkout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({
          message:
            "transactions are not enabled for your payment gateway account",
          code: "request_failed",
          type: "invalid_request_error",
        }),
      }),
    );
  });

  it("surfaces the gateway's reason and logs diagnostics without credentials", async () => {
    const result = await cashfreeGateway.createCheckout({
      orderId: "order_test_1",
      amount: 1399,
      customer: { id: "user_abc", name: "Test User", email: "t@example.com" },
      returnUrl: "https://www.theboringeducation.com/payment/status",
    });

    expect(result).toEqual({
      ok: false,
      message:
        "Failed to create order with payment gateway: transactions are not enabled for your payment gateway account",
    });
    expect(mockLogger.warn).toHaveBeenCalledWith(
      "Cashfree create order rejected",
      expect.objectContaining({
        mode: "production",
        clientIdSuffix: "…7890",
        orderId: "order_test_1",
        httpStatus: 400,
        gatewayCode: "request_failed",
      }),
    );

    const logged = JSON.stringify([
      ...mockLogger.info.mock.calls,
      ...mockLogger.warn.mock.calls,
      ...mockLogger.error.mock.calls,
    ]);
    expect(logged).not.toContain("super_secret");
    expect(logged).not.toContain("live_app_1234567890");
  });
});
