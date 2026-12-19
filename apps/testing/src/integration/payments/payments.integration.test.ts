/**
 * Payments module (integration, in-memory MongoDB): order settlement is
 * idempotent and order-independent, fulfillment runs once per order, coupon
 * limits are counted, subscriptions follow the plan in the database and expire,
 * one-time products grant Lifetime Access once, and premium sheet answers are
 * only served to buyers.
 */
import { vi } from "vitest";

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_PLATFORM_URL = "https://platform.test";
  process.env.CASHFREE_SECRET_KEY = "cf_test_secret";
});

import {
  Coupon,
  Course,
  Payment,
  Subscription,
  SubscriptionPlan,
  UserCourse,
} from "@api/lib/database/models";
import { getPricingBannersForProductTypeFromDB } from "@api/lib/database/queries/coupon";
import { checkPaymentStatusFromDB } from "@api/lib/database/queries/payment";
import {
  applyInterviewSheetPaywall,
  LIFETIME_EXPIRY,
  type PaymentGateway,
  refreshOrder,
  settleOrder,
  startCheckout,
} from "@api/lib/services/payment";
import {
  cashfreeGateway,
  signCashfreeWebhook,
} from "@api/lib/services/payment/cashfree";
import { loadCourseForViewer } from "@api/lib/services/shiksha/courseAccess";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { makeCourse, seedLearner } from "../../fixtures/shiksha";
import { clearCollections, oid, startMongo } from "../leaderboard/mongo";

const DAY_MS = 24 * 60 * 60 * 1000;

type FakeGateway = PaymentGateway & { checkouts: number };

const fakeGateway = (): FakeGateway => {
  const gateway: FakeGateway = {
    name: "FAKE",
    checkouts: 0,
    createCheckout: async ({ orderId }) => {
      gateway.checkouts += 1;
      return {
        ok: true,
        paymentSessionId: `session_${orderId}`,
        paymentLink: `https://pay.test/${orderId}`,
      };
    },
    fetchOrderOutcome: async () => "SUCCESS",
    readWebhook: () => ({ kind: "ignored" }),
  };
  return gateway;
};

const seedPlan = (
  productType: string,
  planKey: string,
  durationMonths: number,
  amountInr = 499,
) =>
  SubscriptionPlan.create({ productType, planKey, durationMonths, amountInr });

const seedOneTimePlan = (
  productType: "DSA_YATRA" | "ONCAMPUS",
  planKey: string,
  amountInr = 1399,
) =>
  SubscriptionPlan.create({
    productType,
    planKey,
    durationMonths: 0,
    accessType: "ONE_TIME",
    amountInr,
  });

const seedCoupon = (
  code: string,
  discountPercentage: number,
  maxUsage?: number,
) =>
  Coupon.create({
    code,
    description: code,
    discountPercentage,
    expiryDate: new Date(Date.now() + 7 * DAY_MS),
    minimumAmount: 0,
    createdBy: oid(),
    ...(maxUsage && { maxUsage }),
  });

const checkout = (
  userId: string,
  productType: "DSA_YATRA" | "ONCAMPUS" | "PREPYATRA" | "GENERAL" | "SHIKSHA",
  productId: string,
  gateway: PaymentGateway = fakeGateway(),
  couponCode?: string,
) =>
  startCheckout(
    {
      userId,
      productType,
      productId,
      couponCode,
      customer: { name: "Priya", email: "priya@example.com" },
    },
    gateway,
  );

const buy = async (...args: Parameters<typeof checkout>) => {
  const result = await checkout(...args);
  if (!result.ok) throw new Error(result.message);
  return result;
};

const subscriptionsOf = (userId: string) =>
  Subscription.find({ userId }).sort({ expiryDate: 1 }).lean();

const hasAccess = async (
  userId: string,
  productId: string,
  productType: string,
) =>
  (await checkPaymentStatusFromDB(userId, productId, productType)).data
    ?.purchased === true;

