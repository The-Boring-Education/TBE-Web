import type { NextApiRequest, NextApiResponse } from "next";

import { signCoursePreview } from "@/lib/auth/jwt";
import { apiStatusCodes } from "@/lib/constants";
import { sendAPIResponse } from "@/lib/utils";
import { captureAPIError } from "@/lib/utils/sentry";
import { firstQueryValue } from "@/lib/validation/queryParams";
import { withAdminHandler } from "@/middleware/requestLogger";

function failure(
  res: NextApiResponse,
  method: string,
  status: number,
  message: string,
) {
  captureAPIError(
    new Error(message),
    "/api/v1/admin/shiksha/[courseId]/preview-token",
    method,
    status,
  );
  return res.status(status).json(sendAPIResponse({ status: false, message }));
}

function handlePostPreview(req: NextApiRequest, res: NextApiResponse) {
  const courseId = firstQueryValue(req.query.courseId);
  if (!courseId)
    return failure(
      res,
      "POST",
      apiStatusCodes.BAD_REQUEST,
      "Course ID required",
    );
  res.setHeader("Cache-Control", "private, no-store");
  return res.status(apiStatusCodes.OKAY).json(
    sendAPIResponse({
      status: true,
      data: { token: signCoursePreview(courseId) },
    }),
  );
}

function handler(req: NextApiRequest, res: NextApiResponse) {
  switch (req.method) {
    case "POST":
      return handlePostPreview(req, res);
    default:
      return failure(
        res,
        req.method ?? "",
        apiStatusCodes.METHOD_NOT_ALLOWED,
        "Method not allowed",
      );
  }
}

export default withAdminHandler(handler);
