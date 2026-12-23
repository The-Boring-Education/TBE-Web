import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import { notifyCourseCompleted } from "@/lib/services/learnerEmails";
import { completeStep } from "@/lib/services/shiksha/courseProgress";
import { sendAPIResponse } from "@/lib/utils";
import { captureAPIError } from "@/lib/utils/sentry";
import { withUserAuth } from "@/middleware/admin";
import { withApiHandler } from "@/middleware/requestLogger";
import { getOptionalUserId } from "@/middleware/userAuth";

const handlePatchCourse = withUserAuth(
  async (req, res) => {
    const { courseId, chapterId, isCompleted } = req.body ?? {};
    const userId = getOptionalUserId(req) ?? "";
    const { code, ...result } = await completeStep({
      userId,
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
    // Only a click that finishes the course pays for the lookup and send; repeats are no-ops via the ledger.
    if (isCompleted === true && result.status && result.data?.isCompleted) {
      await notifyCourseCompleted(String(userId), String(courseId));
    }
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
