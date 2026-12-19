import type { NextApiRequest, NextApiResponse } from "next";
import { createMocks } from "node-mocks-http";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCheckPaymentStatus = vi.fn();
const mockGetPaymentByOrderId = vi.fn();
const mockRefreshOrder = vi.fn();

vi.mock("../../../../api/src/middleware/requestLogger", () => ({
  withApiHandler: (handler: unknown) => handler,
}));
vi.mock("../../../../api/src/lib/database", () => ({
  checkPaymentStatusFromDB: (...args: unknown[]) =>
    mockCheckPaymentStatus(...args),
  getPaymentByOrderIdFromDB: (...args: unknown[]) =>
    mockGetPaymentByOrderId(...args),
}));
vi.mock("../../../../api/src/lib/services/payment", () => ({
  refreshOrder: (...args: unknown[]) => mockRefreshOrder(...args),
}));

import checkStatusHandler from "../../../../api/src/pages/api/v1/payment/checkstatus";
import orderStatusHandler from "../../../../api/src/pages/api/v1/payment/order-status";
import { bearerFor } from "../../test-utils/auth-token";

const BUYER = "507f1f77bcf86cd799439011";
const STRANGER = "64b000000000000000000000";

const get = async (
  handler: typeof checkStatusHandler,
  query: Record<string, string>,
  authorization?: string,
) => {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method: "GET",
    headers: authorization ? { authorization } : {},
    query,
  });
  await handler(req, res);
  return res;
};

describe("GET /api/v1/payment/checkstatus", () => {
  beforeEach(() => mockCheckPaymentStatus.mockReset());

  it("requires a signed-in user", async () => {
    const res = await get(checkStatusHandler, {
      userId: BUYER,
      productId: "sheet_1",
    });

    expect(res._getStatusCode()).toBe(401);
    expect(mockCheckPaymentStatus).not.toHaveBeenCalled();
  });

  it("will not reveal another user's purchases", async () => {
    const res = await get(
      checkStatusHandler,
      { userId: BUYER, productId: "sheet_1" },
      bearerFor(STRANGER),
    );

    expect(res._getStatusCode()).toBe(403);
  });

  it("checks the token's user", async () => {
    mockCheckPaymentStatus.mockResolvedValue({ data: { purchased: true } });
    const res = await get(
      checkStatusHandler,
      { productId: "sheet_1", productType: "INTERVIEW_SHEET" },
      bearerFor(BUYER),
    );

    expect(mockCheckPaymentStatus).toHaveBeenCalledWith(
      BUYER,
      "sheet_1",
      "INTERVIEW_SHEET",
    );
    expect(JSON.parse(res._getData())).toMatchObject({
      status: true,
      data: { purchased: true },
    });
  });
});

describe("GET /api/v1/payment/order-status", () => {
  beforeEach(() => {
    mockGetPaymentByOrderId.mockReset();
    mockRefreshOrder.mockReset();
  });

  const payment = {
    orderId: "order_1",
    user: BUYER,
    status: "SUCCESS",
    productType: "ONCAMPUS",
    productId: "3months",
    amount: 449,
  };

  it("requires a signed-in user", async () => {
    const res = await get(orderStatusHandler, { orderId: "order_1" });
    expect(res._getStatusCode()).toBe(401);
  });

  it("hides other people's orders behind a 404", async () => {
    mockGetPaymentByOrderId.mockResolvedValue({ data: payment });
    const res = await get(
      orderStatusHandler,
      { orderId: "order_1", userId: BUYER },
      bearerFor(STRANGER),
    );

    expect(res._getStatusCode()).toBe(404);
    expect(mockRefreshOrder).not.toHaveBeenCalled();
  });

  it("refreshes and returns the buyer's order", async () => {
    mockGetPaymentByOrderId.mockResolvedValue({ data: payment });
    mockRefreshOrder.mockResolvedValue(payment);
    const res = await get(
      orderStatusHandler,
      { orderId: "order_1" },
      bearerFor(BUYER),
    );

    expect(mockRefreshOrder).toHaveBeenCalledWith(payment);
    expect(JSON.parse(res._getData()).data).toEqual({
      orderId: "order_1",
      paymentStatus: "SUCCESS",
      productType: "ONCAMPUS",
      productId: "3months",
      amount: 449,
    });
  });
});
