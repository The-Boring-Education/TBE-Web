import { randomUUID } from "node:crypto";

import {
  cashfreeGateway,
  readSignedWebhook,
  signCashfreeWebhook,
} from "./cashfree";
import type { GatewayOutcome, PaymentGateway } from "./gateway";

type FakeOrder = { returnUrl: string; outcome: GatewayOutcome };

// Next dev bundles each API route separately. Keep the test provider's state
// across those bundles, not in the application's payment records.
const runtime = globalThis as typeof globalThis & {
  fakeGatewayOrders?: Map<string, FakeOrder>;
};

const apiOrigin = () => {
  const url = new URL(
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:3004",
  );
  if (
    url.protocol !== "http:" ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
  ) {
    throw new Error("Fake payments require a loopback API");
  }
  return url.origin;
};

const fakeSecret = () => {
  const secret = process.env.FAKE_GATEWAY_SECRET;
  if (!secret?.trim()) throw new Error("FAKE_GATEWAY_SECRET is required");
  return secret;
};

const fakeGateway = {
  name: "FAKE",
  async createCheckout({ orderId, returnUrl }) {
    fakeSecret();
    const url = new URL("/api/v1/payment/fake/checkout", apiOrigin());
    url.searchParams.set("order_id", orderId);
    runtime.fakeGatewayOrders ??= new Map();
    runtime.fakeGatewayOrders.set(orderId, { returnUrl, outcome: "PENDING" });
    return {
      ok: true,
      paymentSessionId: `fake_${orderId}`,
      paymentLink: url.href,
    };
  },
  async fetchOrderOutcome(orderId) {
    return runtime.fakeGatewayOrders?.get(orderId)?.outcome ?? "PENDING";
  },
  readWebhook(rawBody, headers) {
    return readSignedWebhook(rawBody, headers, fakeSecret());
  },
  hasOrder(orderId) {
    return runtime.fakeGatewayOrders?.has(orderId) ?? false;
  },
  async deliver(orderId, outcome) {
    const order = runtime.fakeGatewayOrders?.get(orderId);
    if (!order) throw new Error("Unknown fake checkout");
    const body = JSON.stringify({
      data: {
        order: { order_id: orderId },
        payment: { payment_status: outcome, cf_payment_id: randomUUID() },
      },
    });
    const timestamp = String(Date.now());
    const signature = signCashfreeWebhook(body, timestamp, fakeSecret());
    order.outcome = outcome;
    const response = await fetch(`${apiOrigin()}/api/v1/payment/webhook`, {
      method: "POST",
      redirect: "error",
      headers: {
        "content-type": "application/json",
        "x-webhook-timestamp": timestamp,
        "x-webhook-signature": signature,
      },
      body,
    });
    if (!response.ok)
      throw new Error(`Fake webhook failed: ${response.status}`);
    return new URL(order.returnUrl);
  },
} satisfies PaymentGateway & {
  hasOrder(orderId: string): boolean;
  deliver(orderId: string, outcome: "SUCCESS" | "FAILED"): Promise<URL>;
};

export const selectPaymentGateway = (): PaymentGateway | typeof fakeGateway => {
  if (process.env.PAYMENT_GATEWAY !== "fake") return cashfreeGateway;
  if (process.env.NODE_ENV === "production") {
    throw new Error("Fake payment gateway is forbidden in production");
  }
  return fakeGateway;
};
