/**
 * Admin Purchases (integration, in-memory MongoDB): the payments list filters,
 * searches and pages in the database; admins grant and revoke access.
 */
import {
  Payment,
  Subscription,
  SubscriptionPlan,
  User,
} from "@api/lib/database/models";
import {
  getAdminAccessRecordsFromDB,
  getAdminPaymentsFromDB,
  grantProductAccessInDB,
  revokeProductAccessInDB,
} from "@api/lib/database/queries/admin-purchases";
import { checkPaymentStatusFromDB } from "@api/lib/database/queries/payment";
import { fulfillPayment } from "@api/lib/services/payment/fulfillment";
import productsHandler from "@api/pages/api/v1/products";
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

import { clearCollections, startMongo } from "../leaderboard/mongo";

vi.mock("@/middleware/requestLogger", async () => {
  const { withApiHandlerMock } =
    await import("../../test-utils/api-handler-mock");
  return { withApiHandler: withApiHandlerMock };
});

const createLearner = (name: string) =>
  User.create({ name, email: `${name.toLowerCase()}@example.com` });

const createOrder = (
  userId: unknown,
  orderId: string,
  overrides: Record<string, unknown> = {},
) =>
  Payment.create({
    user: userId,
    productType: "DSA_YATRA",
    productId: "lifetime",
    amount: 1399,
    orderId,
    status: "SUCCESS",
    ...overrides,
  });

const list = (overrides: Record<string, unknown> = {}) =>
  getAdminPaymentsFromDB({
    productTypes: ["DSA_YATRA", "ONCAMPUS"],
    page: 1,
    limit: 20,
    ...overrides,
  });

