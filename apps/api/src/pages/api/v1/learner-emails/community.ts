import { LINKS } from "@tbe/constants";
import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import { recordCommunityJoinedInDB } from "@/lib/database";
import { verifyLearnerEmailToken } from "@/lib/services/learnerEmails";
import { captureAPIError } from "@/lib/utils/sentry";
import { withApiHandler } from "@/middleware/requestLogger";

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET")
    return res.status(apiStatusCodes.METHOD_NOT_ALLOWED).end();

  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  const token = verifyLearnerEmailToken(req.query.token);
  if (token?.scope === "community-join") {
    const { error } = await recordCommunityJoinedInDB(token.userId);
    if (error) {
      captureAPIError(
        new Error(error),
        "/api/v1/learner-emails/community",
        "GET",
        apiStatusCodes.INTERNAL_SERVER_ERROR,
      );
    }
  }
  return res.redirect(apiStatusCodes.FOUND, LINKS.whatsappCommunity);
};

export default withApiHandler(handler);
