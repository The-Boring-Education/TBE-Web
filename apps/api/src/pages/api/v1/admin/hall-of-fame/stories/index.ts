import { SUCCESS_STORY_STATUSES } from "@tbe/constants";
import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import { getSuccessStoriesForAdminFromDB } from "@/lib/database";
import { sendAPIResponse } from "@/lib/utils";
import { captureAPIError } from "@/lib/utils/sentry";
import { firstQueryValue } from "@/lib/validation/queryParams";
import { ensureAdminAccess } from "@/middleware/admin";
import { withApiHandler } from "@/middleware/requestLogger";

const ENDPOINT = "/api/v1/admin/hall-of-fame/stories";

/** Success Stories with one status (`?status=pending|approved|rejected`, default pending). */
const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET") {
    return res.status(apiStatusCodes.METHOD_NOT_ALLOWED).json(
      sendAPIResponse({
        status: false,
        message: `Method ${req.method} Not Allowed`,
      }),
    );
  }

  const isAdmin = await ensureAdminAccess(req, res);
  if (!isAdmin) return;

  const requested = firstQueryValue(req.query.status) ?? "pending";
  const status = SUCCESS_STORY_STATUSES.find((value) => value === requested);
  if (!status) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: `status must be one of: ${SUCCESS_STORY_STATUSES.join(", ")}`,
      }),
    );
  }

  const { data, error } = await getSuccessStoriesForAdminFromDB(status);
  if (error) {
    captureAPIError(
      new Error(error),
      ENDPOINT,
      "GET",
      apiStatusCodes.INTERNAL_SERVER_ERROR,
    );
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Failed to fetch Success Stories",
        error,
      }),
    );
  }
  return res
    .status(apiStatusCodes.OKAY)
    .json(sendAPIResponse({ status: true, data }));
};

export default withApiHandler(handler);
