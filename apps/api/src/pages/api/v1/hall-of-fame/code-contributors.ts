import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import { getCodeContributors } from "@/lib/services/codeContributors";
import { sendAPIResponse } from "@/lib/utils";
import { captureAPIError } from "@/lib/utils/sentry";
import { withApiHandler } from "@/middleware/requestLogger";

const ENDPOINT = "/api/v1/hall-of-fame/code-contributors";
const DAY_SECONDS = 24 * 60 * 60;

/** Open Source Edu: every Code Contributor across TBE's public repositories. */
const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET") {
    return res.status(apiStatusCodes.METHOD_NOT_ALLOWED).json(
      sendAPIResponse({
        status: false,
        message: `Method ${req.method} Not Allowed`,
      }),
    );
  }

  const { data, error } = await getCodeContributors();
  if (error) {
    res.setHeader("Cache-Control", "no-store");
    captureAPIError(
      new Error(error),
      ENDPOINT,
      "GET",
      apiStatusCodes.INTERNAL_SERVER_ERROR,
    );
    return res
      .status(apiStatusCodes.INTERNAL_SERVER_ERROR)
      .json(sendAPIResponse({ status: false, message: error }));
  }

  // The CDN keeps it for a day (and serves it stale for another while it refreshes); browsers revalidate.
  res.setHeader(
    "Vercel-CDN-Cache-Control",
    `max-age=${DAY_SECONDS}, stale-while-revalidate=${DAY_SECONDS}`,
  );
  res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
  return res
    .status(apiStatusCodes.OKAY)
    .json(sendAPIResponse({ status: true, data }));
};

export default withApiHandler(handler);
