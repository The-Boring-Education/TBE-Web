import {
  isOneTimeAccessProduct,
  ONE_TIME_ACCESS_PRODUCTS,
} from "@tbe/constants";
import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import {
  getAdminAccessRecordsFromDB,
  grantProductAccessInDB,
} from "@/lib/database";
import { sendAPIResponse } from "@/lib/utils";
import { isValidEmail } from "@/lib/utils/email";
import { logger } from "@/lib/utils/logger";
import { captureAPIError } from "@/lib/utils/sentry";
import {
  ACCESS_NOTE_REQUIRED_MESSAGE,
  readAccessNote,
} from "@/lib/validation/accessNote";
import {
  firstQueryValue,
  oneOfQueryValue,
  pageQuery,
} from "@/lib/validation/queryParams";
import type { AdminAuthenticatedRequest } from "@/middleware/admin";
import { withApiHandler } from "@/middleware/requestLogger";

const ENDPOINT = "/api/v1/admin/product-access";
const MAX_SEARCH_LENGTH = 100;

const respond = (
  res: NextApiResponse,
  statusCode: number,
  body: Parameters<typeof sendAPIResponse>[0],
) => res.status(statusCode).json(sendAPIResponse(body));

const handleGetAccessRecords = async (
  req: NextApiRequest,
  res: NextApiResponse,
) => {
  const productType = oneOfQueryValue(
    firstQueryValue(req.query.productType),
    ONE_TIME_ACCESS_PRODUCTS,
  );
  if (productType === null) {
    return respond(res, apiStatusCodes.BAD_REQUEST, {
      status: false,
      message: "Invalid productType",
    });
  }
  const search = firstQueryValue(req.query.q)?.trim();
  if (search && search.length > MAX_SEARCH_LENGTH) {
    return respond(res, apiStatusCodes.BAD_REQUEST, {
      status: false,
      message: "Search is too long",
    });
  }

  const { data, error } = await getAdminAccessRecordsFromDB({
    productTypes: productType ? [productType] : ONE_TIME_ACCESS_PRODUCTS,
    search,
    includeRevoked: firstQueryValue(req.query.includeRevoked) === "true",
    ...pageQuery(req.query),
  });
  if (error) {
    captureAPIError(new Error(error), ENDPOINT, "GET", 500);
    return respond(res, apiStatusCodes.INTERNAL_SERVER_ERROR, {
      status: false,
      message: error,
    });
  }
  return respond(res, apiStatusCodes.OKAY, { status: true, data });
};

const handleGrantAccess = async (
  req: AdminAuthenticatedRequest,
  res: NextApiResponse,
) => {
  const { email, productType, note } = (req.body ?? {}) as Record<
    string,
    unknown
  >;
  if (typeof email !== "string" || !isValidEmail(email)) {
    return respond(res, apiStatusCodes.BAD_REQUEST, {
      status: false,
      message: "A valid email is required",
    });
  }
  if (typeof productType !== "string" || !isOneTimeAccessProduct(productType)) {
    return respond(res, apiStatusCodes.BAD_REQUEST, {
      status: false,
      message: "Invalid productType",
    });
  }
  const validNote = readAccessNote(note);
  if (!validNote) {
    return respond(res, apiStatusCodes.BAD_REQUEST, {
      status: false,
      message: ACCESS_NOTE_REQUIRED_MESSAGE,
    });
  }

  const grantedBy = req.adminUser?.email ?? "";
  const { data, error } = await grantProductAccessInDB({
    email,
    productType,
    grantedBy,
    note: validNote,
  });
  if (error) {
    captureAPIError(new Error(error), ENDPOINT, "POST", 500, { productType });
    return respond(res, apiStatusCodes.INTERNAL_SERVER_ERROR, {
      status: false,
      message: error,
    });
  }

  if (data.outcome === "USER_NOT_FOUND") {
    return respond(res, apiStatusCodes.NOT_FOUND, {
      status: false,
      message: "No user found with this email",
    });
  }
  if (data.outcome === "ALREADY_HAS_ACCESS") {
    return respond(res, apiStatusCodes.CONFLICT, {
      status: false,
      message: "This learner already has access",
    });
  }

  logger.info("Admin granted product access", {
    productType,
    learnerId: data.learner?.id,
    grantedBy,
  });
  return respond(res, apiStatusCodes.RESOURCE_CREATED, {
    status: true,
    data,
    message: "Access granted",
  });
};

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    case "GET":
      return handleGetAccessRecords(req, res);
    case "POST":
      return handleGrantAccess(req as AdminAuthenticatedRequest, res);
    default:
      return respond(res, apiStatusCodes.METHOD_NOT_ALLOWED, {
        status: false,
        message: `Method ${req.method} Not Allowed`,
      });
  }
};

export default withApiHandler(handler, { admin: {} });
