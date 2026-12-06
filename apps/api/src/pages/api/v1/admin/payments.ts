import { ONE_TIME_ACCESS_PRODUCTS } from "@tbe/constants";
import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import {
  PAYMENT_FULFILLMENT_STATUS,
  PAYMENT_STATUS,
} from "@/lib/constants/database";
import { getAdminPaymentsFromDB } from "@/lib/database";
import { sendAPIResponse } from "@/lib/utils";
import { firstQueryValue } from "@/lib/validation/queryParams";
import { withApiHandler } from "@/middleware/requestLogger";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_SEARCH_LENGTH = 100;

const positiveInt = (value: string | undefined, fallback: number): number => {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const oneOf = <T extends string>(
  value: string | undefined,
  allowed: readonly T[],
): T | undefined | null => {
  if (!value) return undefined;
  return (allowed as readonly string[]).includes(value) ? (value as T) : null;
};

const badRequest = (res: NextApiResponse, message: string) =>
  res
    .status(apiStatusCodes.BAD_REQUEST)
    .json(sendAPIResponse({ status: false, message }));

const handleGetPayments = async (req: NextApiRequest, res: NextApiResponse) => {
  const productType = oneOf(
    firstQueryValue(req.query.productType),
    ONE_TIME_ACCESS_PRODUCTS,
  );
  const status = oneOf(firstQueryValue(req.query.status), PAYMENT_STATUS);
  const fulfillmentStatus = oneOf(
    firstQueryValue(req.query.fulfillmentStatus),
    PAYMENT_FULFILLMENT_STATUS,
  );
  if (productType === null) return badRequest(res, "Invalid productType");
  if (status === null) return badRequest(res, "Invalid status");
  if (fulfillmentStatus === null) {
    return badRequest(res, "Invalid fulfillmentStatus");
  }

  const search = firstQueryValue(req.query.q)?.trim();
  if (search && search.length > MAX_SEARCH_LENGTH) {
    return badRequest(res, "Search is too long");
  }

  const { data, error } = await getAdminPaymentsFromDB({
    productTypes: productType ? [productType] : ONE_TIME_ACCESS_PRODUCTS,
    status,
    fulfillmentStatus,
    search,
    page: positiveInt(firstQueryValue(req.query.page), 1),
    limit: Math.min(
      positiveInt(firstQueryValue(req.query.limit), DEFAULT_LIMIT),
      MAX_LIMIT,
    ),
  });

  if (error) {
    return res
      .status(apiStatusCodes.INTERNAL_SERVER_ERROR)
      .json(sendAPIResponse({ status: false, message: error }));
  }
  return res
    .status(apiStatusCodes.OKAY)
    .json(sendAPIResponse({ status: true, data }));
};

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    case "GET":
      return handleGetPayments(req, res);
    default:
      return res.status(apiStatusCodes.METHOD_NOT_ALLOWED).json(
        sendAPIResponse({
          status: false,
          message: `Method ${req.method} Not Allowed`,
        }),
      );
  }
};

export default withApiHandler(handler, { admin: {} });
