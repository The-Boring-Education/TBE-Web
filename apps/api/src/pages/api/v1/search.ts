import { SITE_SEARCH_LIMITS } from "@tbe/constants";
import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import { searchSite } from "@/lib/search";
import { collapseWhitespace } from "@/lib/search/text";
import { sendAPIResponse } from "@/lib/utils";
import { setCdnCacheHeaders } from "@/lib/utils/cache";
import { captureAPIError } from "@/lib/utils/sentry";
import { firstQueryValue } from "@/lib/validation/queryParams";
import { withApiHandler } from "@/middleware/requestLogger";

const CDN_CACHE = { maxAgeSeconds: 300, staleWhileRevalidateSeconds: 600 };

const parseLimit = (raw: string | undefined): number | null => {
  if (raw === undefined) return SITE_SEARCH_LIMITS.MAX_RESULTS;
  const limit = Number(raw);
  return Number.isInteger(limit) &&
    limit >= 1 &&
    limit <= SITE_SEARCH_LIMITS.MAX_RESULTS
    ? limit
    : null;
};

/**
 * GET /api/v1/search?q=<query>&limit=<1-40>
 *
 * Public Site Search across every learner-facing TBE app. Results are the same
 * for every viewer, so responses are CDN-cached per query.
 */
const handleGetSearch = async (req: NextApiRequest, res: NextApiResponse) => {
  const query = collapseWhitespace(firstQueryValue(req.query.q) ?? "");
  if (query.length > SITE_SEARCH_LIMITS.MAX_QUERY_LENGTH) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: `Search query must be at most ${SITE_SEARCH_LIMITS.MAX_QUERY_LENGTH} characters`,
      }),
    );
  }

  const limit = parseLimit(firstQueryValue(req.query.limit));
  if (limit === null) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: `limit must be an integer between 1 and ${SITE_SEARCH_LIMITS.MAX_RESULTS}`,
      }),
    );
  }

  if (query.length < SITE_SEARCH_LIMITS.MIN_QUERY_LENGTH) {
    setCdnCacheHeaders(res, CDN_CACHE);
    return res.status(apiStatusCodes.OKAY).json(
      sendAPIResponse({
        status: true,
        data: { query, total: 0, groups: [] },
      }),
    );
  }

  const { data, error } = await searchSite(query, { limit });
  if (error !== undefined || !data) {
    captureAPIError(
      new Error(error || "Search unavailable"),
      "/api/v1/search",
      "GET",
      apiStatusCodes.INTERNAL_SERVER_ERROR,
      { queryLength: query.length },
    );
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Search is temporarily unavailable",
      }),
    );
  }

  setCdnCacheHeaders(res, CDN_CACHE);
  return res
    .status(apiStatusCodes.OKAY)
    .json(sendAPIResponse({ status: true, data }));
};

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    case "GET":
      return handleGetSearch(req, res);
    default:
      return res
        .status(apiStatusCodes.METHOD_NOT_ALLOWED)
        .json(
          sendAPIResponse({ status: false, message: "Method not allowed" }),
        );
  }
};

export default withApiHandler(handler);
