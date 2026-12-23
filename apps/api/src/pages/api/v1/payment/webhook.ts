import type { NextApiRequest, NextApiResponse } from "next";
import getRawBody from "raw-body";

import { apiStatusCodes } from "@/lib/constants";
import { selectPaymentGateway, settleOrder } from "@/lib/services/payment";
import { sendAPIResponse } from "@/lib/utils";
import { logger } from "@/lib/utils/logger";
import { withApiHandler } from "@/middleware/requestLogger";

// The signature covers the exact bytes Cashfree sent, so the body must stay raw.
export const config = {
  api: {
    bodyParser: false,
  },
};

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  const gateway = selectPaymentGateway();
  if (req.method !== "POST") {
    return res.status(apiStatusCodes.METHOD_NOT_ALLOWED).json(
      sendAPIResponse({
        status: false,
        message: `Method ${req.method} Not Allowed`,
      }),
    );
  }

  const rawBody = (await getRawBody(req)).toString("utf8");
  const webhook = gateway.readWebhook(rawBody, req.headers);

  if (webhook.kind === "unauthorized") {
    return res
      .status(apiStatusCodes.UNAUTHORIZED)
      .json(sendAPIResponse({ status: false, message: webhook.message }));
  }
  if (webhook.kind === "malformed") {
    return res
      .status(apiStatusCodes.BAD_REQUEST)
      .json(sendAPIResponse({ status: false, message: webhook.message }));
  }
  if (webhook.kind === "ignored") {
    return res.status(apiStatusCodes.OKAY).json({ status: "OK" });
  }

  const settled = await settleOrder(webhook.event);

  if (settled.kind === "not_found") {
    return res
      .status(apiStatusCodes.NOT_FOUND)
      .json(sendAPIResponse({ status: false, message: "Payment not found" }));
  }
  if (settled.kind === "error") {
    // Non-2xx makes Cashfree retry the delivery.
    return res
      .status(apiStatusCodes.INTERNAL_SERVER_ERROR)
      .json(sendAPIResponse({ status: false, message: settled.message }));
  }

  logger.info("Payment webhook processed", {
    orderId: webhook.event.orderId,
    outcome: webhook.event.outcome,
    status: settled.payment.status,
    transitioned: settled.transitioned,
  });
  return res.status(apiStatusCodes.OKAY).json({ status: "OK" });
};

export default withApiHandler(handler);
