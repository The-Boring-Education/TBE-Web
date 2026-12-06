import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import { reviewSuccessStoryInDB } from "@/lib/database";
import { sendAPIResponse } from "@/lib/utils";
import { captureAPIError } from "@/lib/utils/sentry";
import { firstQueryValue } from "@/lib/validation/queryParams";
import {
  type AdminAuthenticatedRequest,
  ensureAdminAccess,
} from "@/middleware/admin";
import { withApiHandler } from "@/middleware/requestLogger";

const ENDPOINT = "/api/v1/admin/hall-of-fame/stories/[id]";

/** Approve (it goes public) or reject (it's hidden) a story: `{ "status": "approved" | "rejected" }`. */
const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "PATCH") {
    return res.status(apiStatusCodes.METHOD_NOT_ALLOWED).json(
      sendAPIResponse({
        status: false,
        message: `Method ${req.method} Not Allowed`,
      }),
    );
  }

  const isAdmin = await ensureAdminAccess(req, res);
  if (!isAdmin) return;
  const admin = (req as AdminAuthenticatedRequest).adminUser;

  const requested: unknown = req.body?.status;
  const status =
    requested === "approved"
      ? "approved"
      : requested === "rejected"
        ? "rejected"
        : null;
  if (!status) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: "status must be approved or rejected",
      }),
    );
  }

  const { data, error } = await reviewSuccessStoryInDB({
    id: firstQueryValue(req.query.id) ?? "",
    status,
    reviewedBy: admin?.email ?? "admin",
  });
  if (error) {
    captureAPIError(
      new Error(error),
      ENDPOINT,
      "PATCH",
      apiStatusCodes.INTERNAL_SERVER_ERROR,
    );
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Failed to review Success Story",
        error,
      }),
    );
  }
  if (!data) {
    return res
      .status(apiStatusCodes.NOT_FOUND)
      .json(sendAPIResponse({ status: false, message: "Story not found" }));
  }
  return res
    .status(apiStatusCodes.OKAY)
    .json(sendAPIResponse({ status: true, data }));
};

export default withApiHandler(handler);
