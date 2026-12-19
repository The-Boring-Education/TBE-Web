import { getPeriodKey } from "@tbe/utils/leaderboard";
import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes, COMMUNITY_INVITE_LIMIT } from "@/lib/constants";
import {
  getCourseNameAndSlugFromDB,
  getDaysLearnedFromDB,
  getLearnerEmailRecipientFromDB,
  getSheetNameSlugAndQuestionIdsFromDB,
} from "@/lib/database";
import {
  dailyNudgeWindow,
  isShippedLearnerEmailKind,
  renderLearnerEmail,
  resolveNextSteps,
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

const serverError = (
  res: NextApiResponse,
  error: string,
  requestData: Record<string, unknown>,
) => {
  captureAPIError(
    new Error(error),
    ENDPOINT,
    "GET",
    apiStatusCodes.INTERNAL_SERVER_ERROR,
    requestData,
  );
  return res
    .status(apiStatusCodes.INTERNAL_SERVER_ERROR)
    .json(
      sendAPIResponse({ status: false, message: "Could not build preview" }),
    );
};

const previewScheduled = async (
  res: NextApiResponse,
  kind: "DAILY_NUDGE" | "COMMUNITY_INVITE",
  userId?: string,
) => {
  if (!userId) {
    return res
      .status(apiStatusCodes.BAD_REQUEST)
      .json(sendAPIResponse({ status: false, message: "userId is required" }));
  }

  const { data: learner, error } = await getLearnerEmailRecipientFromDB(userId);
  if (error) return serverError(res, error, { kind, userId });
  if (!learner) {
    return res
      .status(apiStatusCodes.NOT_FOUND)
      .json(sendAPIResponse({ status: false, message: "Learner not found" }));
  }

  const now = new Date();
  if (kind === "COMMUNITY_INVITE") {
    const preview = renderLearnerEmail(kind, learner, {
      weekKey: getPeriodKey("WEEKLY", now),
      inviteNumber: Math.min(
        (learner.invitesSent ?? 0) + 1,
        COMMUNITY_INVITE_LIMIT,
      ),
    });
    return res
      .status(apiStatusCodes.OKAY)
      .json(
        sendAPIResponse({
          status: true,
          data: { to: learner.email, ...preview },
        }),
      );
  }
  const { todayKey, windowKeys } = dailyNudgeWindow(now);
  const daysResult = await getDaysLearnedFromDB(userId, windowKeys);
  if (daysResult.error)
    return serverError(res, daysResult.error, { kind, userId });
  let nextStep;
  try {
    nextStep = (await resolveNextSteps([learner.id])).get(learner.id);
  } catch (nextStepError) {
    return serverError(res, String(nextStepError), {
      kind: "DAILY_NUDGE",
      userId,
    });
  }
  if (!nextStep) {
    return res.status(apiStatusCodes.UNPROCESSABLE_ENTITY).json(
      sendAPIResponse({
        status: false,
        message: "This learner has no Next Step",
      }),
    );
  }

  const { subject, html } = renderLearnerEmail("DAILY_NUDGE", learner, {
    dayKey: todayKey,
    daysLearned: daysResult.data ?? 0,
    nextStep,
  });
  return res.status(apiStatusCodes.OKAY).json(
    sendAPIResponse({
      status: true,
      data: { to: learner.email, subject, html },
    }),
  );
};

/**
 * GET /api/v1/admin/learner-emails/preview?kind=COMPLETION_EMAIL&userId=&courseId=|sheetId=
 * GET /api/v1/admin/learner-emails/preview?kind=DAILY_NUDGE|COMMUNITY_INVITE&userId=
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
  if (kind !== "COMPLETION_EMAIL") return previewScheduled(res, kind, userId);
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
