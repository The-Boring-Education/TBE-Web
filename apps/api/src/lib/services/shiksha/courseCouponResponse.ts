import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import { COUPON_WRITE_FAILED, LAST_COUPON_PRODUCT } from "@/lib/database";
import { sendAPIResponse } from "@/lib/utils";
import { captureAPIError } from "@/lib/utils/sentry";

export const sendCouponResult = (
  req: NextApiRequest,
  res: NextApiResponse,
  result?: { data?: unknown; error?: string },
) => {
  if (result && !result.error) {
    return res
      .status(apiStatusCodes.OKAY)
      .json(sendAPIResponse({ status: true, data: result.data }));
  }
  const message = result?.error ?? "Method not allowed";
  const status = !result
    ? apiStatusCodes.METHOD_NOT_ALLOWED
    : message === LAST_COUPON_PRODUCT
      ? apiStatusCodes.CONFLICT
      : message === COUPON_WRITE_FAILED || req.method === "GET"
        ? apiStatusCodes.INTERNAL_SERVER_ERROR
        : apiStatusCodes.BAD_REQUEST;
  captureAPIError(new Error(message), req.url ?? "", req.method ?? "", status);
  return res.status(status).json(sendAPIResponse({ status: false, message }));
};
