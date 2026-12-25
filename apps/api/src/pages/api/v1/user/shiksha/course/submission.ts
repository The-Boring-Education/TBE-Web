import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import { submitMiniProject } from "@/lib/services/shiksha/courseProgress";
import { sendAPIResponse } from "@/lib/utils";
import { captureAPIError } from "@/lib/utils/sentry";
import { withUserAuth } from "@/middleware/admin";
import { withApiHandler } from "@/middleware/requestLogger";
import { getOptionalUserId } from "@/middleware/userAuth";

const handlePutSubmission = withUserAuth(
  async (req, res) => {
    const { courseId, stepId, repoUrl, liveUrl } = req.body ?? {};
    const { code, ...result } = await submitMiniProject({
      userId: getOptionalUserId(req) ?? "",
      courseId,
      stepId,
      repoUrl,
      liveUrl,
    });
    if (!result.status)
      captureAPIError(
        new Error(result.message),
        "user/shiksha/course/submission",
        "PUT",
        code,
      );
    return res.status(code).json(sendAPIResponse(result));
  },
  { ownerRequired: true },
);

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    case "PUT":
      return handlePutSubmission(req, res);
    default: {
      const message = `Method ${req.method} Not Allowed`;
      captureAPIError(
        new Error(message),
        "user/shiksha/course/submission",
        req.method ?? "",
      );
      return res
        .status(apiStatusCodes.BAD_REQUEST)
        .json(sendAPIResponse({ status: false, message }));
    }
  }
};

export default withApiHandler(handler);
