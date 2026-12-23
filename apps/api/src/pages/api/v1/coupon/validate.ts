import { couponDiscountFields } from "@tbe/constants";
import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import { isValidProductType } from "@/lib/constants/products";
import { resolveAuthoritativeOrderAmount } from "@/lib/services/payment/resolveOrderAmount";
import { sendAPIResponse } from "@/lib/utils/functions";
import { rateLimit } from "@/lib/utils/rateLimit";
import { captureAPIError } from "@/lib/utils/sentry";
import { withApiHandler } from "@/middleware/requestLogger";

const handlePostValidate = async (
  req: NextApiRequest,
  res: NextApiResponse,
) => {
  if (!rateLimit(req, res, { maxRequests: 10, windowMs: 60_000 })) return;
  const { code, productId, productType, userId } = req.body ?? {};
  const fail = (message: string) => {
    captureAPIError(
      new Error(message),
      "/coupon/validate",
      "POST",
      apiStatusCodes.BAD_REQUEST,
    );
    return res
      .status(apiStatusCodes.BAD_REQUEST)
      .json(sendAPIResponse({ status: false, message }));
  };
  if (typeof code !== "string" || !code.trim() || !productId || !productType) {
    return fail("Code, productId, and productType are required");
  }
  if (!isValidProductType(productType)) return fail("Invalid product type");
  const result = await resolveAuthoritativeOrderAmount({
    productType,
    productId,
    userId,
    couponCode: code.trim(),
  });
  if (!result.ok) return fail(result.error);
  const quote = result.data;
  return res.status(apiStatusCodes.OKAY).json(
    sendAPIResponse({
      status: true,
      message: "Coupon validated successfully",
      data: {
        code: quote.couponCode,
        ...couponDiscountFields(quote),
        finalAmount: quote.finalAmount,
        description: quote.couponDescription,
        minimumAmount: quote.couponMinimumAmount,
        expiryDate: quote.couponExpiryDate,
        isValid: true,
      },
    }),
  );
};

const handler = (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    case "POST":
      return handlePostValidate(req, res);
    default:
      captureAPIError(
        new Error("Method not allowed"),
        "/coupon/validate",
        req.method ?? "",
        apiStatusCodes.METHOD_NOT_ALLOWED,
      );
      return res
        .status(apiStatusCodes.METHOD_NOT_ALLOWED)
        .json(
          sendAPIResponse({ status: false, message: "Method not allowed" }),
        );
  }
};

export default withApiHandler(handler);
