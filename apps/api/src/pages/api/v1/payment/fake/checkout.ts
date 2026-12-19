import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import { selectPaymentGateway } from "@/lib/services/payment/selectGateway";
import { sendAPIResponse } from "@/lib/utils";
import { capturePaymentError } from "@/lib/utils/sentry";
import { firstQueryValue } from "@/lib/validation/queryParams";
import { withApiHandler } from "@/middleware/requestLogger";

const reject = (res: NextApiResponse, status: number, message: string) => {
  capturePaymentError(new Error(message), "FAKE");
  return res.status(status).json(sendAPIResponse({ status: false, message }));
};

const handleGetCheckout = (res: NextApiResponse) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  return res.status(apiStatusCodes.OKAY).send(`<!doctype html>
    <title>Fake checkout</title><h1>Test payment</h1>
    <form method="post">
      <button name="action" value="PAY">Pay</button>
      <button name="action" value="FAIL">Fail</button>
    </form>`);
};

const handlePostCheckout = async (
  req: NextApiRequest,
  res: NextApiResponse,
  orderId: string,
  deliver: (id: string, outcome: "SUCCESS" | "FAILED") => Promise<URL>,
) => {
  const action: unknown = req.body?.action;
  if (action !== "PAY" && action !== "FAIL") {
    return reject(res, apiStatusCodes.BAD_REQUEST, "Invalid payment action");
  }
  const target = await deliver(
    orderId,
    action === "PAY" ? "SUCCESS" : "FAILED",
  );
  const next = firstQueryValue(req.query.next);
  if (next) target.searchParams.set("next", next);
  return res.redirect(apiStatusCodes.SEE_OTHER, target.href);
};

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  const gateway = selectPaymentGateway();
  const orderId = firstQueryValue(req.query.order_id);
  if (!("hasOrder" in gateway) || !orderId || !gateway.hasOrder(orderId)) {
    return reject(res, apiStatusCodes.NOT_FOUND, "Checkout not found");
  }
  switch (req.method) {
    case "GET":
      return handleGetCheckout(res);
    case "POST":
      return handlePostCheckout(req, res, orderId, gateway.deliver);
    default:
      return reject(
        res,
        apiStatusCodes.METHOD_NOT_ALLOWED,
        "Method not allowed",
      );
  }
};

export default withApiHandler(handler, { db: false });
