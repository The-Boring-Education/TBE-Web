import { ANALYTICS_EVENTS } from "@tbe/analytics";
import { sendServerEvent } from "@tbe/analytics/server";

import type { PaymentModel } from "@/lib/interfaces";
import { logger } from "@/lib/utils/logger";

const GA_ID_PATTERN = /^[\w.-]{1,64}$/;

export interface PaymentAnalyticsIds {
  analyticsClientId?: string;
  analyticsSessionId?: string;
}

/**
 * Validate the browser GA ids sent with create-order (`body.analytics`). They
 * let the server-side `purchase` join the buyer's GA session and campaign.
 */
export const readPaymentAnalyticsIds = (raw: unknown): PaymentAnalyticsIds => {
  if (!raw || typeof raw !== "object") return {};
  const { clientId, sessionId } = raw as Record<string, unknown>;
  return {
    ...(typeof clientId === "string" && GA_ID_PATTERN.test(clientId)
      ? { analyticsClientId: clientId }
      : {}),
    ...(typeof sessionId === "string" && GA_ID_PATTERN.test(sessionId)
      ? { analyticsSessionId: sessionId }
      : {}),
  };
};

const resolveOwnerId = (payment: PaymentModel): string => {
  const user = payment.user as unknown;
  if (user && typeof user === "object" && "_id" in user) {
    return String((user as { _id: unknown })._id);
  }
  return String(user);
};

/**
 * Send GA4 `purchase` for a payment that just moved to SUCCESS. Call only on
 * that transition; GA4 also de-duplicates `purchase` by `transaction_id`, which
 * covers the webhook / order-status race. Never throws.
 */
export const trackPurchase = async (
  payment: PaymentModel,
  source: "payment_webhook" | "payment_order_status",
): Promise<void> => {
  const result = await sendServerEvent({
    name: ANALYTICS_EVENTS.PURCHASE,
    params: {
      transaction_id: payment.orderId,
      currency: "INR",
      value: payment.amount,
      ...(payment.couponCode ? { coupon: payment.couponCode } : {}),
      items: [
        {
          item_id: payment.productId,
          item_category: payment.productType,
          price: payment.amount,
          quantity: 1,
        },
      ],
      source,
    },
    userId: resolveOwnerId(payment),
    clientId: payment.analyticsClientId,
    sessionId: payment.analyticsSessionId,
  });

  if (!result.ok && !result.skipped) {
    logger.warn("GA4 purchase event failed", {
      orderId: payment.orderId,
      error: result.error,
    });
  }
};
