import crypto from "crypto";

import { envConfig } from "@/lib/constants";
import type { ProductType } from "@/lib/constants/database";
import {
  addPaymentToDB,
  claimPaymentFulfillmentInDB,
  finishPaymentFulfillmentInDB,
  getPaymentByOrderIdFromDB,
  incrementCouponUsageFromDB,
  transitionPaymentStatusInDB,
} from "@/lib/database";
import type { PaymentModel } from "@/lib/interfaces";
import { logger } from "@/lib/utils/logger";
import { captureAPIError } from "@/lib/utils/sentry";

import { ownsOneTimeProduct } from "./access";
import { fulfillPayment } from "./fulfillment";
import type { GatewayPaymentEvent, PaymentGateway } from "./gateway";
import { readPaymentAnalyticsIds, trackPurchase } from "./purchaseAnalytics";
import { resolveAuthoritativeOrderAmount } from "./resolveOrderAmount";
import { selectPaymentGateway } from "./selectGateway";

/** Long enough for an enrollment to finish; short enough that a crashed worker does not block retries for long. */
const FULFILLMENT_LOCK_MS = 60_000;

export const FREE_ORDER_GATEWAY = "COUPON";

export const generateOrderId = (): string =>
  `order_${Date.now()}_${crypto.randomBytes(8).toString("hex")}`;

/** Cashfree only accepts an absolute return URL; it lands on the Platform status page. */
const paymentReturnUrl = (orderId: string, next?: string): string | null => {
  const base = envConfig.PLATFORM_URL.trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(base)) return null;
  const params = new URLSearchParams({ order_id: orderId });
  if (next?.startsWith("/shiksha/") && !next.includes("\\")) {
    params.set("next", next);
  }
  return `${base}/payment/status?${params}`;
};

export interface StartCheckoutInput {
  userId: string;
  productType: ProductType;
  productId: string;
  couponCode?: string;
  next?: string;
  customer: { name: string; email: string };
  /** Raw GA4 client/session ids from checkout; validated and stored on Payment. */
  analytics?: unknown;
}

export type StartCheckoutResult =
  | {
      ok: true;
      free: false;
      orderId: string;
      amount: number;
      paymentSessionId: string;
      paymentLink: string;
    }
  | { ok: true; free: true; orderId: string; amount: 0 }
  | {
      ok: false;
      reason: "INVALID" | "ALREADY_OWNED" | "GATEWAY" | "INTERNAL";
      message: string;
    };

export type SettleResult =
  | { kind: "settled"; payment: PaymentModel; transitioned: boolean }
  | { kind: "not_found" }
  | { kind: "error"; message: string };

const fulfillOnce = async (orderId: string): Promise<void> => {
  const claimed = await claimPaymentFulfillmentInDB(
    orderId,
    FULFILLMENT_LOCK_MS,
  );
  if (!claimed) return;

  const result = await fulfillPayment(claimed);
  if (!result.ok) {
    logger.error("Payment fulfillment failed", {
      orderId,
      productType: claimed.productType,
      error: result.error,
    });
    captureAPIError(
      new Error(`Payment fulfillment failed: ${result.error}`),
      "payments/fulfillment",
      "INTERNAL",
      500,
      { orderId, productType: claimed.productType },
    );
  }
  await finishPaymentFulfillmentInDB(orderId, result);
};

/**
 * Applies a gateway outcome to an order: the single path for webhooks, status
 * polling and free orders. Safe to call any number of times, in any order.
 */
export const settleOrder = async (
  event: GatewayPaymentEvent,
  analyticsSource:
    "payment_webhook" | "payment_order_status" = "payment_webhook",
): Promise<SettleResult> => {
  if (event.outcome === "PENDING") {
    const { data } = await getPaymentByOrderIdFromDB(event.orderId);
    return data
      ? { kind: "settled", payment: data as PaymentModel, transitioned: false }
      : { kind: "not_found" };
  }

  const { data, error } = await transitionPaymentStatusInDB({
    orderId: event.orderId,
    to: event.outcome,
    gatewayPaymentId: event.gatewayPaymentId,
  });
  if (!data) {
    return error === "Payment not found"
      ? { kind: "not_found" }
      : { kind: "error", message: error ?? "Failed to settle order" };
  }

  const { payment, transitioned } = data;
  if (transitioned && payment.status === "SUCCESS") {
    if (payment.appliedCoupon) {
      await incrementCouponUsageFromDB(String(payment.appliedCoupon));
    }
    await trackPurchase(payment, analyticsSource);
  }
  if (payment.status === "SUCCESS") {
    await fulfillOnce(payment.orderId);
  }
  return { kind: "settled", payment, transitioned };
};

