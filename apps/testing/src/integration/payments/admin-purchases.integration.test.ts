/**
 * Admin Purchases (integration, in-memory MongoDB): the payments list filters,
 * searches and pages in the database.
 */
import { Payment, User } from "@api/lib/database/models";
import { getAdminPaymentsFromDB } from "@api/lib/database/queries/admin-purchases";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { clearCollections, startMongo } from "../leaderboard/mongo";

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
});
