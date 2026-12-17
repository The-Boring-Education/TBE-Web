export type PlanAccessType = "ONE_TIME" | "SUBSCRIPTION";

export interface SubscriptionPlan {
  _id: string;
  productType: string;
  planKey: string;
  planUuid?: string;
  displayName: string;
  description: string;
  amountInr: number;
  originalAmountInr: number;
  accessType: PlanAccessType;
  durationMonths: number;
  features: string[];
  isPopular: boolean;
  isActive: boolean;
  sortOrder: number;
  /** Learners can see and buy it (from the API's sellable rule). */
  isSellable: boolean;
}

/** Body item for `POST /admin/subscription-plans`; omitted fields keep their stored value. */
export interface PlanPayload {
  productType: string;
  planKey: string;
  amountInr: number;
  originalAmountInr?: number;
  displayName?: string;
  description?: string;
  accessType?: PlanAccessType;
  durationMonths?: number;
  features?: string[];
  isPopular?: boolean;
  isActive?: boolean;
  sortOrder?: number;
}

export const PLAN_PRODUCT_LABELS: Record<string, string> = {
  DSA_YATRA: "DSA Yatra",
  ONCAMPUS: "On-Campus",
  PREPYATRA: "Prep Yatra",
  PROJECTS: "Projects",
  WEBINAR: "Webinar",
  GENERAL: "General",
};
