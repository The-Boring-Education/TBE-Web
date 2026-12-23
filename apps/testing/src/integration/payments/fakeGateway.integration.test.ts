import { Readable } from "node:stream";

import { Payment } from "@api/lib/database/models";
import { selectPaymentGateway, startCheckout } from "@api/lib/services/payment";
import checkout from "@api/pages/api/v1/payment/fake/checkout";
import webhook from "@api/pages/api/v1/payment/webhook";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import type { NextApiRequest, NextApiResponse } from "next";
import { createMocks, createResponse } from "node-mocks-http";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { makeCourse, seedLearner } from "../../fixtures/shiksha";
import { startMongo } from "../leaderboard/mongo";

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_PLATFORM_URL = "http://127.0.0.1:3000";
  process.env.NEXT_PUBLIC_API_URL = "http://127.0.0.1:3004/api/v1";
});
vi.mock("@/middleware/requestLogger", () => ({
  withApiHandler: (handler: unknown) => handler,
}));

const server = setupServer(
  http.post(
    "http://127.0.0.1:3004/api/v1/payment/webhook",
    async ({ request }) => {
      const req = Object.assign(
        Readable.from([Buffer.from(await request.arrayBuffer())]),
        {
          method: "POST",
          headers: Object.fromEntries(request.headers),
        },
      );
      const res = createResponse<NextApiResponse>();
      await webhook(req as unknown as NextApiRequest, res);
      return HttpResponse.json(res._getJSONData(), {
        status: res._getStatusCode(),
      });
    },
  ),
);

const visit = async (orderId: string, action?: string) => {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method: action ? "POST" : "GET",
    query: { order_id: orderId },
    body: { action },
  });
  await checkout(req, res);
  return res;
};

describe("hosted test checkout → signed webhook → settlement", () => {
  let stopMongo: () => Promise<void>;
  beforeAll(async () => {
    server.listen({ onUnhandledRequest: "error" });
    stopMongo = await startMongo("fake_gateway");
  }, 60000);
  afterEach(() => {
    server.resetHandlers();
    vi.unstubAllEnvs();
  });
  afterAll(async () => {
    server.close();
    await stopMongo?.();
  });

  it.each([false, true])(
    "fulfills via the real webhook (fail first: %s)",
    async (retry) => {
      vi.stubEnv("PAYMENT_GATEWAY", "fake");
      vi.stubEnv("FAKE_GATEWAY_SECRET", "only-for-integration-tests");
      const learner = await seedLearner();
      const course = await makeCourse({ price: 499 });
      const result = await startCheckout({
        userId: learner.id,
        productId: String(course._id),
        productType: "SHIKSHA",
        customer: { name: "Learner", email: learner.email },
      });
      if (!result.ok || result.free) throw new Error(JSON.stringify(result));
      const { orderId } = result;
      expect(result.paymentLink).toBe(
        `http://127.0.0.1:3004/api/v1/payment/fake/checkout?order_id=${orderId}`,
      );
      const gateway = selectPaymentGateway();
      expect(await gateway.fetchOrderOutcome(orderId)).toBe("PENDING");
      const page = await visit(orderId);
      expect(page._getData()).toContain(">Pay<");
      expect(page._getData()).toContain(">Fail<");
      expect((await visit(orderId, "INVALID"))._getStatusCode()).toBe(400);
      if (retry) {
        expect((await visit(orderId, "FAIL"))._getStatusCode()).toBe(303);
        expect(await gateway.fetchOrderOutcome(orderId)).toBe("FAILED");
        expect((await Payment.findOne({ orderId }))?.status).toBe("FAILED");
      }
      const paid = await visit(orderId, "PAY");
      expect(paid._getStatusCode()).toBe(303);
      expect(paid._getRedirectUrl()).toBe(
        `http://127.0.0.1:3000/payment/status?order_id=${orderId}`,
      );
      expect(await gateway.fetchOrderOutcome(orderId)).toBe("SUCCESS");
      expect(await Payment.findOne({ orderId }).lean()).toMatchObject({
        status: "SUCCESS",
        gateway: "FAKE",
        fulfillmentStatus: "DONE",
      });
      vi.stubEnv("PAYMENT_GATEWAY", undefined);
      expect((await visit(orderId))._getStatusCode()).toBe(404);
      expect((await visit(orderId, "PAY"))._getStatusCode()).toBe(404);
    },
  );
});
