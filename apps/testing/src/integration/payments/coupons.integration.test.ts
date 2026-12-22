import { Coupon } from "@api/lib/database/models";
import update from "@api/pages/api/v1/admin/coupon/[couponId]";
import create from "@api/pages/api/v1/admin/coupon/index";
import type { NextApiRequest, NextApiResponse } from "next";
import { createMocks } from "node-mocks-http";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { seedAdmin } from "../../fixtures/shiksha";
import { clearCollections, startMongo } from "../leaderboard/mongo";

vi.mock("@api/middleware/requestLogger", () => ({
  withApiHandler: (handler: unknown) => handler,
}));
vi.mock("@api/lib/services/admin-cache", () => ({
  isAdminEmail: async (email: string) => email.startsWith("admin-"),
}));

describe("Admin coupon writes", () => {
  let stop: () => Promise<void>;
  let token: string;
  beforeAll(async () => {
    stop = await startMongo("admin_coupons");
  }, 180_000);
  afterAll(async () => stop?.(), 30_000);
  beforeEach(async () => {
    await clearCollections();
    token = (await seedAdmin()).token;
  });
  const write = async (
    discount: Record<string, unknown>,
    couponId?: string,
  ) => {
    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: couponId ? "PUT" : "POST",
      query: couponId ? { couponId } : {},
      headers: { authorization: `Bearer ${token}` },
      body: {
        code: "LAUNCH",
        description: "Launch",
        expiryDate: new Date(Date.now() + 86400000).toISOString(),
        ...discount,
      },
    });
    await (couponId ? update : create)(req, res);
    return res._getStatusCode();
  };
  it.each([
    { discountType: "FLAT", discountPercentage: 10 },
    { discountType: "FLAT", discountAmount: 1.5 },
    { discountType: "PERCENT", discountAmount: 10 },
  ])("rejects invalid discounts on both POST and PUT: %o", async (invalid) => {
    expect(await write(invalid)).toBe(400);
    expect(await write({ discountPercentage: 20 })).toBe(201);
    const existing = await Coupon.findOne().orFail();
    expect(await write(invalid, String(existing._id))).toBe(400);
    expect((await Coupon.findById(existing._id))?.discountPercentage).toBe(20);
  });
  it("switches types without keeping the obsolete field", async () => {
    expect(await write({ discountType: "FLAT", discountAmount: 99 })).toBe(201);
    const id = String((await Coupon.findOne().orFail())._id);
    expect(
      await write({ discountType: "PERCENT", discountPercentage: 10 }, id),
    ).toBe(200);
    expect(await Coupon.findById(id).lean()).not.toHaveProperty(
      "discountAmount",
    );
    expect(await write({ discountType: "FLAT", discountAmount: 20 }, id)).toBe(
      200,
    );
    expect(await Coupon.findById(id).lean()).not.toHaveProperty(
      "discountPercentage",
    );
  });
});
