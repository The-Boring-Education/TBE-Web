/**
 * Payments module. Routes call only these functions; Cashfree sits behind the
 * `PaymentGateway` seam and product rules come from `PRODUCT_CATALOG`
 * (@tbe/constants). See docs/payments.md.
 */
export {
  applyDsaTopicGroupsPaywall,
  applyInterviewSheetPaywall,
  hasDsaAccess,
  hasInterviewSheetAccess,
  lockPremiumSheetQuestions,
  ownsOneTimeProduct,
} from "./access";
export { cashfreeGateway } from "./cashfree";
export { fulfillPayment, LIFETIME_EXPIRY } from "./fulfillment";
export type {
  GatewayOutcome,
  GatewayPaymentEvent,
  PaymentGateway,
} from "./gateway";
export type {
  SettleResult,
  StartCheckoutInput,
  StartCheckoutResult,
} from "./orders";
export {
  FREE_ORDER_GATEWAY,
  generateOrderId,
  refreshOrder,
  settleOrder,
  startCheckout,
} from "./orders";
export { readPaymentAnalyticsIds, trackPurchase } from "./purchaseAnalytics";
export { resolveAuthoritativeOrderAmount } from "./resolveOrderAmount";
export { selectPaymentGateway } from "./selectGateway";
