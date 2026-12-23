import {
  Coupon,
  Course,
  InterviewSheet,
  SubscriptionPlan,
} from "@api/lib/database/models";
import maximumPrice from "@api/pages/api/v1/admin/coupon/maximum-price";
import detach from "@api/pages/api/v1/admin/shiksha/[courseId]/coupons/[couponId]";
import attach from "@api/pages/api/v1/admin/shiksha/[courseId]/coupons/index";
import courseHandler from "@api/pages/api/v1/shiksha/[courseId]/index";
import bySlug from "@api/pages/api/v1/shiksha/index";
import type { NextApiRequest, NextApiResponse } from "next";
import { createMocks, type RequestMethod } from "node-mocks-http";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  makeCoupon,
  makeCourse,
  seedAdmin,
  seedLearner,
} from "../../fixtures/shiksha";
import { clearCollections, startMongo } from "../leaderboard/mongo";

vi.mock("@api/middleware/api", () => ({ connectDB: async () => undefined }));
vi.mock("@api/lib/utils/cors", () => ({ cors: async () => undefined }));
vi.mock("@api/lib/services/admin-cache", () => ({
  isAdminEmail: async (email: string) => email.startsWith("admin-"),
}));

describe("Course coupon routes", () => {
  let stop: () => Promise<void>;
  let courseId: string;
  let slug: string;
  let admin: string;
  beforeAll(async () => {
    stop = await startMongo("course_coupons");
  }, 180_000);
  afterAll(async () => stop?.(), 30_000);
  beforeEach(async () => {
    await clearCollections();
    const course = await makeCourse({ price: 499 });
    courseId = String(course._id);
    slug = course.slug;
    admin = (await seedAdmin()).token;
  });

  const call = async (
    handler: typeof attach,
    method: RequestMethod,
    token = admin,
    couponId?: string,
    body?: Record<string, unknown>,
  ) => {
    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method,
      query:
        handler === bySlug
          ? { slug }
          : { courseId, ...(couponId && { couponId }) },
      body: body ?? { couponId },
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
    await handler(req, res);
    return { status: res._getStatusCode(), data: res._getJSONData().data };
  };
  const feature = (featuredCouponId: string | null) =>
    call(courseHandler, "PATCH", admin, undefined, { featuredCouponId });
  const products = async (id: string) =>
    (await Coupon.findById(id).lean())?.applicableProducts;

  it("requires admin for both operations, attaches once and atomically clears the feature on detach", async () => {
    const id = String(
      (await makeCoupon({ applicableProducts: ["other"] }))._id,
    );
    const learner = (await seedLearner()).token;
    expect((await call(attach, "POST", "", id)).status).toBe(401);
    expect((await call(attach, "POST", learner, id)).status).toBe(403);
    for (let i = 0; i < 2; i++)
      expect((await call(attach, "POST", admin, id)).status).toBe(200);
    expect(await products(id)).toEqual(["other", courseId]);
    expect((await feature(id)).status).toBe(200);
    expect((await call(courseHandler, "GET")).data.featuredCouponId).toBe(id);
    expect((await call(detach, "DELETE", learner, id)).status).toBe(403);
    expect((await call(detach, "DELETE", admin, id)).status).toBe(200);
    expect(await products(id)).toEqual(["other"]);
    expect(
      (await Course.findById(courseId).lean())?.featuredCouponId,
    ).toBeNull();
  });

  it("never narrows an all-products coupon or broadens the last product", async () => {
    const global = String((await makeCoupon())._id);
    const only = String(
      (await makeCoupon({ applicableProducts: [courseId] }))._id,
    );
    expect((await call(attach, "POST", admin, global)).status).toBe(400);
    expect(await products(global)).toEqual([]);
    expect((await call(detach, "DELETE", admin, only)).status).toBe(409);
    expect(await products(only)).toEqual([courseId]);
  });

  it.each([
    { isActive: false },
    { expiryDate: new Date(0) },
    { applicableProducts: ["other"] },
    { minimumAmount: 500 },
    { currentUsage: 1, maxUsage: 1 },
  ])(
    "refuses to feature %o and excludes it on subsequent reads",
    async (change) => {
      const coupon = await makeCoupon();
      expect((await feature(String(coupon._id))).status).toBe(200);
      await Coupon.updateOne({ _id: coupon._id }, { $set: change });
      expect((await call(bySlug, "GET", "")).data.featuredCoupon).toBeNull();
      expect((await feature(String(coupon._id))).status).toBe(400);
    },
  );

  it.each([
    { discountType: "FLAT", discountAmount: 400, finalAmount: 99 },
    { discountType: "PERCENT", discountPercentage: 20, finalAmount: 399 },
  ] as const)(
    "exposes only safe $discountType fields by id and slug, and supports removal",
    async ({ finalAmount, ...discount }) => {
      const coupon = await makeCoupon({
        ...discount,
        minimumAmount: 499,
        applicableProducts: [courseId],
      });
      expect((await feature(String(coupon._id))).status).toBe(200);
      for (const handler of [bySlug, courseHandler]) {
        const { data } = await call(handler, "GET", "");
        expect(data).not.toHaveProperty("featuredCouponId");
        expect(data.featuredCoupon).toEqual({
          code: coupon.code,
          ...discount,
          finalAmount,
          expiresAt: coupon.expiryDate.toISOString(),
        });
      }
      expect((await feature(null)).status).toBe(200);
      expect(
        (await call(courseHandler, "GET", "")).data.featuredCoupon,
      ).toBeNull();
    },
  );

  it("uses the highest live price across courses, premium sheets and sellable plans", async () => {
    await makeCourse({ status: "DRAFT", price: 5000 });
    expect((await call(maximumPrice, "GET")).data).toBe(499);
    await InterviewSheet.collection.insertOne({
      price: 699,
      isPremium: true,
      liveOn: new Date(0),
    });
    expect((await call(maximumPrice, "GET")).data).toBe(699);
    await SubscriptionPlan.create([
      {
        productType: "DSA_YATRA",
        planKey: "old",
        amountInr: 3000,
        durationMonths: 3,
      },
      {
        productType: "PREPYATRA",
        planKey: "annual",
        amountInr: 999,
        durationMonths: 12,
      },
    ]);
    expect((await call(maximumPrice, "GET")).data).toBe(999);
  });
});
