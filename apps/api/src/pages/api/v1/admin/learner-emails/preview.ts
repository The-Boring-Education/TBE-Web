import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import {
  getCourseNameAndSlugFromDB,
  getLearnerEmailRecipientFromDB,
  getSheetNameSlugAndQuestionIdsFromDB,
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

/** Loads the Completion Email item from exactly one of courseId / sheetId. */
const loadCompletionItem = async (courseId?: string, sheetId?: string) => {
  if (courseId) {
    const { data, error } = await getCourseNameAndSlugFromDB(courseId);
    return { error, item: data && { type: "COURSE" as const, ...data } };
  }
  const { data, error } = await getSheetNameSlugAndQuestionIdsFromDB(
    sheetId as string,
  );
  return {
    error,
    item: data && {
      type: "INTERVIEW_SHEET" as const,
      id: data.id,
      name: data.name,
      slug: data.slug,
    },
  };
};

/**
 * GET /api/v1/admin/learner-emails/preview?kind=COMPLETION_EMAIL&userId=&courseId=|sheetId=
 *
 * Renders the real Learner Email for a learner, with real links, so admins can
 * review copy. Never claims or sends, and ignores the Site Setting, the Email
 * Preference and the recipient guard.
 */
const handleGetPreview = async (req: NextApiRequest, res: NextApiResponse) => {
  const kind = firstQueryValue(req.query.kind);
  const userId = firstQueryValue(req.query.userId);
  const courseId = firstQueryValue(req.query.courseId);
  const sheetId = firstQueryValue(req.query.sheetId);

  if (!isShippedLearnerEmailKind(kind)) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: "Unknown learner email kind",
      }),
    );
  }
  if (!userId || !courseId === !sheetId) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: "userId and exactly one of courseId or sheetId are required",
      }),
    );
  }

  const [learnerResult, itemResult] = await Promise.all([
    getLearnerEmailRecipientFromDB(userId),
    loadCompletionItem(courseId, sheetId),
  ]);
  const error = learnerResult.error || itemResult.error;
  if (error) {
    captureAPIError(
      new Error(error),
      ENDPOINT,
      "GET",
      apiStatusCodes.INTERNAL_SERVER_ERROR,
      { kind, userId, courseId, sheetId },
    );
    return res
      .status(apiStatusCodes.INTERNAL_SERVER_ERROR)
      .json(
        sendAPIResponse({ status: false, message: "Could not build preview" }),
      );
  }
  const learner = learnerResult.data;
  const item = itemResult.item;
  if (!learner || !item) {
    return res.status(apiStatusCodes.NOT_FOUND).json(
      sendAPIResponse({
        status: false,
        message: !learner
          ? "Learner not found"
          : courseId
            ? "Course not found"
            : "Sheet not found",
      }),
    );
  }

  const { subject, html } = renderLearnerEmail(kind, learner, { item });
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
