import { hasAccessRecords } from "@tbe/constants";

import type {
  AccessRecordSource,
  PaymentStatusType,
  ProductType,
} from "@/lib/constants/database";
import type {
  AddPaymentToDBRequestPayloadProps,
  DatabaseQueryResponseType,
  PaymentModel,
} from "@/lib/interfaces";
import { logger } from "@/lib/utils/logger";

import { Payment, Subscription } from "../models";

const asNonEmptyString = (value: unknown): string | null =>
  typeof value === "string" && value.trim().length > 0 ? value : null;

const logDbError = (
  operation: string,
  error: unknown,
  meta: Record<string, unknown> = {},
) =>
  logger.error(`DB: ${operation} failed`, {
    ...meta,
    error: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack : undefined,
  });

const addPaymentToDB = async ({
  userId,
  productId,
  productType,
  amount,
  gatewayFee,
  orderId,
  paymentLink,
  gateway,
  appliedCoupon,
  couponCode,
  analyticsClientId,
  analyticsSessionId,
}: AddPaymentToDBRequestPayloadProps): Promise<DatabaseQueryResponseType> => {
  try {
    const payment = await Payment.create({
      user: userId,
      productId,
      productType,
      amount,
      ...(gatewayFee && { gatewayFee }),
      orderId,
      status: "PENDING",
      ...(paymentLink && { paymentLink }),
      ...(gateway && { gateway }),
      ...(appliedCoupon && { appliedCoupon }),
      ...(couponCode && { couponCode }),
      ...(analyticsClientId && { analyticsClientId }),
      ...(analyticsSessionId && { analyticsSessionId }),
    });
    return { data: payment };
  } catch (error) {
    logDbError("addPaymentToDB", error, { orderId });
    return { error: "Failed to save payment to DB", details: error };
  }
};

const getPaymentByOrderIdFromDB = async (
  orderId: string,
): Promise<DatabaseQueryResponseType> => {
  try {
    const safeOrderId = asNonEmptyString(orderId);
    if (!safeOrderId) {
      return { error: "Invalid order ID" };
    }

    const payment = await Payment.findOne({ orderId: { $eq: safeOrderId } });
    if (!payment) {
      return { error: "Payment not found" };
    }
    return { data: payment };
  } catch (error) {
    logDbError("getPaymentByOrderIdFromDB", error, { orderId });
    return { error: "Failed to find payment", details: error };
  }
};

/**
 * Gateway outcomes arrive late, twice and out of order. SUCCESS is terminal,
 * and a failed attempt may still be followed by a successful one on the same order.
 */
const ALLOWED_PREVIOUS_STATUS: Record<
  "SUCCESS" | "FAILED",
  PaymentStatusType[]
> = {
  SUCCESS: ["PENDING", "FAILED"],
  FAILED: ["PENDING"],
};

/**
 * Atomically moves a payment to `to` when the transition is allowed.
 * `transitioned` is true for exactly one caller per transition, which makes it
 * safe to hang one-off side effects (coupon usage) on it.
 */
const transitionPaymentStatusInDB = async ({
  orderId,
  to,
  gatewayPaymentId,
}: {
  orderId: string;
  to: "SUCCESS" | "FAILED";
  gatewayPaymentId?: string;
}): Promise<{
  data?: { payment: PaymentModel; transitioned: boolean };
  error?: string;
}> => {
  try {
    const safeOrderId = asNonEmptyString(orderId);
    if (!safeOrderId) {
      return { error: "Invalid order ID" };
    }

    const updated = await Payment.findOneAndUpdate(
      {
        orderId: { $eq: safeOrderId },
        status: { $in: ALLOWED_PREVIOUS_STATUS[to] },
      },
      {
        $set: {
          status: to,
          ...(gatewayPaymentId && { paymentId: gatewayPaymentId }),
          ...(to === "SUCCESS" && { fulfillmentStatus: "PENDING" }),
        },
      },
      { new: true },
    );
    if (updated) {
      return { data: { payment: updated, transitioned: true } };
    }

    const current = await Payment.findOne({ orderId: { $eq: safeOrderId } });
    if (!current) {
      return { error: "Payment not found" };
    }
    return { data: { payment: current, transitioned: false } };
  } catch (error) {
    logDbError("transitionPaymentStatusInDB", error, { orderId, to });
    return { error: "Failed to update payment status" };
  }
};

/**
 * Claims the right to fulfil a successful payment. Returns null when it is
 * already fulfilled, predates fulfillment tracking, or another process holds an
 * unexpired claim.
 */
