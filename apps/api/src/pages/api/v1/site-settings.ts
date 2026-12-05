import { toSiteSettings } from "@tbe/constants";
import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import { getSiteSettingRecordsFromDB } from "@/lib/database";
import { sendAPIResponse } from "@/lib/utils";
import { setCdnCacheHeaders } from "@/lib/utils/cache";
import { captureAPIError } from "@/lib/utils/sentry";
import { withApiHandler } from "@/middleware/requestLogger";

/**
 * GET /api/v1/site-settings
 *
 * Public, CDN-cached view of every Site Setting (merged over the safe defaults).
 * Learner apps read it to decide whether to show Site Search and the Pricing Surface.
 */
const handleGetSiteSettings = async (
  _req: NextApiRequest,
  res: NextApiResponse,
) => {
  const { data, error } = await getSiteSettingRecordsFromDB();
  if (error !== undefined || !data) {
    captureAPIError(
      new Error(error || "Site settings unavailable"),
      "/api/v1/site-settings",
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

  const settings = toSiteSettings(
    Object.fromEntries(data.map((record) => [record.key, record.value])),
  );

  setCdnCacheHeaders(res, {
    maxAgeSeconds: 60,
    staleWhileRevalidateSeconds: 300,
  });
  return res
    .status(apiStatusCodes.OKAY)
    .json(sendAPIResponse({ status: true, data: settings }));
};

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    case "GET":
      return handleGetSiteSettings(req, res);
    default:
      return res
        .status(apiStatusCodes.METHOD_NOT_ALLOWED)
        .json(
          sendAPIResponse({ status: false, message: "Method not allowed" }),
        );
  }
};

export default withApiHandler(handler);
