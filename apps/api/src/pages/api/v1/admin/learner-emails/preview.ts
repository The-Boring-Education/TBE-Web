import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import {
  getCourseNameAndSlugFromDB,
  getLearnerEmailRecipientFromDB,
} from "@/lib/database";
import {
  isShippedLearnerEmailKind,
  renderLearnerEmail,
} from "@/lib/services/learnerEmails";
import { sendAPIResponse } from "@/lib/utils";
import { captureAPIError } from "@/lib/utils/sentry";
import { firstQueryValue } from "@/lib/validation/queryParams";
import { withApiHandler } from "@/middleware/requestLogger";

const ENDPOINT = "/api/v1/admin/learner-emails/preview";

/**
 * GET /api/v1/admin/learner-emails/preview?kind=COMPLETION_EMAIL&userId=&courseId=
 *
 * Renders the real Learner Email for a learner, with real links, so admins can
 * review copy. Never claims or sends, and ignores the Site Setting, the Email
 * Preference and the recipient guard.
 */
const handleGetPreview = async (req: NextApiRequest, res: NextApiResponse) => {
  const kind = firstQueryValue(req.query.kind);
  const userId = firstQueryValue(req.query.userId);
  const courseId = firstQueryValue(req.query.courseId);

  if (!isShippedLearnerEmailKind(kind)) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: "Unknown learner email kind",
      }),
    );
  }
  if (!userId || !courseId) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: "userId and courseId are required",
      }),
    );
  }

  const [learnerResult, courseResult] = await Promise.all([
    getLearnerEmailRecipientFromDB(userId),
    getCourseNameAndSlugFromDB(courseId),
  ]);
  const error = learnerResult.error || courseResult.error;
  if (error) {
    captureAPIError(
      new Error(error),
      ENDPOINT,
      "GET",
      apiStatusCodes.INTERNAL_SERVER_ERROR,
      { kind, userId, courseId },
    );
    return res
      .status(apiStatusCodes.INTERNAL_SERVER_ERROR)
      .json(
        sendAPIResponse({ status: false, message: "Could not build preview" }),
      );
  }
  const learner = learnerResult.data;
  const course = courseResult.data;
  if (!learner || !course) {
    return res.status(apiStatusCodes.NOT_FOUND).json(
      sendAPIResponse({
        status: false,
        message: learner ? "Course not found" : "Learner not found",
      }),
    );
  }

  const { subject, html } = renderLearnerEmail(kind, learner, {
    item: { type: "COURSE", ...course },
  });
  return res.status(apiStatusCodes.OKAY).json(
    sendAPIResponse({
      status: true,
      data: { to: learner.email, subject, html },
    }),
  );
};

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    case "GET":
      return handleGetPreview(req, res);
    default:
      return res
        .status(apiStatusCodes.METHOD_NOT_ALLOWED)
        .json(
          sendAPIResponse({ status: false, message: "Method not allowed" }),
        );
  }
};

export default withApiHandler(handler, { admin: { allowSecret: true } });
