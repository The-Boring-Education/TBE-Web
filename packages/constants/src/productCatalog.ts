import type { ProductType } from "./database";

/**
 * Single source of truth for how each product is sold. API pricing, payment
 * fulfillment and access checks, and the Platform checkout UI all read this
 * table — adding a product means adding one entry here (plus `SubscriptionPlan`
 * rows when it is plan-priced). See docs/payments.md.
 */

/** ONE_TIME: a successful payment unlocks the item forever. SUBSCRIPTION: access lasts until the plan expires. */
export type ProductAccessType = "ONE_TIME" | "SUBSCRIPTION";

/** Where the API reads the authoritative price (never from the client). */
export type ProductPricingSource =
  "INTERVIEW_SHEET" | "COURSE" | "SUBSCRIPTION_PLAN";

/** What the API does once a payment succeeds. ACCESS_RECORD: write an Access Record for an app-wide product. */
export type ProductFulfillment =
  "SHEET_ENROLLMENT" | "COURSE_ENROLLMENT" | "ACCESS_RECORD" | "NONE";

export interface ProductCatalogEntry {
  accessType: ProductAccessType;
  pricing: ProductPricingSource;
  fulfillment: ProductFulfillment;
  /** Offered on Platform `/checkout`. */
  checkout: boolean;
}

export const PRODUCT_CATALOG: Record<ProductType, ProductCatalogEntry> = {
  INTERVIEW_SHEET: {
    accessType: "ONE_TIME",
    pricing: "INTERVIEW_SHEET",
    fulfillment: "SHEET_ENROLLMENT",
    checkout: true,
  },
  SHIKSHA: {
    accessType: "ONE_TIME",
    pricing: "COURSE",
    fulfillment: "COURSE_ENROLLMENT",
    checkout: true,
  },
  PROJECTS: {
    accessType: "ONE_TIME",
    pricing: "SUBSCRIPTION_PLAN",
    fulfillment: "NONE",
    checkout: false,
  },
  PREPYATRA: {
    accessType: "SUBSCRIPTION",
    pricing: "SUBSCRIPTION_PLAN",
    fulfillment: "ACCESS_RECORD",
    checkout: true,
  },
  DSA_YATRA: {
    accessType: "ONE_TIME",
    pricing: "SUBSCRIPTION_PLAN",
    fulfillment: "ACCESS_RECORD",
    checkout: true,
  },
  ONCAMPUS: {
    accessType: "ONE_TIME",
    pricing: "SUBSCRIPTION_PLAN",
    fulfillment: "ACCESS_RECORD",
    checkout: true,
  },
  WEBINAR: {
    accessType: "ONE_TIME",
    pricing: "SUBSCRIPTION_PLAN",
    fulfillment: "NONE",
    checkout: false,
  },
  GENERAL: {
    accessType: "ONE_TIME",
    pricing: "SUBSCRIPTION_PLAN",
    fulfillment: "NONE",
    checkout: false,
  },
};

export const isCatalogProductType = (value: unknown): value is ProductType =>
  typeof value === "string" &&
  Object.prototype.hasOwnProperty.call(PRODUCT_CATALOG, value);

/** App-wide products (Prep Yatra, DSA Yatra, On-Campus): access lives in Access Records and each has its own app. */
export const hasAccessRecords = (value: unknown): boolean =>
  isCatalogProductType(value) &&
  PRODUCT_CATALOG[value].fulfillment === "ACCESS_RECORD";

export const isCheckoutProduct = (value: unknown): boolean =>
  isCatalogProductType(value) && PRODUCT_CATALOG[value].checkout;
