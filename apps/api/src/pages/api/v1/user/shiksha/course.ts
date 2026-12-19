import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import { completeStep } from "@/lib/services/shiksha/courseProgress";
import { sendAPIResponse } from "@/lib/utils";
import { captureAPIError } from "@/lib/utils/sentry";
import { withUserAuth } from "@/middleware/admin";
import { withApiHandler } from "@/middleware/requestLogger";
import { getOptionalUserId } from "@/middleware/userAuth";

const handlePatchCourse = withUserAuth(
  async (req, res) => {
    const { courseId, chapterId, isCompleted } = req.body ?? {};
    const { code, ...result } = await completeStep({
      userId: getOptionalUserId(req) ?? "",
      courseId,
      stepId: chapterId,
      isCompleted,
    });
    if (!result.status)
      captureAPIError(
        new Error(result.message),
        "user/shiksha/course",
        "PATCH",
        code,
      );
    return res.status(code).json(sendAPIResponse(result));
  },
  { ownerRequired: true },
);

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    case "PATCH":
      return handlePatchCourse(req, res);
    default: {
      const message = `Method ${req.method} Not Allowed`;
      captureAPIError(
        new Error(message),
        "user/shiksha/course",
        req.method ?? "",
      );
      return res
        .status(apiStatusCodes.BAD_REQUEST)
        .json(sendAPIResponse({ status: false, message }));
    }
  }
};

export default withApiHandler(handler);
