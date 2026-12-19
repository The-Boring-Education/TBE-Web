// @vitest-environment node
import { logger } from "@api/lib/utils/logger";
import checkStatus from "@api/pages/api/v1/payment/checkstatus";
import create from "@api/pages/api/v1/payment/create-order";
import checkout from "@api/pages/api/v1/payment/fake/checkout";
import orderStatus from "@api/pages/api/v1/payment/order-status";
import quote from "@api/pages/api/v1/payment/quote";
import webhook from "@api/pages/api/v1/payment/webhook";
import type { NextApiRequest, NextApiResponse } from "next";
import { createMocks } from "node-mocks-http";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/middleware/api", () => ({ connectDB: vi.fn() }));
vi.mock("@/lib/utils/cors", () => ({ cors: vi.fn() }));
vi.mock("@/lib/utils/logger", () => ({
  logger: { info: vi.fn(), error: vi.fn(), request: vi.fn() },
}));

describe("production fake gateway misconfiguration", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ["checkstatus", "GET", checkStatus],
    ["quote", "GET", quote],
    ["create-order", "POST", create],
    ["order-status", "GET", orderStatus],
    ["webhook", "POST", webhook],
    ["fake/checkout", "GET", checkout],
    ["fake/checkout", "POST", checkout],
  ] as const)(
    "logs and refuses %s %s before processing requests",
    async (path, method, handler) => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("PAYMENT_GATEWAY", "fake");
      const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
        method,
        url: `/api/v1/payment/${path}`,
      });
      await handler(req, res);
      expect(res._getStatusCode()).toBe(500);
      expect(res._getJSONData()).toMatchObject({ status: false });
      expect(logger.error).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          error: expect.stringContaining("forbidden in production"),
        }),
      );
    },
  );
});
