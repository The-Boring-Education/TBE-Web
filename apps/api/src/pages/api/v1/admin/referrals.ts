import type { NextApiRequest, NextApiResponse } from "next";
import { z } from "zod";

import { apiStatusCodes } from "@/lib/constants";
import { getAdminReferralsOverviewFromDB } from "@/lib/database";
import { sendAPIResponse } from "@/lib/utils";
import { captureAPIError } from "@/lib/utils/sentry";
import { firstQueryValue } from "@/lib/validation/queryParams";
import { withApiHandler } from "@/middleware/requestLogger";

const ENDPOINT = "/api/v1/admin/referrals";

const adminReferralsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  status: z.enum(["ALL", "JOINED", "SUCCESSFUL"]).default("ALL"),
  search: z.string().trim().max(100).optional(),
});

const handleGetAdminReferrals = async (
  req: NextApiRequest,
  res: NextApiResponse,
) => {
  const parsed = adminReferralsQuerySchema.safeParse({
    page: firstQueryValue(req.query.page),
    limit: firstQueryValue(req.query.limit),
    status: firstQueryValue(req.query.status),
    search: firstQueryValue(req.query.search),
  });

  if (!parsed.success) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: parsed.error.issues[0]?.message || "Invalid query parameters",
      }),
    );
  }

  const { data, error } = await getAdminReferralsOverviewFromDB(parsed.data);
  if (error !== undefined || !data) {
    captureAPIError(
      new Error(error || "Admin referrals unavailable"),
      ENDPOINT,
      "GET",
      apiStatusCodes.INTERNAL_SERVER_ERROR,
    );
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: error || "Could not load referral overview",
      }),
    );
  }

  res.setHeader("Cache-Control", "private, no-store");
  return res
    .status(apiStatusCodes.OKAY)
    .json(sendAPIResponse({ status: true, data }));
};

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    case "GET":
      return handleGetAdminReferrals(req, res);
    default:
      return res.status(apiStatusCodes.METHOD_NOT_ALLOWED).json(
        sendAPIResponse({
          status: false,
          message: `Method ${req.method} Not Allowed`,
        }),
      );
  }
};

export default withApiHandler(handler, { admin: {} });