describe("Admin purchases queries (integration)", () => {
  let stop: () => Promise<void>;

  beforeAll(async () => {
    stop = await startMongo("admin-purchases");
  }, 180_000);

  afterAll(async () => stop?.(), 30_000);

  beforeEach(async () => clearCollections());

  it("lists one-time product orders newest first with the learner", async () => {
    const priya = await createLearner("Priya");
    await createOrder(priya._id, "order_old", {
      createdAt: new Date("2026-01-01"),
    });
    await createOrder(priya._id, "order_new", {
      productType: "ONCAMPUS",
      productId: "oncampus",
      createdAt: new Date("2026-02-01"),
    });
    await createOrder(priya._id, "order_sheet", {
      productType: "INTERVIEW_SHEET",
      productId: "sheet_1",
    });

    const { data } = await list();

    expect(data.total).toBe(2);
    expect(data.rows.map((r: { orderId: string }) => r.orderId)).toEqual([
      "order_new",
      "order_old",
    ]);
    expect(data.rows[0]).toMatchObject({
      learner: { name: "Priya", email: "priya@example.com" },
      productType: "ONCAMPUS",
      planKey: "oncampus",
      status: "SUCCESS",
    });
  });

  it("filters by product, status and access-granting status", async () => {
    const learner = await createLearner("Arjun");
    await createOrder(learner._id, "order_paid_done", {
      fulfillmentStatus: "DONE",
    });
    await createOrder(learner._id, "order_paid_failed", {
      fulfillmentStatus: "FAILED",
      fulfillmentError: "No plan",
    });
    await createOrder(learner._id, "order_pending", { status: "PENDING" });

    const failed = await list({
      status: "SUCCESS",
      fulfillmentStatus: "FAILED",
    });
    expect(failed.data.rows.map((r: { orderId: string }) => r.orderId)).toEqual(
      ["order_paid_failed"],
    );
    expect(failed.data.rows[0].fulfillmentError).toBe("No plan");

    const onCampus = await list({ productTypes: ["ONCAMPUS"] });
    expect(onCampus.data.total).toBe(0);
  });

  it("searches by part of an email or by exact order id, treating search text literally", async () => {
    const priya = await createLearner("Priya");
    const arjun = await createLearner("Arjun");
    await createOrder(priya._id, "order_priya");
    await createOrder(arjun._id, "order_arjun");

    const byEmail = await list({ search: "PRIYA@" });
    expect(
      byEmail.data.rows.map((r: { orderId: string }) => r.orderId),
    ).toEqual(["order_priya"]);

    const byOrder = await list({ search: "order_arjun" });
    expect(
      byOrder.data.rows.map((r: { orderId: string }) => r.orderId),
    ).toEqual(["order_arjun"]);

    const regexLike = await list({ search: ".*" });
    expect(regexLike.data.total).toBe(0);
  });

  it("pages in the database and reports the total", async () => {
    const learner = await createLearner("Meera");
    for (let i = 0; i < 5; i += 1) {
      await createOrder(learner._id, `order_${i}`, {
        createdAt: new Date(2026, 0, i + 1),
      });
    }

    const { data } = await list({ page: 2, limit: 2 });

    expect(data.total).toBe(5);
    expect(data.rows.map((r: { orderId: string }) => r.orderId)).toEqual([
      "order_2",
      "order_1",
    ]);
  });

  describe("granting and revoking access", () => {
    const hasAccess = async (userId: unknown, productType: string) =>
      (await checkPaymentStatusFromDB(String(userId), "any", productType)).data
        ?.purchased;

    const grant = (email: string, productType = "ONCAMPUS") =>
      grantProductAccessInDB({
        email,
        productType,
        grantedBy: "admin@example.com",
        note: "Scholarship",
      });

    const revoke = (userId: unknown, productType = "ONCAMPUS") =>
      revokeProductAccessInDB({
        userId: String(userId),
        productType,
        revokedBy: "admin@example.com",
        note: "Chargeback",
      });

    it("grants Lifetime Access to an existing learner by email, once", async () => {
      const priya = await createLearner("Priya");

      const first = await grant("  PRIYA@example.com ");
      expect(first.data.outcome).toBe("GRANTED");
      expect(await hasAccess(priya._id, "ONCAMPUS")).toBe(true);
      expect(await hasAccess(priya._id, "DSA_YATRA")).toBe(false);

      const record = await Subscription.findOne({ userId: priya._id }).lean();
      expect(record).toMatchObject({
        productType: "ONCAMPUS",
        type: "Lifetime",
        source: "ADMIN_GRANT",
        grantedBy: "admin@example.com",
        note: "Scholarship",
        amount: 0,
        isActive: true,
      });
      expect(record?.orderId).toBeUndefined();

      expect((await grant("priya@example.com")).data.outcome).toBe(
        "ALREADY_HAS_ACCESS",
      );
      expect(await Subscription.countDocuments()).toBe(1);
    });

    it("grants nothing for an unknown email", async () => {
      expect((await grant("nobody@example.com")).data.outcome).toBe(
        "USER_NOT_FOUND",
      );
      expect(await Subscription.countDocuments()).toBe(0);
    });

    it("revoking a paying learner removes access but keeps the payment; they can be granted again or buy again", async () => {
      const arjun = await createLearner("Arjun");
      const paid = await createOrder(arjun._id, "order_paid", {
        productType: "ONCAMPUS",
        productId: "oncampus",
      });
      await fulfillPayment(paid);
      await grant("arjun@example.com");
      expect(await Subscription.countDocuments({ isActive: true })).toBe(1);
      expect(await hasAccess(arjun._id, "ONCAMPUS")).toBe(true);

      const revoked = await revoke(arjun._id);

      expect(revoked.data.revoked).toBe(1);
      expect(await hasAccess(arjun._id, "ONCAMPUS")).toBe(false);
      expect(await Payment.findById(paid._id).lean()).toMatchObject({
        status: "SUCCESS",
      });
      const record = await Subscription.findOne({ orderId: "order_paid" });
      expect(record).toMatchObject({
        isActive: false,
        revokedBy: "admin@example.com",
        revokeNote: "Chargeback",
      });
      expect(record?.revokedAt).toBeInstanceOf(Date);

      // Settling the old order again doesn't undo the revoke.
      await fulfillPayment(paid);
      expect(await hasAccess(arjun._id, "ONCAMPUS")).toBe(false);
      expect((await revoke(arjun._id)).data.revoked).toBe(0);

      expect((await grant("arjun@example.com")).data.outcome).toBe("GRANTED");
      expect(await hasAccess(arjun._id, "ONCAMPUS")).toBe(true);

      await revoke(arjun._id);
      const again = await createOrder(arjun._id, "order_again", {
        productType: "ONCAMPUS",
        productId: "oncampus",
      });
      await fulfillPayment(again);
      expect(await hasAccess(arjun._id, "ONCAMPUS")).toBe(true);
    });

    it("revokes only the chosen product", async () => {
      const meera = await createLearner("Meera");
      await grant("meera@example.com", "ONCAMPUS");
      await grant("meera@example.com", "DSA_YATRA");

      await revoke(meera._id, "DSA_YATRA");

      expect(await hasAccess(meera._id, "DSA_YATRA")).toBe(false);
      expect(await hasAccess(meera._id, "ONCAMPUS")).toBe(true);
    });

    it("lists current access holders, and revoked records on request", async () => {
      const priya = await createLearner("Priya");
      const arjun = await createLearner("Arjun");
      await grant("priya@example.com");
      await grant("arjun@example.com", "DSA_YATRA");
      await revoke(arjun._id, "DSA_YATRA");

      const listAccess = (overrides: Record<string, unknown> = {}) =>
        getAdminAccessRecordsFromDB({
          productTypes: ["DSA_YATRA", "ONCAMPUS"],
          includeRevoked: false,
          page: 1,
          limit: 20,
          ...overrides,
        });

      const current = await listAccess();
      expect(current.data.total).toBe(1);
      expect(current.data.rows[0]).toMatchObject({
        learner: { id: String(priya._id), email: "priya@example.com" },
        productType: "ONCAMPUS",
        source: "ADMIN_GRANT",
        grantedBy: "admin@example.com",
        note: "Scholarship",
        status: "ACTIVE",
      });

      const all = await listAccess({ includeRevoked: true });
      expect(all.data.total).toBe(2);
      expect(
        all.data.rows.find(
          (row: { learner: { id: string } }) =>
            row.learner.id === String(arjun._id),
        ),
      ).toMatchObject({
        status: "REVOKED",
        revokedBy: "admin@example.com",
        revokeNote: "Chargeback",
      });

      const searched = await listAccess({
        includeRevoked: true,
        search: "arj",
      });
      expect(searched.data.total).toBe(1);
    });
  });

  it("the coupon picker lists the sellable DSA Yatra and On-Campus plans as a Plans group", async () => {
    await SubscriptionPlan.create([
      {
        productType: "DSA_YATRA",
        planKey: "lifetime",
        displayName: "Lifetime",
        accessType: "ONE_TIME",
        durationMonths: 0,
        amountInr: 499,
      },
      {
        productType: "DSA_YATRA",
        planKey: "3months",
        accessType: "SUBSCRIPTION",
        durationMonths: 3,
        amountInr: 499,
      },
      {
        productType: "ONCAMPUS",
        planKey: "oncampus",
        accessType: "ONE_TIME",
        durationMonths: 0,
        amountInr: 1199,
      },
      {
        productType: "ONCAMPUS",
        planKey: "old",
        accessType: "ONE_TIME",
        durationMonths: 0,
        amountInr: 999,
        isActive: false,
      },
      {
        productType: "PREPYATRA",
        planKey: "6months",
        accessType: "SUBSCRIPTION",
        durationMonths: 6,
        amountInr: 999,
      },
    ]);
    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "GET",
    });

    await productsHandler(req, res);

    const { data } = JSON.parse(res._getData());
    expect(data.plans).toEqual([
      {
        _id: "lifetime",
        name: "DSA Yatra · Lifetime",
        type: "DSA_YATRA",
        price: 499,
        isActive: true,
      },
      {
        _id: "oncampus",
        name: "On-Campus · oncampus",
        type: "ONCAMPUS",
        price: 1199,
        isActive: true,
      },
    ]);
    expect(data).toMatchObject({
      interviewSheets: [],
      courses: [],
      projects: [],
      webinars: [],
    });
  });
});
