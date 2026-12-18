import type { NextApiRequest, NextApiResponse } from "next";

import type { AccessTokenPayload } from "@/lib/auth/jwt";
import { apiStatusCodes } from "@/lib/constants";
import { validateReferralCodeForUser } from "@/lib/database";
import { sendAPIResponse } from "@/lib/utils";
import { captureAPIError } from "@/lib/utils/sentry";
import { firstQueryValue } from "@/lib/validation/queryParams";
import { withUserAuth } from "@/middleware/admin";
import { withApiHandler } from "@/middleware/requestLogger";

/**
 * GET /api/v1/referrals/validate?code=TBE-7K2M
 *
 * Whether the signed-in learner can apply this Referral Code. Never returns the
 * referrer's email or id — only their first name when the code is valid.
 */
const handleValidateReferralCode = async (
  req: NextApiRequest,
  res: NextApiResponse,
) => {
  const user = (req as { user?: AccessTokenPayload }).user;
  if (!user?.sub) {
    return res.status(apiStatusCodes.UNAUTHORIZED).json(
      sendAPIResponse({
        status: false,
        message: "Authentication required",
      }),
    );
  }

  const code = firstQueryValue(req.query.code);
  const { data, error } = await validateReferralCodeForUser({
    code,
    userId: user.sub,
    email: user.email,
  });

  if (error !== undefined || !data) {
    captureAPIError(
      new Error(error || "Referral validation unavailable"),
      "/api/v1/referrals/validate",
      "GET",
      apiStatusCodes.INTERNAL_SERVER_ERROR,
    );
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Could not check this referral code",
      }),
    );
  }

  return res
    .status(apiStatusCodes.OKAY)
    .json(sendAPIResponse({ status: true, data }));
};

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    case "GET":
      return handleValidateReferralCode(req, res);
    default:
      return res
        .status(apiStatusCodes.METHOD_NOT_ALLOWED)
        .json(
          sendAPIResponse({ status: false, message: "Method not allowed" }),
        );
  }
};

export default withApiHandler(withUserAuth(handler));
