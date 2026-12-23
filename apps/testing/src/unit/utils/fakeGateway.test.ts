// @vitest-environment node
import {
  cashfreeGateway,
  signCashfreeWebhook,
} from "@api/lib/services/payment/cashfree";
import { selectPaymentGateway } from "@api/lib/services/payment/selectGateway";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("payment gateway selection", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([undefined, "cashfree", "FAKE", "other"])(
    "uses Cashfree for %s",
    (value) => {
      vi.stubEnv("PAYMENT_GATEWAY", value);
      expect(selectPaymentGateway()).toBe(cashfreeGateway);
    },
  );

  it.each(["development", "test"])("allows the explicit fake in %s", (env) => {
    vi.stubEnv("NODE_ENV", env);
    vi.stubEnv("PAYMENT_GATEWAY", "fake");
    expect(selectPaymentGateway().name).toBe("FAKE");
  });

  it.each([
    [undefined, undefined],
    ["development", "preview"],
    ["test", "development"],
    ["production", "production"],
  ])("refuses production even with APP_ENV=%s VERCEL_ENV=%s", (app, vercel) => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_ENV", app);
    vi.stubEnv("VERCEL_ENV", vercel);
    vi.stubEnv("PAYMENT_GATEWAY", "fake");
    expect(() => selectPaymentGateway()).toThrow(/production/);
  });

  it("requires a test-only signing key and authenticates the exact raw payload", () => {
    vi.stubEnv("PAYMENT_GATEWAY", "fake");
    vi.stubEnv("FAKE_GATEWAY_SECRET", undefined);
    const gateway = selectPaymentGateway();
    const body = JSON.stringify({
      data: {
        order: { order_id: "test" },
        payment: { payment_status: "SUCCESS" },
      },
    });
    const signature = signCashfreeWebhook(body, "123", "test-only");
    const headers = {
      "x-webhook-timestamp": "123",
      "x-webhook-signature": signature,
    };
    expect(() => gateway.readWebhook(body, headers)).toThrow(
      /FAKE_GATEWAY_SECRET/,
    );
    vi.stubEnv("FAKE_GATEWAY_SECRET", "test-only");
    expect(gateway.readWebhook(body, headers)).toEqual({
      kind: "payment",
      event: { orderId: "test", outcome: "SUCCESS" },
    });
    expect(gateway.readWebhook(`${body} `, headers).kind).toBe("unauthorized");
    expect(
      gateway.readWebhook(body, {
        ...headers,
        "x-webhook-signature": signature.slice(1) + "!",
      }).kind,
    ).toBe("unauthorized");
  });
});
