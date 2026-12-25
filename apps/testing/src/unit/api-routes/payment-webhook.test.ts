import type { NextApiRequest, NextApiResponse } from "next";
import { createMocks } from "node-mocks-http";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockReadWebhook = vi.fn();
const mockSettleOrder = vi.fn();

vi.mock("raw-body", () => ({
  default: vi.fn(async () => Buffer.from('{"raw":true}')),
}));
vi.mock("../../../../api/src/middleware/requestLogger", () => ({
  withApiHandler: (handler: unknown) => handler,
}));
vi.mock("../../../../api/src/lib/services/payment", () => ({
  selectPaymentGateway: () => ({
    readWebhook: (...args: unknown[]) => mockReadWebhook(...args),
  }),
  settleOrder: (...args: unknown[]) => mockSettleOrder(...args),
}));

import handler from "../../../../api/src/pages/api/v1/payment/webhook";

const deliver = async (method = "POST") => {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method: method as "POST",
    headers: { "x-webhook-signature": "sig", "x-webhook-timestamp": "1" },
  });
  await handler(req, res);
  return res;
};

describe("POST /api/v1/payment/webhook", () => {
  beforeEach(() => {
    mockReadWebhook.mockReset();
    mockSettleOrder.mockReset();
  });

  it("only accepts POST", async () => {
    expect((await deliver("GET"))._getStatusCode()).toBe(405);
  });

  it("verifies the exact raw body Cashfree sent", async () => {
    mockReadWebhook.mockReturnValue({ kind: "ignored" });
    await deliver();

    expect(mockReadWebhook).toHaveBeenCalledWith(
      '{"raw":true}',
      expect.objectContaining({ "x-webhook-signature": "sig" }),
    );
  });

  it.each([
    [{ kind: "unauthorized", message: "bad signature" }, 401],
    [{ kind: "malformed", message: "bad json" }, 400],
    [{ kind: "ignored" }, 200],
  ])(
    "answers %o with HTTP %i without touching orders",
    async (result, status) => {
      mockReadWebhook.mockReturnValue(result);
      const res = await deliver();

      expect(res._getStatusCode()).toBe(status);
      expect(mockSettleOrder).not.toHaveBeenCalled();
    },
  );

  it("settles the order a payment event refers to", async () => {
    const event = { orderId: "order_1", outcome: "SUCCESS" };
    mockReadWebhook.mockReturnValue({ kind: "payment", event });
    mockSettleOrder.mockResolvedValue({
      kind: "settled",
      payment: { status: "SUCCESS" },
      transitioned: true,
    });

    const res = await deliver();

    expect(mockSettleOrder).toHaveBeenCalledWith(event);
    expect(res._getStatusCode()).toBe(200);
  });

  it.each([
    [{ kind: "not_found" }, 404],
    [{ kind: "error", message: "db down" }, 500],
  ])(
    "asks Cashfree to retry when settlement returns %o",
    async (settled, status) => {
      mockReadWebhook.mockReturnValue({
        kind: "payment",
        event: { orderId: "order_1", outcome: "SUCCESS" },
      });
      mockSettleOrder.mockResolvedValue(settled);

      expect((await deliver())._getStatusCode()).toBe(status);
    },
  );
});
