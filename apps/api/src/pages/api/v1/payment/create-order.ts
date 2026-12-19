import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import { isValidProductType } from "@/lib/constants/products";
import {
  startCheckout,
  type StartCheckoutResult,
} from "@/lib/services/payment";
import { selectPaymentGateway } from "@/lib/services/payment/selectGateway";
import { sendAPIResponse } from "@/lib/utils";
import { rateLimit } from "@/lib/utils/rateLimit";
import { withApiHandler } from "@/middleware/requestLogger";
import { getAuthenticatedUserId } from "@/middleware/userAuth";

const FAILURE_STATUS: Record<
  Extract<StartCheckoutResult, { ok: false }>["reason"],
  number
> = {
  INVALID: apiStatusCodes.BAD_REQUEST,
  ALREADY_OWNED: apiStatusCodes.CONFLICT,
  GATEWAY: apiStatusCodes.BAD_GATEWAY,
  INTERNAL: apiStatusCodes.INTERNAL_SERVER_ERROR,
};

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  selectPaymentGateway();
  if (req.method !== "POST") {
    return res.status(apiStatusCodes.METHOD_NOT_ALLOWED).json(
      sendAPIResponse({
        status: false,
        message: `Method ${req.method} Not Allowed`,
      }),
    );
  }

  if (!rateLimit(req, res, { maxRequests: 5, windowMs: 60_000 })) return;

  const userId = getAuthenticatedUserId(req, res);
  if (!userId) return;

  const {
    userId: requestedUserId,
    productId,
    productType,
    customerName,
    customerEmail,
    couponCode,
    next,
    analytics,
  } = req.body ?? {};

  if (requestedUserId !== undefined && requestedUserId !== userId) {
    return res.status(apiStatusCodes.FORBIDDEN).json(
      sendAPIResponse({
        status: false,
        message: "Cannot create an order for another user",
      }),
    );
  }

  if (
    !isNonEmptyString(productId) ||
    !isNonEmptyString(customerName) ||
    !isNonEmptyString(customerEmail)
  ) {
    return res
      .status(apiStatusCodes.BAD_REQUEST)
      .json(
        sendAPIResponse({ status: false, message: "Missing required fields" }),
      );
  }

  if (typeof productType !== "string" || !isValidProductType(productType)) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: `Invalid product type: ${productType}`,
      }),
    );
  }

  const result = await startCheckout({
    userId,
    productType,
    productId,
    couponCode: isNonEmptyString(couponCode) ? couponCode : undefined,
    ...(productType === "SHIKSHA" && isNonEmptyString(next) && { next }),
    customer: { name: customerName, email: customerEmail },
    ...(analytics !== undefined && { analytics }),
  });

  if (!result.ok) {
    return res
      .status(FAILURE_STATUS[result.reason])
      .json(sendAPIResponse({ status: false, message: result.message }));
  }

  return res.status(apiStatusCodes.OKAY).json(
    sendAPIResponse({
      status: true,
      message: result.free
        ? "Order completed with coupon"
        : "Order created successfully",
      data: result.free
        ? { orderId: result.orderId, free: true }
        : {
            orderId: result.orderId,
            paymentLink: result.paymentLink,
            paymentSessionId: result.paymentSessionId,
          },
    }),
  );
};

export default withApiHandler(handler);
