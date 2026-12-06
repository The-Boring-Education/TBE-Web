import { PRODUCT_CATALOG } from "@tbe/constants";

import { LIFETIME_EXPIRY } from "../../constants/database";

/** App-wide one-time products (DSA Yatra, On-Campus): their Access Records are grandfathered and repaired. */
export const ONE_TIME_ACCESS_PRODUCTS = Object.entries(PRODUCT_CATALOG)
  .filter(
    ([, entry]) =>
      entry.accessType === "ONE_TIME" && entry.fulfillment === "ACCESS_RECORD",
  )
  .map(([productType]) => productType);

export interface BackfillAccessRecord {
  id: string;
  userId: string;
  productType?: string;
  isActive: boolean;
  type?: string;
  expiryDate?: Date;
  source?: string;
}

export interface BackfillPayment {
  orderId: string;
  userId: string;
  productType: string;
  productId: string;
  amount: number;
  createdAt?: Date;
}

export interface AccessRecordConversion {
  recordId: string;
  userId: string;
  productType: string;
  /** Set when the record was time-limited; it becomes Lifetime Access. */
  grandfatheredFromExpiry?: Date;
  /** Set when the record had no source yet. */
  source?: "PURCHASE";
}

export interface AccessRecordCreation {
  userId: string;
  productType: string;
  orderId: string;
  planKey: string;
  amount: number;
  startDate: Date;
}

export interface OneTimeAccessBackfillPlan {
  conversions: AccessRecordConversion[];
  creations: AccessRecordCreation[];
}

const isLifetime = (record: BackfillAccessRecord): boolean =>
  record.type === "Lifetime" &&
  record.expiryDate?.getTime() === LIFETIME_EXPIRY.getTime();

/**
 * Plans the one-time pricing backfill without touching the database:
 * - every active DSA Yatra / On-Campus Access Record becomes Lifetime Access
 *   (grandfathering), keeping its previous end date, and gets a source;
 * - every successful purchase of those products whose learner has no Access
 *   Record for that product gets one (repair).
 * Revoked records are never reactivated, and running it twice changes nothing.
 */
export const planOneTimeAccessBackfill = ({
  records,
  successfulPayments,
}: {
  records: BackfillAccessRecord[];
  successfulPayments: BackfillPayment[];
}): OneTimeAccessBackfillPlan => {
  const conversions: AccessRecordConversion[] = [];
  const learnersWithRecord = new Set<string>();

  for (const record of records) {
    if (
      !record.productType ||
      !ONE_TIME_ACCESS_PRODUCTS.includes(record.productType)
    ) {
      continue;
    }
    learnersWithRecord.add(`${record.userId}:${record.productType}`);
    if (!record.isActive) continue;

    const conversion: AccessRecordConversion = {
      recordId: record.id,
      userId: record.userId,
      productType: record.productType,
    };
    if (!isLifetime(record) && record.expiryDate) {
      conversion.grandfatheredFromExpiry = record.expiryDate;
    }
    if (!record.source) {
      conversion.source = "PURCHASE";
    }
    if (conversion.grandfatheredFromExpiry || conversion.source) {
      conversions.push(conversion);
    }
  }

  const creations: AccessRecordCreation[] = [];
  const oldestFirst = [...successfulPayments].sort(
    (a, b) => (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0),
  );
  for (const payment of oldestFirst) {
    if (!ONE_TIME_ACCESS_PRODUCTS.includes(payment.productType)) continue;
    const key = `${payment.userId}:${payment.productType}`;
    if (learnersWithRecord.has(key)) continue;
    learnersWithRecord.add(key);
    creations.push({
      userId: payment.userId,
      productType: payment.productType,
      orderId: payment.orderId,
      planKey: payment.productId.trim().toLowerCase(),
      amount: payment.amount,
      startDate: payment.createdAt ?? new Date(),
    });
  }

  return { conversions, creations };
};
