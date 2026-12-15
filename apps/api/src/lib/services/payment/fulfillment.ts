import { PRODUCT_CATALOG } from "@tbe/constants";

import { LIFETIME_EXPIRY } from "@/lib/constants/database";
import {
  createSubscriptionForOrderInDB,
  enrollInACourse,
  enrollInASheet,
  getEnrolledCourseFromDB,
  getEnrolledSheetFromDB,
  getLatestSubscriptionExpiryFromDB,
  getSubscriptionPlanTermsFromDB,
} from "@/lib/database";
import type { PaymentModel, SubscriptionType } from "@/lib/interfaces";
import { getPYSubscriptionFeaturesByType } from "@/lib/utils";

export type FulfillmentResult = { ok: true } | { ok: false; error: string };

export { LIFETIME_EXPIRY };

const DAY_MS = 24 * 60 * 60 * 1000;

/** 30-day months, matching every subscription sold before plan terms moved to the database. */
const addMonths = (from: Date, months: number): Date =>
  new Date(from.getTime() + months * 30 * DAY_MS);

/** Legacy tier names still drive PrepYatra feature flags: 1-month plans were "3Months", longer ones "5Months". */
const legacySubscriptionType = (durationMonths: number): SubscriptionType => {
  if (durationMonths === 0) return "Lifetime";
  return durationMonths <= 1 ? "3Months" : "5Months";
};

const enrollSheet = async (
  payment: PaymentModel,
): Promise<FulfillmentResult> => {
  const userId = payment.user.toString();
  const sheetId = payment.productId;
  const { data: enrolled } = await getEnrolledSheetFromDB({ userId, sheetId });
  if (enrolled) return { ok: true };

  // enrollInASheet awards the enrollment points itself.
  const { error } = await enrollInASheet({ userId, sheetId });
  return error ? { ok: false, error: String(error) } : { ok: true };
};

const enrollCourse = async (
  payment: PaymentModel,
): Promise<FulfillmentResult> => {
  const userId = payment.user.toString();
  const courseId = payment.productId;
  const { data: enrolled } = await getEnrolledCourseFromDB({
    userId,
    courseId,
  });
  if (enrolled) return { ok: true };

  // enrollInACourse awards the enrollment points itself.
  const { error } = await enrollInACourse({ userId, courseId });
  return error ? { ok: false, error: String(error) } : { ok: true };
};

/**
 * One Access Record per paid order. One-time products get Lifetime Access whatever
 * the plan says; for subscriptions a renewal starts when the current period ends,
 * so paying early never loses days.
 */
const grantAccessRecord = async (
  payment: PaymentModel,
): Promise<FulfillmentResult> => {
  const userId = payment.user.toString();
  const record = {
    orderId: payment.orderId,
    userId,
    productType: payment.productType,
    planKey: payment.productId.trim().toLowerCase(),
    amount: payment.amount,
    source: "PURCHASE" as const,
  };

  if (PRODUCT_CATALOG[payment.productType].accessType === "ONE_TIME") {
    await createSubscriptionForOrderInDB({
      ...record,
      type: "Lifetime",
      duration: 0,
      startDate: new Date(),
      expiryDate: LIFETIME_EXPIRY,
      features: [],
    });
    return { ok: true };
  }

  const terms = await getSubscriptionPlanTermsFromDB(
    payment.productType,
    payment.productId,
  );
  if (!terms) {
    return {
      ok: false,
      error: `No subscription plan for ${payment.productType}/${payment.productId}`,
    };
  }

  const now = new Date();
  const currentExpiry = await getLatestSubscriptionExpiryFromDB(
    userId,
    payment.productType,
  );
  const startDate = currentExpiry && currentExpiry > now ? currentExpiry : now;
  const type = legacySubscriptionType(terms.durationMonths);

  await createSubscriptionForOrderInDB({
    ...record,
    type,
    duration: terms.durationMonths,
    startDate,
    expiryDate:
      terms.durationMonths === 0
        ? LIFETIME_EXPIRY
        : addMonths(startDate, terms.durationMonths),
    features: getPYSubscriptionFeaturesByType(type),
  });
  return { ok: true };
};

/** Grants what a successful payment bought. Safe to call again for the same order. */
export const fulfillPayment = async (
  payment: PaymentModel,
): Promise<FulfillmentResult> => {
  try {
    switch (PRODUCT_CATALOG[payment.productType]?.fulfillment) {
      case "SHEET_ENROLLMENT":
        return await enrollSheet(payment);
      case "COURSE_ENROLLMENT":
        return await enrollCourse(payment);
      case "ACCESS_RECORD":
        return await grantAccessRecord(payment);
      default:
        return { ok: true };
    }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
};
