import { SITE_SETTING_DETAILS } from "@tbe/constants";
import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import {
  getSiteSettingRecordsFromDB,
  updateSiteSettingInDB,
} from "@/lib/database";
import { sendAPIResponse } from "@/lib/utils";
import { logger } from "@/lib/utils/logger";
import { captureAPIError } from "@/lib/utils/sentry";
import {
  siteSettingUpdateSchema,
  siteSettingValidationMessage,
} from "@/lib/validation/siteSettings";
import type { AdminAuthenticatedRequest } from "@/middleware/admin";
import { withApiHandler } from "@/middleware/requestLogger";

const ENDPOINT = "/api/v1/admin/site-settings";

const handleGetSiteSettings = async (
  _req: NextApiRequest,
  res: NextApiResponse,
) => {
  const { data, error } = await getSiteSettingRecordsFromDB();
  if (error !== undefined || !data) {
    captureAPIError(
      new Error(error || "Site settings unavailable"),
      ENDPOINT,
      "GET",
      apiStatusCodes.INTERNAL_SERVER_ERROR,
    );
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Could not load site settings",
      }),
    );
  }

  res.setHeader("Cache-Control", "private, no-store");
  return res
    .status(apiStatusCodes.OKAY)
    .json(sendAPIResponse({ status: true, data }));
};

const handlePatchSiteSetting = async (
  req: AdminAuthenticatedRequest,
  res: NextApiResponse,
) => {
  const validation = siteSettingUpdateSchema.safeParse(req.body);
  if (!validation.success) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: siteSettingValidationMessage(validation.error),
      }),
    );
  }

  const admin = req.adminUser;
  if (!admin) {
    return res
      .status(apiStatusCodes.UNAUTHORIZED)
      .json(
        sendAPIResponse({ status: false, message: "Authentication required" }),
      );
  }

  const { key, value } = validation.data;
  const { data, error } = await updateSiteSettingInDB({
    key,
    value,
    actor: { id: admin.id, email: admin.email },
  });
  if (error !== undefined || !data) {
    captureAPIError(
      new Error(error || "Site setting not saved"),
      ENDPOINT,
      "PATCH",
      apiStatusCodes.INTERNAL_SERVER_ERROR,
      { key },
    );
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Could not save site setting",
      }),
    );
  }

  logger.info("Site setting changed", { key, value, by: admin.email });
  return res.status(apiStatusCodes.OKAY).json(
    sendAPIResponse({
      status: true,
      data,
      message: `${SITE_SETTING_DETAILS[key].label} turned ${value ? "on" : "off"}`,
    }),
  );
};

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    case "GET":
      return handleGetSiteSettings(req, res);
    case "PATCH":
      return handlePatchSiteSetting(req as AdminAuthenticatedRequest, res);
    default:
      return res
        .status(apiStatusCodes.METHOD_NOT_ALLOWED)
        .json(
          sendAPIResponse({ status: false, message: "Method not allowed" }),
        );
  }
};

export default withApiHandler(handler, { admin: {} });
