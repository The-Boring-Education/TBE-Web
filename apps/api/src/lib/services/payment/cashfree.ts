import { getCashfreePgBaseUrl, paymentConfig } from "@tbe/constants";
import crypto from "crypto";

import {
  extractCashfreeErrorDetails,
  getCashfreeConfigSnapshot,
  sanitizeCashfreeGatewayBody,
} from "@/lib/utils/cashfreeDiagnostics";
import { logger } from "@/lib/utils/logger";

import type {
  GatewayCheckoutRequest,
  GatewayCheckoutResult,
  GatewayOutcome,
  GatewayWebhookResult,
  PaymentGateway,
} from "./gateway";

const API_VERSION = "2022-09-01";

const readJson = async (response: Response): Promise<unknown> => {
  try {
    return await response.json();
  } catch {
    return {};
  }
};

const firstHeader = (
  value: string | string[] | undefined,
): string | undefined => (Array.isArray(value) ? value[0] : value);

const constantTimeEquals = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

/** Cashfree signs `timestamp + rawBody` with the secret key (HMAC-SHA256, base64). */
export const signCashfreeWebhook = (
  rawBody: string,
  timestamp: string,
  secret: string,
): string =>
  crypto
    .createHmac("sha256", secret)
    .update(timestamp + rawBody)
    .digest("base64");

/** Per-attempt payment statuses. A dropped or failed attempt can still be followed by a successful one. */
const mapPaymentStatus = (status: unknown): GatewayOutcome => {
  if (status === "SUCCESS") return "SUCCESS";
  if (
    status === "FAILED" ||
    status === "USER_DROPPED" ||
    status === "CANCELLED" ||
    status === "VOID"
  ) {
    return "FAILED";
  }
  return "PENDING";
};

/** Order-level statuses from GET /orders/{id}. */
const mapOrderStatus = (status: unknown): GatewayOutcome => {
  if (status === "PAID") return "SUCCESS";
  if (status === "EXPIRED" || status === "TERMINATED") return "FAILED";
  return "PENDING";
};

const asRecord = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : undefined;

const hostedCheckoutLink = (paymentSessionId: string): string => {
  const pg = getCashfreePgBaseUrl();
  const hostBase = pg.endsWith("/pg") ? pg.slice(0, -3) : pg;
  return `${hostBase}/checkout?paymentSessionId=${encodeURIComponent(paymentSessionId)}`;
};

