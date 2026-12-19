import { LIFETIME_EXPIRY } from "@api/lib/constants/database";
import {
  ONE_TIME_ACCESS_PRODUCTS,
  planOneTimeAccessBackfill,
} from "@api/lib/services/payment/oneTimeAccessBackfill";
import { describe, expect, it } from "vitest";

const DAY_MS = 24 * 60 * 60 * 1000;
const ended = new Date(Date.now() - 30 * DAY_MS);

const record = (overrides: Record<string, unknown> = {}) => ({
  id: "r1",
  userId: "u1",
  productType: "ONCAMPUS",
  isActive: true,
  type: "3Months",
  expiryDate: ended,
  source: "PURCHASE",
  ...overrides,
});

const payment = (overrides: Record<string, unknown> = {}) => ({
  orderId: "order_1",
  userId: "u1",
  productType: "DSA_YATRA",
  productId: "lifetime",
  amount: 1399,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  ...overrides,
});

describe("planOneTimeAccessBackfill", () => {
  it("covers exactly the app-wide one-time products", () => {
    expect([...ONE_TIME_ACCESS_PRODUCTS].sort()).toEqual([
      "DSA_YATRA",
      "ONCAMPUS",
    ]);
  });

  it("grandfathers active time-limited DSA Yatra and On-Campus records, keeping the old end date", () => {
    const plan = planOneTimeAccessBackfill({
      records: [
        record(),
        record({ id: "r2", productType: "DSA_YATRA", type: "5Months" }),
      ],
      successfulPayments: [],
    });

    expect(plan.conversions).toEqual([
      {
        recordId: "r1",
        userId: "u1",
        productType: "ONCAMPUS",
        grandfatheredFromExpiry: ended,
      },
      {
        recordId: "r2",
        userId: "u1",
        productType: "DSA_YATRA",
        grandfatheredFromExpiry: ended,
      },
    ]);
    expect(plan.creations).toEqual([]);
  });

  it("only adds a missing source to records that are already lifetime", () => {
    const plan = planOneTimeAccessBackfill({
      records: [
        record({
          type: "Lifetime",
          expiryDate: LIFETIME_EXPIRY,
          source: undefined,
        }),
      ],
      successfulPayments: [],
    });

    expect(plan.conversions).toEqual([
      {
        recordId: "r1",
        userId: "u1",
        productType: "ONCAMPUS",
        source: "PURCHASE",
      },
    ]);
  });

  it("repairs a successful purchase that never became an Access Record, once per learner and product", () => {
    const plan = planOneTimeAccessBackfill({
      records: [],
      successfulPayments: [
        payment({
          orderId: "order_late",
          createdAt: new Date("2026-03-01T00:00:00.000Z"),
        }),
        payment(),
        payment({
          orderId: "order_oc",
          productType: "ONCAMPUS",
          productId: "3Months",
        }),
      ],
    });

    expect(plan.creations).toEqual([
      {
        userId: "u1",
        productType: "DSA_YATRA",
        orderId: "order_1",
        planKey: "lifetime",
        amount: 1399,
        startDate: new Date("2026-01-01T00:00:00.000Z"),
      },
      {
        userId: "u1",
        productType: "ONCAMPUS",
        orderId: "order_oc",
        planKey: "3months",
        amount: 1399,
        startDate: new Date("2026-01-01T00:00:00.000Z"),
      },
    ]);
  });

  it("never reactivates a revoked learner or gives them a new record", () => {
    const plan = planOneTimeAccessBackfill({
      records: [record({ isActive: false, productType: "DSA_YATRA" })],
      successfulPayments: [payment()],
    });

    expect(plan).toEqual({ conversions: [], creations: [] });
  });

  it("leaves Prep Yatra and legacy records without a product alone", () => {
    const plan = planOneTimeAccessBackfill({
      records: [
        record({ productType: "PREPYATRA" }),
        record({ id: "r2", productType: undefined }),
      ],
      successfulPayments: [payment({ productType: "PREPYATRA" })],
    });

    expect(plan).toEqual({ conversions: [], creations: [] });
  });

  it("has nothing left to do once its plan has been applied", () => {
    const plan = planOneTimeAccessBackfill({
      records: [],
      successfulPayments: [payment()],
    });
    const [created] = plan.creations;

    const rerun = planOneTimeAccessBackfill({
      records: [
        {
          id: "new",
          userId: created.userId,
          productType: created.productType,
          isActive: true,
          type: "Lifetime",
          expiryDate: LIFETIME_EXPIRY,
          source: "BACKFILL",
        },
      ],
      successfulPayments: [payment()],
    });

    expect(rerun).toEqual({ conversions: [], creations: [] });
  });
});
