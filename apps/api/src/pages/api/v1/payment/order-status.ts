import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import { getPaymentByOrderIdFromDB } from "@/lib/database";
import type { PaymentModel } from "@/lib/interfaces";
import { refreshOrder } from "@/lib/services/payment";
import { selectPaymentGateway } from "@/lib/services/payment/selectGateway";
import { sendAPIResponse } from "@/lib/utils";
import { firstQueryValue } from "@/lib/validation/queryParams";
import { withApiHandler } from "@/middleware/requestLogger";
import { getAuthenticatedUserId } from "@/middleware/userAuth";

/**
 * Payment state for the Platform `/payment/status` page, which Cashfree returns
 * the buyer to. Only the buyer can read their order.
 */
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

  const orderId = firstQueryValue(req.query.orderId);
  if (!orderId) {
    return res
      .status(apiStatusCodes.BAD_REQUEST)
      .json(sendAPIResponse({ status: false, message: "orderId is required" }));
  }

  const { data } = await getPaymentByOrderIdFromDB(orderId);
  const payment = data as PaymentModel | undefined;

  // Someone else's order looks the same as a missing one.
  if (!payment || String(payment.user) !== userId) {
    return res
      .status(apiStatusCodes.NOT_FOUND)
      .json(sendAPIResponse({ status: false, message: "Payment not found" }));
  }

  const current = await refreshOrder(payment);

  return res.status(apiStatusCodes.OKAY).json(
    sendAPIResponse({
      status: true,
      message: "Payment found",
      data: {
        orderId: current.orderId,
        paymentStatus: current.status,
        productType: current.productType,
        productId: current.productId,
        ...(current.productType === "SHIKSHA" &&
          current.couponCode && { couponCode: current.couponCode }),
        amount: current.amount,
      },
    }),
  );
};

export default withApiHandler(handler);
