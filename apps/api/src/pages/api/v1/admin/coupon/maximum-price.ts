import type { NextApiRequest, NextApiResponse } from "next";

import { getMaximumCouponPriceFromDB } from "@/lib/database";
import { sendCouponResult } from "@/lib/services/shiksha/courseCouponResponse";
import { withAdminHandler } from "@/middleware/withAdminHandler";

const handleGetMaximumPrice = async (
  req: NextApiRequest,
  res: NextApiResponse,
) => sendCouponResult(req, res, await getMaximumCouponPriceFromDB());

const handler = (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    case "GET":
      return handleGetMaximumPrice(req, res);
    default:
      return sendCouponResult(req, res);
  }
};

export default withAdminHandler(handler);
