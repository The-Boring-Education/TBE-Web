export type OneTimeProductType = "DSA_YATRA" | "ONCAMPUS";

export const ONE_TIME_PRODUCT_LABELS: Record<OneTimeProductType, string> = {
  DSA_YATRA: "DSA Yatra",
  ONCAMPUS: "On-Campus",
};

export type PaymentStatus = "PENDING" | "SUCCESS" | "FAILED" | "REFUNDED";

export type PaymentFulfillmentStatus = "PENDING" | "DONE" | "FAILED";

export interface PurchaseLearner {
  id: string;
  name: string;
  email: string;
}

export interface PaymentRow {
  id: string;
  orderId: string;
  learner: PurchaseLearner | null;
  productType: OneTimeProductType;
  planKey: string;
  amount: number;
  couponCode: string | null;
  status: PaymentStatus;
  fulfillmentStatus: PaymentFulfillmentStatus | null;
  fulfillmentError: string | null;
  createdAt: string;
}

export interface PagedResult<T> {
  rows: T[];
  total: number;
  page: number;
  limit: number;
}

export interface PaymentFilters {
  productType?: OneTimeProductType;
  status?: PaymentStatus;
  fulfillmentStatus?: PaymentFulfillmentStatus;
  q?: string;
  page: number;
  limit: number;
}
