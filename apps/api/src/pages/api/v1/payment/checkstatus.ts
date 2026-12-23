import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import { checkPaymentStatusFromDB } from "@/lib/database";
import { selectPaymentGateway } from "@/lib/services/payment/selectGateway";
import { getPaymentStatusUserMessage, sendAPIResponse } from "@/lib/utils";
import { firstQueryValue } from "@/lib/validation/queryParams";
import { withApiHandler } from "@/middleware/requestLogger";
import { getAuthenticatedUserId } from "@/middleware/userAuth";

/** Whether the signed-in user has paid access to a product. */
const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  selectPaymentGateway();
  if (req.method !== "GET") {
    return res.status(apiStatusCodes.METHOD_NOT_ALLOWED).json(
      sendAPIResponse({
        status: false,
        message: `Method ${req.method} Not Allowed`,
      }),
    );
  }

  const userId = getAuthenticatedUserId(req, res);
  if (!userId) return;

  const requestedUserId = firstQueryValue(req.query.userId);
  if (requestedUserId && requestedUserId !== userId) {
    return res.status(apiStatusCodes.FORBIDDEN).json(
      sendAPIResponse({
        status: false,
        message: "Cannot check another user's purchases",
      }),
    );
  }

  const productId = firstQueryValue(req.query.productId);
  if (!productId) {
    return res
      .status(apiStatusCodes.BAD_REQUEST)
      .json(
        sendAPIResponse({ status: false, message: "productId is required" }),
      );
  }

  const result = await checkPaymentStatusFromDB(
    userId,
    productId,
    firstQueryValue(req.query.productType),
  );

  return res.status(apiStatusCodes.OKAY).json(
    sendAPIResponse({
      status: result.data?.purchased === true,
      data: result.data,
      message: getPaymentStatusUserMessage(result),
    }),
  );
};

export default withApiHandler(handler);
