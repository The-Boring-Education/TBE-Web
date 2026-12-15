import { LIFETIME_EXPIRY } from "@/lib/constants/database";
import type { DatabaseQueryResponseType } from "@/lib/interfaces";
import { logger } from "@/lib/utils/logger";

import { Payment, Subscription, User } from "../models";

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Learners whose email contains `term`; capped so a vague search stays cheap. */
const findUserIdsByEmail = async (term: string) =>
  (
    await User.find({
      email: { $regex: escapeRegex(term), $options: "i" },
    })
      .select("_id")
      .limit(500)
      .lean()
  ).map((user) => user._id);

const toLearner = (user: unknown) => {
  if (!user || typeof user !== "object" || !("_id" in user)) return null;
  const { _id, name, email } = user as {
    _id: unknown;
    name?: string;
    email?: string;
  };
  return { id: String(_id), name: name ?? "", email: email ?? "" };
};

export interface AdminPaymentFilters {
  productTypes: readonly string[];
  status?: string;
  fulfillmentStatus?: string;
  search?: string;
  page: number;
  limit: number;
}

/** Orders for the admin Purchases page, newest first, paged in the database. */
export const getAdminPaymentsFromDB = async ({
  productTypes,
  status,
  fulfillmentStatus,
  search,
  page,
  limit,
}: AdminPaymentFilters): Promise<DatabaseQueryResponseType> => {
  try {
    const filter: Record<string, unknown> = {
      productType: { $in: [...productTypes] },
    };
    if (typeof status === "string" && status) {
      filter.status = { $eq: status };
    }
    if (typeof fulfillmentStatus === "string" && fulfillmentStatus) {
      filter.fulfillmentStatus = { $eq: fulfillmentStatus };
    }
    const term = typeof search === "string" ? search.trim() : "";
    if (term) {
      filter.$or = [
        { orderId: { $eq: term } },
        { user: { $in: await findUserIdsByEmail(term) } },
      ];
    }

    const [payments, total] = await Promise.all([
      Payment.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate("user", "name email")
        .lean(),
      Payment.countDocuments(filter),
    ]);

    return {
      data: {
        rows: payments.map((payment) => ({
          id: String(payment._id),
          orderId: payment.orderId,
          learner: toLearner(payment.user),
          productType: payment.productType,
          planKey: payment.productId,
          amount: payment.amount,
          couponCode: payment.couponCode ?? null,
          status: payment.status,
          fulfillmentStatus: payment.fulfillmentStatus ?? null,
          fulfillmentError: payment.fulfillmentError ?? null,
          createdAt: payment.createdAt,
        })),
        total,
        page,
        limit,
      },
    };
  } catch (error) {
    logger.error("DB: getAdminPaymentsFromDB failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { error: "Failed to list payments" };
  }
};

export type AccessRecordStatus = "ACTIVE" | "REVOKED" | "ENDED";

const accessRecordStatus = (
  record: { isActive?: boolean; revokedAt?: Date; expiryDate?: Date },
  now: Date,
): AccessRecordStatus => {
  if (record.revokedAt) return "REVOKED";
  return record.isActive && record.expiryDate && record.expiryDate > now
    ? "ACTIVE"
    : "ENDED";
};

const grantsAccessNow = (now: Date) => ({
  isActive: true,
  expiryDate: { $gt: now },
});

export interface AdminAccessRecordFilters {
  productTypes: readonly string[];
  search?: string;
  /** Also list records that no longer give access (revoked or ended). */
  includeRevoked: boolean;
  page: number;
  limit: number;
}

/** Access Records of one-time products for the admin Access holders tab, newest first. */
export const getAdminAccessRecordsFromDB = async ({
  productTypes,
  search,
  includeRevoked,
  page,
  limit,
}: AdminAccessRecordFilters): Promise<DatabaseQueryResponseType> => {
  try {
    const now = new Date();
    const filter: Record<string, unknown> = {
      productType: { $in: productTypes },
      ...(includeRevoked ? {} : grantsAccessNow(now)),
    };
    const term = search?.trim();
    if (term) filter.userId = { $in: await findUserIdsByEmail(term) };

    const [records, total] = await Promise.all([
      Subscription.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate("userId", "name email")
        .lean(),
      Subscription.countDocuments(filter),
    ]);

    return {
      data: {
        rows: records.map((record) => ({
          id: String(record._id),
          learner: toLearner(record.userId),
          productType: record.productType,
          source: record.source ?? null,
          orderId: record.orderId ?? null,
          grantedBy: record.grantedBy ?? null,
          note: record.note ?? null,
          startDate: record.startDate,
          expiryDate: record.expiryDate,
          status: accessRecordStatus(record, now),
          revokedAt: record.revokedAt ?? null,
          revokedBy: record.revokedBy ?? null,
          revokeNote: record.revokeNote ?? null,
        })),
        total,
        page,
        limit,
      },
    };
  } catch (error) {
    logger.error("DB: getAdminAccessRecordsFromDB failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { error: "Failed to list access holders" };
  }
};

export type GrantAccessOutcome =
  "GRANTED" | "USER_NOT_FOUND" | "ALREADY_HAS_ACCESS";

/**
 * Gives an existing learner Lifetime Access to a one-time product. Creates
 * nothing when the email has no account or the learner already has access.
 */
export const grantProductAccessInDB = async ({
  email,
  productType,
  grantedBy,
  note,
}: {
  email: string;
  productType: string;
  grantedBy: string;
  note: string;
}): Promise<DatabaseQueryResponseType> => {
  try {
    const user = await User.findOne({
      email: { $regex: `^${escapeRegex(email.trim())}$`, $options: "i" },
    })
      .select("_id name email")
      .lean();
    if (!user) return { data: { outcome: "USER_NOT_FOUND" } };

    const now = new Date();
    const learner = toLearner(user);
    if (
      await Subscription.exists({
        userId: user._id,
        productType,
        ...grantsAccessNow(now),
      })
    ) {
      return { data: { outcome: "ALREADY_HAS_ACCESS", learner } };
    }

    const record = await Subscription.create({
      userId: user._id,
      productType,
      type: "Lifetime",
      amount: 0,
      duration: 0,
      startDate: now,
      expiryDate: LIFETIME_EXPIRY,
      isActive: true,
      features: [],
      source: "ADMIN_GRANT",
      grantedBy,
      note,
    });
    return {
      data: { outcome: "GRANTED", learner, recordId: String(record._id) },
    };
  } catch (error) {
    logger.error("DB: grantProductAccessInDB failed", {
      productType,
      error: error instanceof Error ? error.message : String(error),
    });
    return { error: "Failed to grant access" };
  }
};

/**
 * Ends every active Access Record a learner has for a product and records who,
 * when and why. Payments are left as they are.
 */
export const revokeProductAccessInDB = async ({
  userId,
  productType,
  revokedBy,
  note,
}: {
  userId: string;
  productType: string;
  revokedBy: string;
  note: string;
}): Promise<DatabaseQueryResponseType> => {
  try {
    const result = await Subscription.updateMany(
      { userId, productType, isActive: true },
      {
        $set: {
          isActive: false,
          revokedAt: new Date(),
          revokedBy,
          revokeNote: note,
        },
      },
    );
    return { data: { revoked: result.modifiedCount } };
  } catch (error) {
    logger.error("DB: revokeProductAccessInDB failed", {
      productType,
      error: error instanceof Error ? error.message : String(error),
    });
    return { error: "Failed to revoke access" };
  }
};
