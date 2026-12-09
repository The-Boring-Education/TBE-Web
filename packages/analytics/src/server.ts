import { randomUUID } from "node:crypto";

import type { AnalyticsEventName, AnalyticsEventParams } from "./events";
import { sanitizeParams } from "./params";

const MP_ENDPOINT = "https://www.google-analytics.com/mp/collect";
const DEFAULT_TIMEOUT_MS = 2000;

export interface ServerAnalyticsConfig {
  measurementId: string;
  apiSecret: string;
}

/** `GA4_API_SECRET` + the shared measurement id; null when not configured. */
export const getServerAnalyticsConfig = (): ServerAnalyticsConfig | null => {
  const measurementId = (
    process.env.GA4_MEASUREMENT_ID ||
    process.env.NEXT_PUBLIC_ANALYTICS_ID ||
    ""
  ).trim();
  const apiSecret = (process.env.GA4_API_SECRET || "").trim();
  if (!measurementId || !apiSecret) return null;
  return { measurementId, apiSecret };
};

export interface ServerEventOptions<E extends AnalyticsEventName> {
  name: E;
  params: AnalyticsEventParams<E>;
  /** Our user id (GA4 User-ID) so the event joins the learner's journey. */
  userId?: string;
  /** Browser GA client id captured earlier; keeps session/campaign attribution. */
  clientId?: string;
  /** Browser GA session id captured earlier. */
  sessionId?: string;
  timeoutMs?: number;
}

export type ServerEventResult =
  | { ok: true }
  | { ok: false; skipped: true }
  | { ok: false; skipped?: false; error: string };

/**
 * Send one catalog event from the server via the GA4 Measurement Protocol.
 * Tagged `app_id: "api"`. Never throws; returns `{ skipped: true }` when GA4
 * server credentials are not configured.
 */
export const sendServerEvent = async <E extends AnalyticsEventName>({
  name,
  params,
  userId,
  clientId,
  sessionId,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: ServerEventOptions<E>): Promise<ServerEventResult> => {
  const config = getServerAnalyticsConfig();
  if (!config) return { ok: false, skipped: true };

  const url = `${MP_ENDPOINT}?measurement_id=${encodeURIComponent(
    config.measurementId,
  )}&api_secret=${encodeURIComponent(config.apiSecret)}`;

  const body = {
    client_id: clientId || `server.${userId ?? randomUUID()}`,
    ...(userId ? { user_id: userId } : {}),
    events: [
      {
        name,
        params: sanitizeParams({
          ...params,
          app_id: "api",
          ...(sessionId ? { session_id: sessionId } : {}),
          engagement_time_msec: 1,
        }),
      },
    ],
  };

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      return { ok: false, error: `GA4 responded ${response.status}` };
    }
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
};