describe("Payments module (integration)", () => {
  let stop: () => Promise<void>;

  beforeAll(async () => {
    stop = await startMongo("payments");
    // Unique indexes (one payment per order id, one subscription per order) are part of the contract.
    await Promise.all(
      [Payment, Subscription, SubscriptionPlan, Coupon, UserCourse].map(
        (model) => model.syncIndexes(),
      ),
    );
  }, 180_000);

  afterAll(async () => stop?.(), 30_000);

  beforeEach(async () => clearCollections());

  it("returns to the chosen step, enrolls once across concurrent settlements and refuses repurchase", async () => {
    const { id: userId, email } = await seedLearner();
    const course = await makeCourse({ price: 499 });
    const productId = String(course._id);
    const gateway = fakeGateway();
    const create = vi.spyOn(gateway, "createCheckout");
    const next = `/shiksha/${course.slug}/learn?chapter=two&view=detail`;
    const result = await startCheckout(
      {
        userId,
        productId,
        productType: "SHIKSHA",
        next,
        customer: { name: "Learner", email },
      },
      gateway,
    );
    if (!result.ok) throw new Error(result.message);
    expect(
      new URL(create.mock.calls[0][0].returnUrl).searchParams.get("next"),
    ).toBe(next);
    const event = { orderId: result.orderId, outcome: "SUCCESS" } as const;
    await Promise.all([settleOrder(event), settleOrder(event)]);
    const replay = await settleOrder(event);
    if (replay.kind !== "settled") throw new Error(replay.kind);
    await refreshOrder(replay.payment, gateway);
    const rows = await UserCourse.find({ userId, courseId: productId }).lean();
    expect(rows).toHaveLength(1);
    expect(rows[0].enrolledWhileFree).toBe(false);
    expect(await checkout(userId, "SHIKSHA", productId)).toMatchObject({
      ok: false,
      reason: "ALREADY_OWNED",
    });
  });

  it("a fully discounted purchase preserves preview progress and opens all chapters without a gateway", async () => {
    const { id: userId } = await seedLearner();
    const course = await makeCourse({ price: 499 });
    const courseId = String(course._id);
    await UserCourse.create({
      userId,
      courseId,
      enrolledWhileFree: false,
      chapters: [{ chapterId: course.chapters[0]._id, isCompleted: true }],
    });
    await seedCoupon("FULLCOURSE", 100);
    const gateway = fakeGateway();
    expect(
      await buy(userId, "SHIKSHA", courseId, gateway, "FULLCOURSE"),
    ).toMatchObject({ free: true, amount: 0 });
    expect(gateway.checkouts).toBe(0);
    const read = await loadCourseForViewer({
      courseId,
      viewer: { userId, isAdmin: false },
    });
    if (!read.data) throw new Error(read.error);
    expect(read.data.access?.fullAccessReason).toBe("PURCHASE");
    expect(read.data.chapters?.[0]).toMatchObject({ isCompleted: true });
    expect(read.data.chapters?.map((step) => step.content)).toEqual(
      course.chapters.map((step) => step.content),
    );
    expect(await UserCourse.countDocuments({ userId, courseId })).toBe(1);
  });

  it("does not sell free, draft, or grandfathered courses", async () => {
    const { id: userId } = await seedLearner();
    const gateway = fakeGateway();
    for (const course of [
      await makeCourse(),
      await makeCourse({ price: 499, status: "DRAFT" }),
    ]) {
      expect(
        await checkout(userId, "SHIKSHA", String(course._id), gateway),
      ).toMatchObject({ ok: false, reason: "INVALID" });
    }
    const courseId = String((await makeCourse({ price: 499 }))._id);
    await UserCourse.create({ userId, courseId });
    expect(await checkout(userId, "SHIKSHA", courseId, gateway)).toMatchObject({
      ok: false,
      reason: "ALREADY_OWNED",
    });
    expect(gateway.checkouts).toBe(0);
  });

  it("a late FAILED event never downgrades a paid order", async () => {
    const userId = oid().toString();
    await seedOneTimePlan("ONCAMPUS", "oncampus");
    const { orderId } = await buy(userId, "ONCAMPUS", "oncampus");

    await settleOrder({ orderId, outcome: "SUCCESS", gatewayPaymentId: "p2" });
    await settleOrder({ orderId, outcome: "FAILED", gatewayPaymentId: "p1" });

    expect((await Payment.findOne({ orderId }).lean())?.status).toBe("SUCCESS");
    expect(await hasAccess(userId, "oncampus", "ONCAMPUS")).toBe(true);
  });

  it("a failed attempt can still be followed by a successful one", async () => {
    const userId = oid().toString();
    await seedOneTimePlan("ONCAMPUS", "oncampus");
    const { orderId } = await buy(userId, "ONCAMPUS", "oncampus");

    await settleOrder({ orderId, outcome: "FAILED" });
    expect(await hasAccess(userId, "oncampus", "ONCAMPUS")).toBe(false);

    await settleOrder({ orderId, outcome: "SUCCESS" });
    expect(await hasAccess(userId, "oncampus", "ONCAMPUS")).toBe(true);
  });

  it("concurrent webhook and status-page settlement fulfil once and count the coupon once", async () => {
    const userId = oid().toString();
    await seedPlan("PREPYATRA", "3months", 3, 1000);
    const coupon = await seedCoupon("HALF", 50, 10);
    const { orderId, amount } = await buy(
      userId,
      "PREPYATRA",
      "3months",
      fakeGateway(),
      "half",
    );
    expect(amount).toBe(500);

    await Promise.all(
      [1, 2, 3].map(() => settleOrder({ orderId, outcome: "SUCCESS" })),
    );

    expect(await Subscription.countDocuments({ userId })).toBe(1);
    expect((await Coupon.findById(coupon._id).lean())?.currentUsage).toBe(1);
    expect((await Payment.findOne({ orderId }).lean())?.fulfillmentStatus).toBe(
      "DONE",
    );
  });

  it("stops selling a coupon once its usage limit is reached", async () => {
    await seedOneTimePlan("ONCAMPUS", "oncampus", 199);
    await seedCoupon("ONCE", 10, 1);
    const first = await buy(
      oid().toString(),
      "ONCAMPUS",
      "oncampus",
      fakeGateway(),
      "ONCE",
    );
    await settleOrder({ orderId: first.orderId, outcome: "SUCCESS" });

    const second = await checkout(
      oid().toString(),
      "ONCAMPUS",
      "oncampus",
      fakeGateway(),
      "ONCE",
    );
    expect(second).toMatchObject({ ok: false, reason: "INVALID" });
  });

  it("takes the subscription length from the plan in the database, whatever the plan key's case", async () => {
    const userId = oid().toString();
    await seedPlan("PREPYATRA", "quarterly", 3);
    const { orderId } = await buy(userId, "PREPYATRA", "Quarterly");
    await settleOrder({ orderId, outcome: "SUCCESS" });

    const [subscription] = await subscriptionsOf(userId);
    const days =
      (subscription.expiryDate.getTime() - subscription.startDate.getTime()) /
      DAY_MS;
    expect(Math.round(days)).toBe(90);
    expect(subscription.orderId).toBe(orderId);
  });

  it("a 0-month plan is lifetime access", async () => {
    const userId = oid().toString();
    await seedPlan("PREPYATRA", "lifetime", 0);
    const { orderId } = await buy(userId, "PREPYATRA", "lifetime");
    await settleOrder({ orderId, outcome: "SUCCESS" });

    const [subscription] = await subscriptionsOf(userId);
    expect(subscription.expiryDate.toISOString()).toBe(
      LIFETIME_EXPIRY.toISOString(),
    );
    expect(subscription.type).toBe("Lifetime");
  });

  it("renewing early adds the new period after the current one", async () => {
    const userId = oid().toString();
    await seedPlan("PREPYATRA", "1months", 1);
    for (let i = 0; i < 2; i += 1) {
      const { orderId } = await buy(userId, "PREPYATRA", "1months");
      await settleOrder({ orderId, outcome: "SUCCESS" });
    }

    const [first, second] = await subscriptionsOf(userId);
    expect(second.startDate.getTime()).toBe(first.expiryDate.getTime());
  });

  it("an active plan for one product never swallows a purchase of another", async () => {
    const userId = oid().toString();
    await seedOneTimePlan("ONCAMPUS", "oncampus");
    await seedPlan("PREPYATRA", "3months", 3);
    const onCampus = await buy(userId, "ONCAMPUS", "oncampus");
    await settleOrder({ orderId: onCampus.orderId, outcome: "SUCCESS" });
    const prepYatra = await buy(userId, "PREPYATRA", "3months");
    await settleOrder({ orderId: prepYatra.orderId, outcome: "SUCCESS" });

    expect(await hasAccess(userId, "prepyatra", "PREPYATRA")).toBe(true);
    expect(await hasAccess(userId, "oncampus", "ONCAMPUS")).toBe(true);
  });

  it("an expired subscription no longer grants access", async () => {
    const userId = oid().toString();
    await Subscription.create({
      userId,
      productType: "PREPYATRA",
      type: "3Months",
      amount: 199,
      duration: 1,
      startDate: new Date(Date.now() - 40 * DAY_MS),
      expiryDate: new Date(Date.now() - 10 * DAY_MS),
      isActive: true,
    });

    expect(await hasAccess(userId, "prepyatra", "PREPYATRA")).toBe(false);
  });

  it("an older abandoned order does not hide a later successful one", async () => {
    const userId = oid().toString();
    await seedPlan("GENERAL", "workshop", 0, 99);
    await buy(userId, "GENERAL", "workshop"); // abandoned, stays PENDING
    const paid = await buy(userId, "GENERAL", "workshop");
    await settleOrder({ orderId: paid.orderId, outcome: "SUCCESS" });

    expect(await hasAccess(userId, "workshop", "GENERAL")).toBe(true);
  });

  it("refuses to sell a one-time product the buyer already owns", async () => {
    const userId = oid().toString();
    await seedPlan("GENERAL", "workshop", 0, 99);
    const { orderId } = await buy(userId, "GENERAL", "workshop");
    await settleOrder({ orderId, outcome: "SUCCESS" });

    const gateway = fakeGateway();
    expect(
      await checkout(userId, "GENERAL", "workshop", gateway),
    ).toMatchObject({ ok: false, reason: "ALREADY_OWNED" });
    expect(gateway.checkouts).toBe(0);
  });

  it.each([
    [100, 99],
    [199, 0],
    [250, 0],
  ])(
    "takes ₹%i off and only calls the gateway for a positive amount",
    async (discountAmount, amount) => {
      const userId = oid().toString();
      await seedOneTimePlan("ONCAMPUS", "oncampus", 199);
      await Coupon.create({
        code: "FLAT",
        description: "Launch",
        discountType: "FLAT",
        discountAmount,
        expiryDate: new Date(Date.now() + DAY_MS),
        createdBy: oid(),
      });
      const gateway = fakeGateway();
      const order = await buy(userId, "ONCAMPUS", "oncampus", gateway, "FLAT");
      expect(order.amount).toBe(amount);
      expect(gateway.checkouts).toBe(amount ? 1 : 0);
      expect(
        await Payment.findOne({ orderId: order.orderId }).lean(),
      ).toMatchObject({
        amount,
        status: amount ? "PENDING" : "SUCCESS",
      });
      if (!amount)
        expect(await hasAccess(userId, "oncampus", "ONCAMPUS")).toBe(true);
    },
  );

  it("a 100% coupon completes the order without the gateway", async () => {
    const userId = oid().toString();
    await seedOneTimePlan("ONCAMPUS", "oncampus", 199);
    await seedCoupon("FREE", 100);
    const gateway = fakeGateway();

    const result = await buy(userId, "ONCAMPUS", "oncampus", gateway, "FREE");

    expect(result).toMatchObject({ ok: true, free: true, amount: 0 });
    expect(gateway.checkouts).toBe(0);
    expect(await hasAccess(userId, "oncampus", "ONCAMPUS")).toBe(true);
  });

  it("retries a failed fulfillment when the buyer revisits the status page", async () => {
    const userId = oid().toString();
    const plan = await seedPlan("PREPYATRA", "6months", 6);
    const { orderId } = await buy(userId, "PREPYATRA", "6months");
    await plan.deleteOne(); // fulfillment cannot find the plan terms

    await settleOrder({ orderId, outcome: "SUCCESS" });
    let payment = await Payment.findOne({ orderId });
    expect(payment?.fulfillmentStatus).toBe("FAILED");
    expect(await hasAccess(userId, "prepyatra", "PREPYATRA")).toBe(false);

    await seedPlan("PREPYATRA", "6months", 6);
    await refreshOrder(payment!, fakeGateway());

    payment = await Payment.findOne({ orderId });
    expect(payment?.fulfillmentStatus).toBe("DONE");
    expect(await hasAccess(userId, "prepyatra", "PREPYATRA")).toBe(true);
  });

  it("never re-fulfils payments that succeeded before fulfillment tracking", async () => {
    const userId = oid().toString();
    await seedPlan("ONCAMPUS", "3months", 3);
    await Payment.create({
      user: userId,
      productId: "3months",
      productType: "ONCAMPUS",
      amount: 449,
      orderId: "order_legacy",
      status: "SUCCESS",
    });

    await settleOrder({ orderId: "order_legacy", outcome: "SUCCESS" });

    expect(await Subscription.countDocuments({ userId })).toBe(0);
  });

  it("asks the gateway when the webhook has not arrived yet", async () => {
    const userId = oid().toString();
    await seedOneTimePlan("ONCAMPUS", "oncampus");
    const { orderId } = await buy(userId, "ONCAMPUS", "oncampus");
    const pending = await Payment.findOne({ orderId });

    const refreshed = await refreshOrder(pending!, fakeGateway());

    expect(refreshed.status).toBe("SUCCESS");
    expect(await hasAccess(userId, "oncampus", "ONCAMPUS")).toBe(true);
  });

  describe("one-time products (DSA Yatra, On-Campus)", () => {
    it("a purchase grants exactly one Lifetime Access Record, even when the order is replayed", async () => {
      const userId = oid().toString();
      await seedOneTimePlan("DSA_YATRA", "lifetime");
      const { orderId } = await buy(userId, "DSA_YATRA", "lifetime");
      await settleOrder({ orderId, outcome: "SUCCESS" });
      await settleOrder({ orderId, outcome: "SUCCESS" });

      const records = await subscriptionsOf(userId);
      expect(records).toHaveLength(1);
      expect(records[0]).toMatchObject({
        productType: "DSA_YATRA",
        planKey: "lifetime",
        orderId,
        source: "PURCHASE",
        type: "Lifetime",
      });
      expect(records[0].expiryDate.toISOString()).toBe(
        LIFETIME_EXPIRY.toISOString(),
      );
    });

    it("an order for an old time-limited plan still grants Lifetime Access", async () => {
      const userId = oid().toString();
      await seedPlan("ONCAMPUS", "3months", 3);
      await Payment.create({
        user: userId,
        productId: "3months",
        productType: "ONCAMPUS",
        amount: 499,
        orderId: "order_in_flight",
        status: "PENDING",
      });

      await settleOrder({ orderId: "order_in_flight", outcome: "SUCCESS" });

      const [record] = await subscriptionsOf(userId);
      expect(record.expiryDate.toISOString()).toBe(
        LIFETIME_EXPIRY.toISOString(),
      );
      expect(await hasAccess(userId, "oncampus", "ONCAMPUS")).toBe(true);
    });

    it("owning one never unlocks the other, and buying the other still works", async () => {
      const userId = oid().toString();
      await seedOneTimePlan("DSA_YATRA", "lifetime");
      await seedOneTimePlan("ONCAMPUS", "oncampus");

      const dsa = await buy(userId, "DSA_YATRA", "lifetime");
      await settleOrder({ orderId: dsa.orderId, outcome: "SUCCESS" });
      expect(await hasAccess(userId, "lifetime", "DSA_YATRA")).toBe(true);
      expect(await hasAccess(userId, "oncampus", "ONCAMPUS")).toBe(false);

      const onCampus = await buy(userId, "ONCAMPUS", "oncampus");
      await settleOrder({ orderId: onCampus.orderId, outcome: "SUCCESS" });
      expect(await hasAccess(userId, "oncampus", "ONCAMPUS")).toBe(true);
      expect(await hasAccess(userId, "lifetime", "DSA_YATRA")).toBe(true);
    });

    it("refuses an owner, but a learner whose access was revoked can buy again", async () => {
      const userId = oid().toString();
      await seedOneTimePlan("DSA_YATRA", "lifetime");
      const { orderId } = await buy(userId, "DSA_YATRA", "lifetime");
      await settleOrder({ orderId, outcome: "SUCCESS" });

      const gateway = fakeGateway();
      expect(
        await checkout(userId, "DSA_YATRA", "lifetime", gateway),
      ).toMatchObject({ ok: false, reason: "ALREADY_OWNED" });
      expect(gateway.checkouts).toBe(0);

      await Subscription.updateMany({ userId }, { isActive: false });
      expect(await checkout(userId, "DSA_YATRA", "lifetime")).toMatchObject({
        ok: true,
      });
    });

    it("a successful payment without an Access Record grants no access", async () => {
      const userId = oid().toString();
      await Payment.create({
        user: userId,
        productId: "lifetime",
        productType: "DSA_YATRA",
        amount: 1399,
        orderId: "order_without_record",
        status: "SUCCESS",
      });

      expect(await hasAccess(userId, "lifetime", "DSA_YATRA")).toBe(false);
    });

    it("a time-limited plan can't be bought, even while it is still active", async () => {
      await seedPlan("ONCAMPUS", "3months", 3);
      const gateway = fakeGateway();

      expect(
        await checkout(oid().toString(), "ONCAMPUS", "3months", gateway),
      ).toMatchObject({
        ok: false,
        reason: "INVALID",
        message:
          "This plan is no longer on sale. Pick a plan on the pricing page.",
      });
      expect(gateway.checkouts).toBe(0);
    });

    it("pricing banners only count plans the product can sell", async () => {
      await seedPlan("DSA_YATRA", "3months", 3);
      await seedOneTimePlan("DSA_YATRA", "lifetime");
      for (const [code, planKey] of [
        ["DSA3M", "3months"],
        ["DSALIFE", "lifetime"],
      ]) {
        await Coupon.create({
          code,
          description: code,
          discountPercentage: 10,
          expiryDate: new Date(Date.now() + 7 * DAY_MS),
          minimumAmount: 0,
          createdBy: oid(),
          applicableProducts: [planKey],
          showOnPricingBanner: true,
        });
      }

      const { data } = await getPricingBannersForProductTypeFromDB("DSA_YATRA");

      expect((data as { code: string }[]).map((b) => b.code)).toEqual([
        "DSALIFE",
      ]);
    });

    it("a coupon for the oncampus plan discounts On-Campus and is refused for DSA Yatra", async () => {
      await seedOneTimePlan("ONCAMPUS", "oncampus", 1000);
      await seedOneTimePlan("DSA_YATRA", "lifetime", 1000);
      await Coupon.create({
        code: "CAMPUS20",
        description: "Campus partner",
        discountPercentage: 20,
        expiryDate: new Date(Date.now() + 7 * DAY_MS),
        minimumAmount: 0,
        createdBy: oid(),
        applicableProducts: ["oncampus"],
      });

      const onCampus = await buy(
        oid().toString(),
        "ONCAMPUS",
        "oncampus",
        fakeGateway(),
        "campus20",
      );
      expect(onCampus.amount).toBe(800);

      expect(
        await checkout(
          oid().toString(),
          "DSA_YATRA",
          "lifetime",
          fakeGateway(),
          "CAMPUS20",
        ),
      ).toMatchObject({
        ok: false,
        message: "Coupon not applicable to this product",
      });
    });
  });

  describe("course gateway fee", () => {
    const amountCharged = () => {
      const charged: number[] = [];
      const gateway: PaymentGateway = {
        ...fakeGateway(),
        createCheckout: async ({ orderId, amount }) => {
          charged.push(amount);
          return {
            ok: true,
            paymentSessionId: `session_${orderId}`,
            paymentLink: `https://pay.test/${orderId}`,
          };
        },
      };
      return { gateway, charged };
    };

    it("charges the gateway the course price after the coupon plus the fee, and stores the fee", async () => {
      const userId = oid().toString();
      const course = await Course.create({
        name: "Full-stack AI Engineering",
        slug: "full-stack-ai-engineering",
        description: "Course",
        coverImageURL: "https://example.com/cover.png",
        roadmap: "Frontend",
        difficultyLevel: "Beginner",
        liveOn: new Date(),
        status: "PUBLISHED",
        price: 500,
        chapters: [{ key: "intro", name: "Intro", content: "# Intro" }],
      });
      await seedCoupon("LAUNCH", 98, 1000);
      const { gateway, charged } = amountCharged();

      const result = await startCheckout(
        {
          userId,
          productType: "SHIKSHA",
          productId: course._id.toString(),
          couponCode: "LAUNCH",
          customer: { name: "Priya", email: "priya@example.com" },
        },
        gateway,
      );

      expect(result).toMatchObject({ ok: true, free: false, amount: 10.24 });
      expect(charged).toEqual([10.24]);
      const payment = await Payment.findOne({ user: userId }).lean();
      expect(payment).toMatchObject({ amount: 10.24, gatewayFee: 0.24 });
    });

    it("adds nothing to a DSA Yatra order", async () => {
      const userId = oid().toString();
      await seedOneTimePlan("DSA_YATRA", "lifetime", 1399);
      const { gateway, charged } = amountCharged();

      await buy(userId, "DSA_YATRA", "lifetime", gateway);

      expect(charged).toEqual([1399]);
      const payment = await Payment.findOne({ user: userId }).lean();
      expect(payment?.gatewayFee).toBeUndefined();
    });
  });

  describe("Cashfree webhook", () => {
    const body = (paymentStatus: string, type = "PAYMENT_SUCCESS_WEBHOOK") =>
      JSON.stringify({
        type,
        data: {
          order: { order_id: "order_1" },
          payment: { payment_status: paymentStatus, cf_payment_id: 42 },
        },
      });
    const signed = (raw: string) => ({
      "x-webhook-timestamp": "1700000000",
      "x-webhook-signature": signCashfreeWebhook(
        raw,
        "1700000000",
        "cf_test_secret",
      ),
    });

    it("accepts a correctly signed payment event", () => {
      const raw = body("SUCCESS");
      expect(cashfreeGateway.readWebhook(raw, signed(raw))).toEqual({
        kind: "payment",
        event: {
          orderId: "order_1",
          outcome: "SUCCESS",
          gatewayPaymentId: "42",
        },
      });
    });

    it("rejects a body that was changed after signing", () => {
      const headers = signed(body("FAILED"));
      expect(
        cashfreeGateway.readWebhook(body("SUCCESS"), headers),
      ).toMatchObject({ kind: "unauthorized" });
    });

    it("treats a dropped attempt as a failed attempt", () => {
      const raw = body("USER_DROPPED", "PAYMENT_USER_DROPPED_WEBHOOK");
      expect(cashfreeGateway.readWebhook(raw, signed(raw))).toMatchObject({
        kind: "payment",
        event: { outcome: "FAILED" },
      });
    });

    it("acknowledges refund events instead of failing them", () => {
      const raw = JSON.stringify({
        type: "REFUND_STATUS_WEBHOOK",
        data: { refund: { refund_id: "r1" } },
      });
      expect(cashfreeGateway.readWebhook(raw, signed(raw))).toEqual({
        kind: "ignored",
      });
    });
  });

  describe("premium sheet paywall", () => {
    const premiumSheet = () => ({
      _id: new mongoose.Types.ObjectId(),
      isPremium: true,
      questions: Array.from({ length: 10 }, (_, i) => ({
        title: `Q${i}`,
        answer: `A${i}`,
        content: { markdownContent: `M${i}` },
      })),
    });

    it("hides answers past the free preview from anonymous viewers", async () => {
      const view = await applyInterviewSheetPaywall(premiumSheet(), null);

      expect(view.hasAccess).toBe(false);
      expect(view.questions?.filter((q) => q.answer).length).toBe(3);
      expect(view.questions?.[9]).toMatchObject({
        isLocked: true,
        answer: "",
        content: { markdownContent: "" },
      });
    });

    it("serves the full sheet to a buyer and to an OnCampus subscriber", async () => {
      const sheet = premiumSheet();
      const buyer = oid().toString();
      await Payment.create({
        user: buyer,
        productId: String(sheet._id),
        productType: "INTERVIEW_SHEET",
        amount: 299,
        orderId: "order_sheet",
        status: "SUCCESS",
      });
      const subscriber = oid().toString();
      await Subscription.create({
        userId: subscriber,
        productType: "ONCAMPUS",
        type: "5Months",
        amount: 449,
        duration: 3,
        expiryDate: new Date(Date.now() + 30 * DAY_MS),
      });

      for (const viewer of [buyer, subscriber]) {
        const view = await applyInterviewSheetPaywall(sheet, viewer);
        expect(view.hasAccess).toBe(true);
        expect(view.questions?.[9].answer).toBe("A9");
      }
    });
  });
});
