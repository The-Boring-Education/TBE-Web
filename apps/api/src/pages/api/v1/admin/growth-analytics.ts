import {
  ANALYTICS_FUNNEL_IDS,
  ANALYTICS_FUNNELS,
  isAnalyticsFunnelId,
} from "@tbe/analytics";
import type { NextApiRequest, NextApiResponse } from "next";

import {
  fetchActivationAnalytics,
  fetchFunnelAnalytics,
  fetchMauAnalytics,
  fetchRetentionAnalytics,
  Ga4NotConfiguredError,
} from "@/lib/analytics/ga4Client";
import {
  FUNNEL_BREAKDOWNS,
  isFunnelBreakdown,
} from "@/lib/analytics/ga4Funnels";
import { apiStatusCodes } from "@/lib/constants";
import { sendAPIResponse } from "@/lib/utils";
import { captureAPIError } from "@/lib/utils/sentry";
import { firstQueryValue } from "@/lib/validation/queryParams";
import { withVerifiedAdminAuth } from "@/middleware/admin";
import { withApiHandler } from "@/middleware/requestLogger";

const VALID_TYPES = [
  "mau",
  "activation",
  "retention",
  "funnels",
  "funnel",
] as const;
type GrowthAnalyticsType = (typeof VALID_TYPES)[number];

const isValidType = (value: string): value is GrowthAnalyticsType =>
  (VALID_TYPES as readonly string[]).includes(value);

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET") {
    return res.status(apiStatusCodes.METHOD_NOT_ALLOWED).json(
      sendAPIResponse({
        status: false,
        message: `Method ${req.method} not allowed`,
      }),
    );
  }

  const type = firstQueryValue(req.query.type) || "mau";
  const period = firstQueryValue(req.query.period) || "30d";
  const funnelId = firstQueryValue(req.query.funnel);
  const breakdown = firstQueryValue(req.query.breakdown);

  if (!isValidType(type)) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: `Invalid type. Expected one of: ${VALID_TYPES.join(", ")}`,
      }),
    );
  }

  if (type === "funnels") {
    return res.status(apiStatusCodes.OKAY).json(
      sendAPIResponse({
        status: true,
        data: {
          funnels: ANALYTICS_FUNNEL_IDS.map((id) => ({
            id,
            ...ANALYTICS_FUNNELS[id],
          })),
          breakdowns: FUNNEL_BREAKDOWNS,
        },
      }),
    );
  }

  if (type === "funnel" && !isAnalyticsFunnelId(funnelId)) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: `Invalid funnel. Expected one of: ${ANALYTICS_FUNNEL_IDS.join(", ")}`,
      }),
    );
  }

  if (breakdown && !isFunnelBreakdown(breakdown)) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: `Invalid breakdown. Expected one of: ${FUNNEL_BREAKDOWNS.join(", ")}`,
      }),
    );
  }

  try {
    let data: unknown;

    switch (type) {
      case "mau":
        data = await fetchMauAnalytics(period);
        break;
      case "activation":
        data = await fetchActivationAnalytics(period);
        break;
      case "retention":
        data = await fetchRetentionAnalytics(period);
        break;
      case "funnel":
        data = isAnalyticsFunnelId(funnelId)
          ? await fetchFunnelAnalytics(
              funnelId,
              period,
              isFunnelBreakdown(breakdown) ? breakdown : undefined,
            )
          : null;
        break;
    }

    return res.status(apiStatusCodes.OKAY).json(
      sendAPIResponse({
        status: true,
        data,
      }),
    );
  } catch (error) {
    if (error instanceof Ga4NotConfiguredError) {
      return res.status(503).json(
        sendAPIResponse({
          status: false,
          message:
            "GA4 analytics is not configured. Set GA4_PROPERTY_ID and GA4_SERVICE_ACCOUNT_JSON.",
        }),
      );
    }

    captureAPIError(
      error instanceof Error ? error : new Error(String(error)),
      "/api/v1/admin/growth-analytics",
      "GET",
      apiStatusCodes.INTERNAL_SERVER_ERROR,
      { type, period, funnelId, breakdown },
    );
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message:
          error instanceof Error
            ? error.message
            : "Failed to fetch growth analytics",
      }),
    );
  }
};

export default withApiHandler(withVerifiedAdminAuth(handler));
