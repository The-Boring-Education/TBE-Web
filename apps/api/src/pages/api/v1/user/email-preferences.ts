import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import {
  getEmailPreferencesFromDB,
  updateEmailPreferencesInDB,
} from "@/lib/database";
import { sendAPIResponse } from "@/lib/utils";
import { captureAPIError } from "@/lib/utils/sentry";
import {
  emailPreferencesUpdateSchema,
  emailPreferencesValidationMessage,
} from "@/lib/validation/emailPreferences";
import { withApiHandler } from "@/middleware/requestLogger";
import { getAuthenticatedUserId } from "@/middleware/userAuth";

const ENDPOINT = "/api/v1/user/email-preferences";

const sendResult = (
  res: NextApiResponse,
  method: string,
  userId: string,
  { data, error }: { data?: unknown; error?: string },
  message: string,
) => {
  if (error) {
    captureAPIError(
      new Error(error),
      ENDPOINT,
      method,
      apiStatusCodes.INTERNAL_SERVER_ERROR,
      { userId },
    );
    return res
      .status(apiStatusCodes.INTERNAL_SERVER_ERROR)
      .json(sendAPIResponse({ status: false, message: error }));
  }
  if (!data) {
    return res
      .status(apiStatusCodes.NOT_FOUND)
      .json(sendAPIResponse({ status: false, message: "User not found" }));
  }
  return res
    .status(apiStatusCodes.OKAY)
    .json(sendAPIResponse({ status: true, message, data }));
};

const handleGetEmailPreferences = async (
  _req: NextApiRequest,
  res: NextApiResponse,
  userId: string,
) =>
  sendResult(
    res,
    "GET",
    userId,
    await getEmailPreferencesFromDB(userId),
    "Email preferences fetched",
  );

const handlePatchEmailPreferences = async (
  req: NextApiRequest,
  res: NextApiResponse,
  userId: string,
) => {
  // Ignore any learner id the client sends; the learner always comes from the token.
  const { userId: _ignored, ...body } = (
    req.body && typeof req.body === "object" ? req.body : {}
  ) as Record<string, unknown>;
  const parsed = emailPreferencesUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: emailPreferencesValidationMessage(parsed.error),
      }),
    );
  }
  return sendResult(
    res,
    "PATCH",
    userId,
    await updateEmailPreferencesInDB(userId, parsed.data),
    "Email preferences updated",
  );
};

/**
 * GET   /api/v1/user/email-preferences
 * PATCH /api/v1/user/email-preferences  { completionEmails?, dailyNudges?, communityInvites?, leaderboardEmails? }
 *
 * Every Email Preference for the learner in the verified token (never a client-supplied id).
 * `leaderboardEmails` reads and writes the existing leaderboard email setting.
 */
const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET" && req.method !== "PATCH") {
    return res.status(apiStatusCodes.METHOD_NOT_ALLOWED).json(
      sendAPIResponse({
        status: false,
        message: `Method ${req.method} Not Allowed`,
      }),
    );
  }

  const userId = getAuthenticatedUserId(req, res);
  if (!userId) return;

  return req.method === "GET"
    ? handleGetEmailPreferences(req, res, userId)
    : handlePatchEmailPreferences(req, res, userId);
};

export default withApiHandler(handler);
