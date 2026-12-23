import type { MyReferralsResponse } from "@tbe/types";
import { buildReferralShareUrl } from "@tbe/utils";
import type { NextApiRequest, NextApiResponse } from "next";

import type { AccessTokenPayload } from "@/lib/auth/jwt";
import { apiStatusCodes } from "@/lib/constants";
import {
  ensureUserReferralCode,
  getMyReferralsForUserFromDB,
  getUserReferralCodeFromDB,
  isReferralSystemEnabledInDB,
} from "@/lib/database";
import { sendAPIResponse } from "@/lib/utils";
import { captureAPIError } from "@/lib/utils/sentry";
import { withUserAuth } from "@/middleware/admin";
import { withApiHandler } from "@/middleware/requestLogger";

const ENDPOINT = "/api/v1/referrals/me";

const respondWithError = (res: NextApiResponse, error: string) => {
  captureAPIError(
    new Error(error),
    ENDPOINT,
    "GET",
    apiStatusCodes.INTERNAL_SERVER_ERROR,
  );
  return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
    sendAPIResponse({
      status: false,
      message: "Could not load your referrals",
    }),
  );
};

/**
 * GET /api/v1/referrals/me
 *
 * The signed-in learner's Referral Code, invite link, summary counters, and
 * privacy-masked referee list. A code is only created while the referralSystem
 * Site Setting is on.
 */
const handleGetMyReferrals = async (
  req: NextApiRequest,
  res: NextApiResponse,
) => {
  const userId = (req as { user?: AccessTokenPayload }).user?.sub;
  if (!userId) {
    return res.status(apiStatusCodes.UNAUTHORIZED).json(
      sendAPIResponse({
        status: false,
        message: "Authentication required",
      }),
    );
  }

  const enabled = await isReferralSystemEnabledInDB();
  if (enabled.error !== undefined) return respondWithError(res, enabled.error);

  const [code, details] = await Promise.all([
    enabled.data
      ? ensureUserReferralCode(userId)
      : getUserReferralCodeFromDB(userId),
    getMyReferralsForUserFromDB(userId),
  ]);
  if (code.error !== undefined) return respondWithError(res, code.error);
  if (details.error !== undefined || !details.data) {
    return respondWithError(res, details.error ?? "Failed to load referrals");
  }

  const referralCode = code.data ?? null;
  const data: MyReferralsResponse = {
    enabled: Boolean(enabled.data),
    referralCode,
    shareUrl: referralCode ? buildReferralShareUrl(referralCode) : null,
    summary: details.data.summary,
    referrals: details.data.referrals,
  };

  return res
    .status(apiStatusCodes.OKAY)
    .json(sendAPIResponse({ status: true, data }));
};

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    case "GET":
      return handleGetMyReferrals(req, res);
    default:
      return res
        .status(apiStatusCodes.METHOD_NOT_ALLOWED)
        .json(
          sendAPIResponse({ status: false, message: "Method not allowed" }),
        );
  }
};

export default withApiHandler(withUserAuth(handler));