/** Prices the order on the server, then hands the buyer to the gateway (or settles a free order). */
export const startCheckout = async (
  input: StartCheckoutInput,
  gateway: PaymentGateway = selectPaymentGateway(),
): Promise<StartCheckoutResult> => {
  const { userId, productType, productId } = input;

  let alreadyOwned: boolean;
  try {
    alreadyOwned = await ownsOneTimeProduct(userId, productType, productId);
  } catch (error) {
    logger.error("Checkout access check failed", { productId, error });
    return {
      ok: false,
      reason: "INTERNAL",
      message: "Unable to verify access",
    };
  }
  if (alreadyOwned) {
    return {
      ok: false,
      reason: "ALREADY_OWNED",
      message: "You already own this product",
    };
  }

  const priced = await resolveAuthoritativeOrderAmount({
    productType,
    productId,
    couponCode: input.couponCode,
    userId,
  });
  if (!priced.ok) {
    return { ok: false, reason: "INVALID", message: priced.error };
  }

  const { finalAmount, appliedCoupon, couponCode, gatewayFee } = priced.data;
  const orderId = generateOrderId();
  const record = {
    userId,
    productId,
    productType,
    orderId,
    ...(appliedCoupon && { appliedCoupon }),
    ...(couponCode && { couponCode }),
    ...readPaymentAnalyticsIds(input.analytics),
  };

  if (finalAmount <= 0) {
    const { error } = await addPaymentToDB({
      ...record,
      amount: 0,
      gateway: FREE_ORDER_GATEWAY,
    });
    if (error) {
      return { ok: false, reason: "INTERNAL", message: "Failed to save order" };
    }
    const settled = await settleOrder(
      { orderId, outcome: "SUCCESS" },
      "payment_order_status",
    );
    if (settled.kind !== "settled" || settled.payment.status !== "SUCCESS") {
      return {
        ok: false,
        reason: "INTERNAL",
        message: "Failed to settle order",
      };
    }
    return { ok: true, free: true, orderId, amount: 0 };
  }

  const returnUrl = paymentReturnUrl(
    orderId,
    productType === "SHIKSHA" ? input.next : undefined,
  );
  if (!returnUrl) {
    logger.error("Checkout blocked: NEXT_PUBLIC_PLATFORM_URL is not absolute", {
      orderId,
    });
    return {
      ok: false,
      reason: "INTERNAL",
      message: "Payments are misconfigured. Please try again later.",
    };
  }

  const checkout = await gateway.createCheckout({
    orderId,
    amount: finalAmount,
    customer: { id: userId, ...input.customer },
    returnUrl,
  });
  if (!checkout.ok) {
    return { ok: false, reason: "GATEWAY", message: checkout.message };
  }

  const { error } = await addPaymentToDB({
    ...record,
    amount: finalAmount,
    ...(gatewayFee && { gatewayFee }),
    paymentLink: checkout.paymentLink,
    gateway: gateway.name,
  });
  if (error) {
    return { ok: false, reason: "INTERNAL", message: "Failed to save order" };
  }

  return {
    ok: true,
    free: false,
    orderId,
    amount: finalAmount,
    paymentSessionId: checkout.paymentSessionId,
    paymentLink: checkout.paymentLink,
  };
};

/**
 * Brings an order up to date for the buyer's status page: asks the gateway when
 * the webhook has not arrived (or cannot reach localhost) and retries a failed
 * or interrupted fulfillment.
 */
export const refreshOrder = async (
  payment: PaymentModel,
  gateway: PaymentGateway = selectPaymentGateway(),
): Promise<PaymentModel> => {
  if (payment.status === "PENDING" && payment.gateway !== FREE_ORDER_GATEWAY) {
    const outcome = await gateway.fetchOrderOutcome(payment.orderId);
    if (outcome && outcome !== "PENDING") {
      const settled = await settleOrder(
        { orderId: payment.orderId, outcome },
        "payment_order_status",
      );
      if (settled.kind === "settled") return settled.payment;
    }
    return payment;
  }

  if (
    payment.status === "SUCCESS" &&
    (payment.fulfillmentStatus === "PENDING" ||
      payment.fulfillmentStatus === "FAILED")
  ) {
    await fulfillOnce(payment.orderId);
  }
  return payment;
};
