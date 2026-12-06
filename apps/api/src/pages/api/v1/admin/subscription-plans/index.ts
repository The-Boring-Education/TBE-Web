import { isSellablePlan } from "@tbe/constants";
import type { NextApiRequest, NextApiResponse } from "next";
import { validate as uuidValidate } from "uuid";

import { apiStatusCodes } from "@/lib/constants";
import type { ProductType } from "@/lib/constants/database";
import { isValidProductType } from "@/lib/constants/products";
import {
  deleteSubscriptionPlanFromDB,
  listSubscriptionPlansFromDB,
  type SubscriptionPlanInput,
  upsertSubscriptionPlansInDB,
} from "@/lib/database";
import type { APIResponseType } from "@/lib/interfaces";
import { sendAPIResponse } from "@/lib/utils";
import { logger } from "@/lib/utils/logger";
import { withVerifiedAdminAuthOrSecret } from "@/middleware/admin";
import { withApiHandler } from "@/middleware/requestLogger";

/** Payload for POST — all catalog fields optional except core SKU + price. */
interface SeedPlanBody {
  productType: string;
  planKey: string;
  amountInr: number;
  planUuid?: string;
  displayName?: string;
  description?: string;
  originalAmountInr?: number;
  accessType?: "ONE_TIME" | "SUBSCRIPTION";
  durationMonths?: number;
  features?: string[];
  isPopular?: boolean;
  isActive?: boolean;
  sortOrder?: number;
}

interface SeedBody {
  plans: SeedPlanBody[];
}

interface ListedPlan {
  productType?: string;
  isActive?: boolean;
  accessType?: string;
  durationMonths?: number;
}

const PLAN_KEY_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Why a plan's price or key is invalid, or null when it is fine. */
const planPriceOrKeyError = (plan: SeedPlanBody): string | null => {
  if (!Number.isFinite(plan.amountInr) || plan.amountInr <= 0) {
    return `Price must be above 0 (${plan.planKey})`;
  }
  const original = plan.originalAmountInr;
  if (
    original !== undefined &&
    original !== 0 &&
    !(Number.isFinite(original) && original >= plan.amountInr)
  ) {
    return `Crossed-out price must be 0 or at least the price (${plan.planKey})`;
  }
  if (!PLAN_KEY_PATTERN.test(plan.planKey.trim().toLowerCase())) {
    return `Plan key must be a lowercase slug like "lifetime" (${plan.planKey})`;
  }
  return null;
};

const handler = async (
  req: NextApiRequest,
  res: NextApiResponse<APIResponseType>,
) => {
  try {
    switch (req.method) {
      case "GET":
        return handleGet(res);
      case "POST":
        return handlePost(req, res);
      case "DELETE":
        return handleDelete(req, res);
      default:
        return res.status(apiStatusCodes.METHOD_NOT_ALLOWED).json(
          sendAPIResponse({
            status: false,
            message: `Method ${req.method} Not Allowed`,
          }),
        );
    }
  } catch (error) {
    logger.error("admin subscription-plans handler error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Internal Server Error",
      }),
    );
  }
};

const handleGet = async (res: NextApiResponse<APIResponseType>) => {
  const { data, error } = await listSubscriptionPlansFromDB();
  if (error) {
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: error,
      }),
    );
  }
  return res.status(apiStatusCodes.OKAY).json(
    sendAPIResponse({
      status: true,
      message: "OK",
      data: (data as ListedPlan[]).map((plan) => ({
        ...plan,
        isSellable: isSellablePlan(plan.productType, plan),
      })),
    }),
  );
};

const handlePost = async (
  req: NextApiRequest,
  res: NextApiResponse<APIResponseType>,
) => {
  const body = req.body as SeedBody;
  if (!body?.plans || !Array.isArray(body.plans)) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: "Body must include plans: [...]",
      }),
    );
  }

  for (const p of body.plans) {
    if (!p.productType || !p.planKey || typeof p.amountInr !== "number") {
      return res.status(apiStatusCodes.BAD_REQUEST).json(
        sendAPIResponse({
          status: false,
          message: "Each plan needs productType, planKey, amountInr",
        }),
      );
    }
    if (!isValidProductType(p.productType)) {
      return res.status(apiStatusCodes.BAD_REQUEST).json(
        sendAPIResponse({
          status: false,
          message: `Invalid productType: ${p.productType}`,
        }),
      );
    }
    const uuid = p.planUuid?.trim();
    if (uuid && !uuidValidate(uuid)) {
      return res.status(apiStatusCodes.BAD_REQUEST).json(
        sendAPIResponse({
          status: false,
          message: `Invalid planUuid (expected RFC 4122): ${p.planUuid}`,
        }),
      );
    }
    const planError = planPriceOrKeyError(p);
    if (planError) {
      return res.status(apiStatusCodes.BAD_REQUEST).json(
        sendAPIResponse({
          status: false,
          message: planError,
        }),
      );
    }
  }

  const inputs: SubscriptionPlanInput[] = body.plans.map((p) => ({
    productType: p.productType as ProductType,
    planKey: p.planKey,
    planUuid: p.planUuid?.trim() || undefined,
    displayName: p.displayName,
    description: p.description,
    amountInr: p.amountInr,
    originalAmountInr: p.originalAmountInr,
    accessType: p.accessType,
    durationMonths: p.durationMonths,
    features: p.features,
    isPopular: p.isPopular,
    isActive: p.isActive,
    sortOrder: p.sortOrder,
  }));

  const { data, error } = await upsertSubscriptionPlansInDB(inputs);

  if (error) {
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: error,
      }),
    );
  }

  return res.status(apiStatusCodes.OKAY).json(
    sendAPIResponse({
      status: true,
      message: "Subscription plans upserted",
      data,
    }),
  );
};

const handleDelete = async (
  req: NextApiRequest,
  res: NextApiResponse<APIResponseType>,
) => {
  const productType = req.query.productType;
  const planKey = req.query.planKey;
  if (typeof productType !== "string" || typeof planKey !== "string") {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: "Query params productType and planKey are required",
      }),
    );
  }
  if (!isValidProductType(productType)) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: `Invalid productType: ${productType}`,
      }),
    );
  }

  const { data, error } = await deleteSubscriptionPlanFromDB(
    productType as ProductType,
    planKey,
  );

  if (error) {
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: error,
      }),
    );
  }

  if (!data?.deleted) {
    return res.status(apiStatusCodes.NOT_FOUND).json(
      sendAPIResponse({
        status: false,
        message: "No plan found for that productType and planKey",
      }),
    );
  }

  return res.status(apiStatusCodes.OKAY).json(
    sendAPIResponse({
      status: true,
      message: "Subscription plan deleted",
      data,
    }),
  );
};

export default withApiHandler(withVerifiedAdminAuthOrSecret(handler));
