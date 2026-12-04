/**
 * The seam between TBE payments and a payment gateway. The payments module only
 * talks to this interface; Cashfree is the production adapter (`./cashfree`),
 * tests pass a fake. Amounts are INR rupees (Cashfree `order_amount`).
 */

export type GatewayOutcome = "SUCCESS" | "FAILED" | "PENDING";

export interface GatewayPaymentEvent {
  orderId: string;
  outcome: GatewayOutcome;
  gatewayPaymentId?: string;
}

export interface GatewayCheckoutRequest {
  orderId: string;
  amount: number;
  customer: { id: string; name: string; email: string };
  returnUrl: string;
}

export type GatewayCheckoutResult =
  | { ok: true; paymentSessionId: string; paymentLink: string }
  | { ok: false; message: string };

export type GatewayWebhookResult =
  | { kind: "payment"; event: GatewayPaymentEvent }
  /** Signed and well-formed, but not a payment event we act on (refunds, settlements). */
  | { kind: "ignored" }
  | { kind: "unauthorized"; message: string }
  | { kind: "malformed"; message: string };

export interface PaymentGateway {
  readonly name: string;
  createCheckout(
    request: GatewayCheckoutRequest,
  ): Promise<GatewayCheckoutResult>;
  /** Live state of an order; null when the gateway cannot tell us. */
  fetchOrderOutcome(orderId: string): Promise<GatewayOutcome | null>;
  /** Verifies the signature over the raw body, then parses the event. */
  readWebhook(
    rawBody: string,
    headers: Record<string, string | string[] | undefined>,
  ): GatewayWebhookResult;
}
