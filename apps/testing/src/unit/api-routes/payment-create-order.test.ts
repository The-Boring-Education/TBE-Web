import type { NextApiRequest, NextApiResponse } from "next";
import { createMocks } from "node-mocks-http";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockStartCheckout = vi.fn();

vi.mock("../../../../api/src/middleware/requestLogger", () => ({
  withApiHandler: (handler: unknown) => handler,
}));
vi.mock("../../../../api/src/lib/utils/rateLimit", () => ({
  rateLimit: () => true,
}));
vi.mock("../../../../api/src/lib/services/payment", () => ({
  startCheckout: (...args: unknown[]) => mockStartCheckout(...args),
}));

import handler from "../../../../api/src/pages/api/v1/payment/create-order";
import { bearerFor } from "../../test-utils/auth-token";

const USER = "507f1f77bcf86cd799439011";

const post = (body: Record<string, unknown>, authorization?: string) => {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method: "POST",
    headers: authorization ? { authorization } : {},
    body,
  });
  return { req, res };
};

const validBody = {
  userId: USER,
  productType: "INTERVIEW_SHEET",
  productId: "sheet_1",
  customerName: "Priya",
  customerEmail: "priya@example.com",
};

describe("POST /api/v1/payment/create-order", () => {
  beforeEach(() => {
    mockStartCheckout.mockReset();
  });

  it("requires a signed-in buyer", async () => {
    const { req, res } = post(validBody);
    await handler(req, res);

    expect(res._getStatusCode()).toBe(401);
    expect(mockStartCheckout).not.toHaveBeenCalled();
  });

  it("refuses to create an order for someone else", async () => {
    const { req, res } = post(
      { ...validBody, userId: "64b000000000000000000000" },
      bearerFor(USER),
    );
    await handler(req, res);

    expect(res._getStatusCode()).toBe(403);
    expect(mockStartCheckout).not.toHaveBeenCalled();
  });

  it("rejects unknown product types before pricing", async () => {
    const { req, res } = post(
      { ...validBody, productType: "FREE_STUFF" },
      bearerFor(USER),
    );
    await handler(req, res);

    expect(res._getStatusCode()).toBe(400);
    expect(mockStartCheckout).not.toHaveBeenCalled();
  });

  it("starts checkout for the token's user and returns the gateway session", async () => {
    mockStartCheckout.mockResolvedValue({
      ok: true,
      free: false,
      orderId: "order_1",
      amount: 299,
      paymentSessionId: "session_1",
      paymentLink: "https://pay.test/1",
    });
    const { req, res } = post(
      { ...validBody, couponCode: "SAVE10" },
      bearerFor(USER),
    );
    await handler(req, res);

    expect(mockStartCheckout).toHaveBeenCalledWith({
      userId: USER,
      productType: "INTERVIEW_SHEET",
      productId: "sheet_1",
      couponCode: "SAVE10",
      customer: { name: "Priya", email: "priya@example.com" },
    });
    expect(res._getStatusCode()).toBe(200);
    expect(JSON.parse(res._getData()).data).toEqual({
      orderId: "order_1",
      paymentLink: "https://pay.test/1",
      paymentSessionId: "session_1",
    });
  });

  it("tells the client when a coupon made the order free", async () => {
    mockStartCheckout.mockResolvedValue({
      ok: true,
      free: true,
      orderId: "order_free",
      amount: 0,
    });
    const { req, res } = post(validBody, bearerFor(USER));
    await handler(req, res);

    expect(JSON.parse(res._getData()).data).toEqual({
      orderId: "order_free",
      free: true,
    });
  });

  it.each([
    ["INVALID", 400],
    ["ALREADY_OWNED", 409],
    ["GATEWAY", 502],
    ["INTERNAL", 500],
  ])("maps a %s checkout failure to HTTP %i", async (reason, status) => {
    mockStartCheckout.mockResolvedValue({ ok: false, reason, message: "no" });
    const { req, res } = post(validBody, bearerFor(USER));
    await handler(req, res);

    expect(res._getStatusCode()).toBe(status);
    expect(JSON.parse(res._getData()).status).toBe(false);
  });

  it("forwards browser GA client/session ids to startCheckout", async () => {
    mockStartCheckout.mockResolvedValue({
      ok: true,
      free: false,
      orderId: "order_ga",
      amount: 299,
      paymentSessionId: "session_ga",
      paymentLink: "https://pay.test/ga",
    });
    const analytics = { clientId: "1234.5678", sessionId: "9876" };
    const { req, res } = post({ ...validBody, analytics }, bearerFor(USER));
    await handler(req, res);

    expect(res._getStatusCode()).toBe(200);
    expect(mockStartCheckout).toHaveBeenCalledWith({
      userId: USER,
      productType: "INTERVIEW_SHEET",
      productId: "sheet_1",
      couponCode: undefined,
      customer: { name: "Priya", email: "priya@example.com" },
      analytics,
    });
  });
});