const createCheckout = async ({
  orderId,
  amount,
  customer,
  returnUrl,
}: GatewayCheckoutRequest): Promise<GatewayCheckoutResult> => {
  const clientId = paymentConfig.CASHFREE_CLIENT_ID;
  const secretKey = paymentConfig.CASHFREE_SECRET_KEY;
  const diagnostics = getCashfreeConfigSnapshot();
  const requestMeta = { ...diagnostics, orderId, orderAmount: amount };

  if (!clientId || !secretKey) {
    logger.error("Cashfree create order skipped — credentials missing", {
      ...requestMeta,
      clientIdConfigured: Boolean(clientId),
      secretConfigured: Boolean(secretKey),
    });
    return { ok: false, message: "Payment gateway is not configured" };
  }

  if (diagnostics.modeUrlMismatch) {
    logger.warn("Cashfree mode and CASHFREE_BASE_URL disagree", requestMeta);
  }

  let response: Response;
  try {
    response = await fetch(`${getCashfreePgBaseUrl()}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-client-id": clientId,
        "x-client-secret": secretKey,
        "x-api-version": API_VERSION,
      },
      body: JSON.stringify({
        order_id: orderId,
        order_amount: amount,
        order_currency: "INR",
        customer_details: {
          customer_id: customer.id,
          customer_name: customer.name,
          customer_email: customer.email,
          // Cashfree requires a phone; TBE does not collect one at checkout.
          customer_phone: "0000000000",
        },
        order_meta: { return_url: returnUrl },
      }),
    });
  } catch (error) {
    logger.error("Cashfree create order request failed", {
      ...requestMeta,
      error: error instanceof Error ? error.message : String(error),
    });
    return { ok: false, message: "Payment gateway is unreachable" };
  }

  const data = await readJson(response);
  const sessionId = asRecord(data)?.payment_session_id;

  if (!response.ok || typeof sessionId !== "string" || !sessionId) {
    const details = extractCashfreeErrorDetails(data);
    logger.warn("Cashfree create order rejected", {
      ...requestMeta,
      httpStatus: response.status,
      gatewayMessage: details.message,
      gatewayCode: details.code,
      gatewayType: details.type,
      gatewayHelp: details.help,
      gatewayBody: sanitizeCashfreeGatewayBody(data),
    });
    const base = "Failed to create order with payment gateway";
    return {
      ok: false,
      message: details.message
        ? `${base}: ${details.message}`
        : `${base} (HTTP ${response.status})`,
    };
  }

  logger.info("Cashfree create order accepted", {
    orderId,
    httpStatus: response.status,
    mode: diagnostics.mode,
  });

  return {
    ok: true,
    paymentSessionId: sessionId,
    paymentLink: hostedCheckoutLink(sessionId),
  };
};

const fetchOrderOutcome = async (
  orderId: string,
): Promise<GatewayOutcome | null> => {
  const clientId = paymentConfig.CASHFREE_CLIENT_ID;
  const secretKey = paymentConfig.CASHFREE_SECRET_KEY;
  const base = getCashfreePgBaseUrl();
  if (!clientId || !secretKey || !base) return null;

  try {
    const response = await fetch(
      `${base}/orders/${encodeURIComponent(orderId)}`,
      {
        method: "GET",
        headers: {
          "x-client-id": clientId,
          "x-client-secret": secretKey,
          "x-api-version": API_VERSION,
        },
      },
    );
    if (!response.ok) {
      logger.warn("Cashfree order fetch failed", {
        orderId,
        httpStatus: response.status,
      });
      return null;
    }
    return mapOrderStatus(asRecord(await readJson(response))?.order_status);
  } catch (error) {
    logger.warn("Cashfree order fetch errored", {
      orderId,
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
};

export const readSignedWebhook = (
  rawBody: string,
  headers: Record<string, string | string[] | undefined>,
  secret: string,
): GatewayWebhookResult => {
  const signature = firstHeader(headers["x-webhook-signature"]);
  const timestamp = firstHeader(headers["x-webhook-timestamp"]);
  if (!signature || !timestamp) {
    return { kind: "unauthorized", message: "Missing webhook signature" };
  }
  if (
    !constantTimeEquals(
      signature,
      signCashfreeWebhook(rawBody, timestamp, secret),
    )
  ) {
    return { kind: "unauthorized", message: "Invalid webhook signature" };
  }

  let payload: Record<string, unknown> | undefined;
  try {
    payload = asRecord(JSON.parse(rawBody));
  } catch {
    return { kind: "malformed", message: "Invalid JSON payload" };
  }

  const type = typeof payload?.type === "string" ? payload.type : "";
  const data = asRecord(payload?.data);
  const order = asRecord(data?.order);
  const payment = asRecord(data?.payment);

  if (!order || !payment) {
    // Refund, settlement and dispute webhooks carry no payment attempt.
    return type && !type.startsWith("PAYMENT_")
      ? { kind: "ignored" }
      : { kind: "malformed", message: "Missing order or payment in payload" };
  }

  const orderId = order.order_id ?? order.orderId;
  const status = payment.payment_status ?? payment.status;
  if (typeof orderId !== "string" || !orderId || typeof status !== "string") {
    return {
      kind: "malformed",
      message: "Missing order_id or payment_status in payload",
    };
  }

  const gatewayPaymentId =
    payment.cf_payment_id ?? payment.gateway_payment_id ?? payment.payment_id;

  return {
    kind: "payment",
    event: {
      orderId,
      outcome: mapPaymentStatus(status),
      ...(gatewayPaymentId != null && gatewayPaymentId !== ""
        ? { gatewayPaymentId: String(gatewayPaymentId) }
        : {}),
    },
  };
};

export const cashfreeGateway: PaymentGateway = {
  name: "CASHFREE",
  createCheckout,
  fetchOrderOutcome,
  readWebhook(rawBody, headers) {
    const secret = paymentConfig.CASHFREE_SECRET_KEY;
    if (!secret) {
      logger.error("Cashfree webhook rejected — CASHFREE_SECRET_KEY not set");
      return { kind: "unauthorized", message: "Webhook secret not configured" };
    }
    return readSignedWebhook(rawBody, headers, secret);
  },
};
