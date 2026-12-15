import { isOneTimeAccessProduct } from "@tbe/constants";
import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import { revokeProductAccessInDB } from "@/lib/database";
import { sendAPIResponse } from "@/lib/utils";
import { logger } from "@/lib/utils/logger";
import { captureAPIError } from "@/lib/utils/sentry";
import { isMongoObjectIdString } from "@/lib/validation";
import {
  ACCESS_NOTE_REQUIRED_MESSAGE,
  readAccessNote,
} from "@/lib/validation/accessNote";
import type { AdminAuthenticatedRequest } from "@/middleware/admin";
import { withApiHandler } from "@/middleware/requestLogger";

const respond = (
  res: NextApiResponse,
  statusCode: number,
  body: Parameters<typeof sendAPIResponse>[0],
) => res.status(statusCode).json(sendAPIResponse(body));

const handleRevokeAccess = async (
  req: AdminAuthenticatedRequest,
  res: NextApiResponse,
) => {
  const { userId, productType, note } = (req.body ?? {}) as Record<
    string,
    unknown
  >;
  if (typeof userId !== "string" || !isMongoObjectIdString(userId)) {
    return respond(res, apiStatusCodes.BAD_REQUEST, {
      status: false,
      message: "A valid userId is required",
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

  const revokedBy = req.adminUser?.email ?? "";
  const { data, error } = await revokeProductAccessInDB({
    userId,
    productType,
    revokedBy,
    note: validNote,
  });
  if (error) {
    captureAPIError(
      new Error(error),
      "/api/v1/admin/product-access/revoke",
      "POST",
      500,
      { productType },
    );
    return respond(res, apiStatusCodes.INTERNAL_SERVER_ERROR, {
      status: false,
      message: error,
    });
  }
  if (data.revoked === 0) {
    return respond(res, apiStatusCodes.NOT_FOUND, {
      status: false,
      message: "This learner has no active access to revoke",
    });
  }

  logger.info("Admin revoked product access", {
    productType,
    learnerId: userId,
    revokedBy,
    revoked: data.revoked,
  });
  return respond(res, apiStatusCodes.OKAY, {
    status: true,
    data,
    message: "Access revoked",
  });
};

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "POST") {
    return respond(res, apiStatusCodes.METHOD_NOT_ALLOWED, {
      status: false,
      message: `Method ${req.method} Not Allowed`,
    });
  }
  return handleRevokeAccess(req as AdminAuthenticatedRequest, res);
};

export default withApiHandler(handler, { admin: {} });