const claimPaymentFulfillmentInDB = async (
  orderId: string,
  lockMs: number,
): Promise<PaymentModel | null> => {
  const now = new Date();
  return Payment.findOneAndUpdate(
    {
      orderId,
      status: "SUCCESS",
      fulfillmentStatus: { $in: ["PENDING", "FAILED"] },
      $or: [
        { fulfillmentLockedUntil: null },
        { fulfillmentLockedUntil: { $lte: now } },
      ],
    },
    { $set: { fulfillmentLockedUntil: new Date(now.getTime() + lockMs) } },
    { new: true },
  );
};

const finishPaymentFulfillmentInDB = async (
  orderId: string,
  result: { ok: true } | { ok: false; error: string },
): Promise<void> => {
  await Payment.updateOne(
    { orderId },
    result.ok
      ? {
          $set: { fulfillmentStatus: "DONE", fulfilledAt: new Date() },
          $unset: { fulfillmentLockedUntil: 1, fulfillmentError: 1 },
        }
      : {
          $set: {
            fulfillmentStatus: "FAILED",
            fulfillmentError: result.error.slice(0, 500),
          },
          $unset: { fulfillmentLockedUntil: 1 },
        },
  );
};

/** Legacy PrepYatra subscriptions were stored before `productType` existed. */
const subscriptionProductFilter = (productType: ProductType | string) => ({
  $or: [
    { productType: { $eq: productType } },
    ...(productType === "PREPYATRA"
      ? [{ productType: { $exists: false } }]
      : []),
  ],
});

/**
 * Returns `{ data: { purchased: true } }` when the user has paid access.
 * App-wide products (Prep Yatra, DSA Yatra, On-Campus) need an active Access
 * Record that hasn't ended; item products need a SUCCESS payment for that item.
 * Unpaid users — no record, PENDING, FAILED, expired, revoked — get
 * `{ data: { purchased: false } }`.
 * Use `isPaymentStatusQueryFailure` from `@/lib/utils` before treating `error` as fatal.
 */
const checkPaymentStatusFromDB = async (
  userId: string,
  productId: string,
  productType?: string,
): Promise<DatabaseQueryResponseType> => {
  try {
    const safeUserId = asNonEmptyString(userId);
    const safeProductId = asNonEmptyString(productId);
    const safeProductType =
      productType === undefined ? undefined : asNonEmptyString(productType);
    if (
      !safeUserId ||
      !safeProductId ||
      (productType !== undefined && !safeProductType)
    ) {
      return { error: "Invalid payment lookup parameters" };
    }

    if (safeProductType && hasAccessRecords(safeProductType)) {
      const active = await Subscription.exists({
        userId: { $eq: safeUserId },
        isActive: true,
        expiryDate: { $gt: new Date() },
        ...subscriptionProductFilter(safeProductType),
      });
      return {
        data: active
          ? { purchased: true, accessType: "SUBSCRIPTION" }
          : { purchased: false },
      };
    }

    const paid = await Payment.exists({
      user: { $eq: safeUserId },
      productId: { $eq: safeProductId },
      ...(safeProductType && { productType: { $eq: safeProductType } }),
      status: "SUCCESS",
    });
    return {
      data: paid
        ? { purchased: true, accessType: "DIRECT_PAYMENT" }
        : { purchased: false },
    };
  } catch (error) {
    logDbError("checkPaymentStatusFromDB", error, { productId, productType });
    return {
      error: "Failed to check payment status",
      details: error,
    };
  }
};

/** Latest expiry among the user's active subscriptions for a product, for stacking renewals. */
const getLatestSubscriptionExpiryFromDB = async (
  userId: string,
  productType: string,
): Promise<Date | null> => {
  const latest = await Subscription.findOne({
    userId,
    isActive: true,
    expiryDate: { $gt: new Date() },
    ...subscriptionProductFilter(productType),
  })
    .sort({ expiryDate: -1 })
    .select({ expiryDate: 1 })
    .lean();
  return latest?.expiryDate ? new Date(latest.expiryDate) : null;
};

/** Idempotent per order: a repeated call for the same order never adds a second period. */
const createSubscriptionForOrderInDB = async (subscription: {
  orderId: string;
  userId: string;
  productType: string;
  planKey: string;
  type: string;
  amount: number;
  duration: number;
  startDate: Date;
  expiryDate: Date;
  features: string[];
  source: AccessRecordSource;
}): Promise<void> => {
  try {
    await Subscription.updateOne(
      { orderId: subscription.orderId },
      { $setOnInsert: { ...subscription, isActive: true } },
      { upsert: true },
    );
  } catch (error) {
    // A concurrent upsert for the same order won the unique index race.
    if ((error as { code?: number })?.code === 11000) return;
    throw error;
  }
};

export {
  addPaymentToDB,
  checkPaymentStatusFromDB,
  claimPaymentFulfillmentInDB,
  createSubscriptionForOrderInDB,
  finishPaymentFulfillmentInDB,
  getLatestSubscriptionExpiryFromDB,
  getPaymentByOrderIdFromDB,
  transitionPaymentStatusInDB,
};
