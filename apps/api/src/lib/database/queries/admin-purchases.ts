import type { DatabaseQueryResponseType } from "@/lib/interfaces";
import { logger } from "@/lib/utils/logger";

import { Payment, User } from "../models";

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
      productType: { $in: productTypes },
    };
    if (status) filter.status = status;
    if (fulfillmentStatus) filter.fulfillmentStatus = fulfillmentStatus;
    const term = search?.trim();
    if (term) {
      filter.$or = [
        { orderId: term },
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
