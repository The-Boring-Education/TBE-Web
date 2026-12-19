import type { AnalyticsAppId } from "./apps";
import type {
  AnalyticsEventInput,
  AnalyticsEventName,
  AnalyticsEventParams,
} from "./events";
import { ANALYTICS_EVENTS } from "./events";
import { sanitizeParams } from "./params";

type Gtag = (...args: unknown[]) => void;

declare global {
  interface Window {
    gtag?: Gtag;
    dataLayer?: unknown[];
  }
}

interface ClientState {
  appId?: AnalyticsAppId;
  measurementId?: string;
  lastPageViewUrl?: string;
  lastPageLocation?: string;
}

const state: ClientState = {};

/** Query params that can carry secrets or PII; never forwarded to GA. */
const REDACTED_QUERY_PARAMS = [
  "code",
  "state",
  "token",
  "preview",
  "access_token",
  "refresh_token",
  "email",
];

export const readMeasurementIdFromEnv = (): string => {
  if (typeof process === "undefined") return "";
  return (
    process.env.NEXT_PUBLIC_ANALYTICS_ID ||
    process.env.NEXT_PUBLIC_GA_TRACKING_ID ||
    process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ||
    ""
  );
};

/** @internal used by initAnalytics */
export const setClientConfig = (config: {
  appId: AnalyticsAppId;
  measurementId?: string;
}): void => {
  state.appId = config.appId;
  if (config.measurementId) state.measurementId = config.measurementId;
};

export const getAnalyticsAppId = (): AnalyticsAppId | undefined => state.appId;

export const getMeasurementId = (): string | undefined => state.measurementId;

const getGtag = (): Gtag | undefined =>
  typeof window !== "undefined" && typeof window.gtag === "function"
    ? window.gtag
    : undefined;

export const redactUrl = (url: string): string => {
  if (typeof window === "undefined") return url;
  try {
    const parsed = new URL(url, window.location.origin);
    for (const key of REDACTED_QUERY_PARAMS) {
      if (parsed.searchParams.has(key))
        parsed.searchParams.set(key, "redacted");
    }
    return parsed.toString();
  } catch {
    return url;
  }
};

const currentPathname = (): string =>
  typeof window === "undefined" ? "" : window.location.pathname;

/**
 * Send a catalog event to GA4. Origin context (`app_id`, `page_path`) is attached
 * automatically; pass `source` to say which component fired it. No-ops on the
 * server or when GA is not configured, and never throws.
 */
export const trackEvent = <E extends AnalyticsEventName>(
  name: E,
  params: AnalyticsEventParams<E>,
): void => {
  const gtag = getGtag();
  if (!gtag) return;
  try {
    gtag(
      "event",
      name,
      sanitizeParams({
        page_path: currentPathname(),
        ...params,
        app_id: state.appId ?? "unknown",
      }),
    );
  } catch {
    /* analytics must never break the product */
  }
};

/** Send an event that was passed around as data (see `AnalyticsEventInput`). */
export const trackEventInput = (input: AnalyticsEventInput): void => {
  trackEvent(
    input.event,
    input.params as AnalyticsEventParams<typeof input.event>,
  );
};

/**
 * Send a `page_view`. Called by the app shell on mount and on every route change;
 * consecutive calls for the same URL are ignored (React strict mode, re-renders).
 */
export const trackPageView = (url?: string): void => {
  if (typeof window === "undefined") return;
  const path = url ?? `${window.location.pathname}${window.location.search}`;
  if (state.lastPageViewUrl === path) return;
  state.lastPageViewUrl = path;

  const location = redactUrl(`${window.location.origin}${path}`);
  const referrer = state.lastPageLocation ?? document.referrer;
  state.lastPageLocation = location;

  trackEvent(ANALYTICS_EVENTS.PAGE_VIEW, {
    page_path: path.split("?")[0] ?? path,
    page_location: location,
    page_title: document.title,
    ...(referrer ? { page_referrer: redactUrl(referrer) } : {}),
  });
};

/**
 * Attach the signed-in user to every following event (GA4 User-ID). Uses
 * `gtag('set')` rather than `config`, which would send an extra page_view.
 */
export const identifyUser = (userId: string): void => {
  const gtag = getGtag();
  if (!gtag || !userId.trim()) return;
  gtag("set", { user_id: userId });
};

export const resetUser = (): void => {
  const gtag = getGtag();
  if (!gtag) return;
  gtag("set", { user_id: null });
};

const readGtagField = (field: string, timeoutMs: number) =>
  new Promise<string | undefined>((resolve) => {
    const gtag = getGtag();
    if (!gtag || !state.measurementId) {
      resolve(undefined);
      return;
    }
    const timer = setTimeout(() => resolve(undefined), timeoutMs);
    try {
      gtag("get", state.measurementId, field, (value: unknown) => {
        clearTimeout(timer);
        resolve(
          value === undefined || value === null ? undefined : String(value),
        );
      });
    } catch {
      clearTimeout(timer);
      resolve(undefined);
    }
  });

export interface AnalyticsClientIds {
  clientId?: string;
  sessionId?: string;
}

/**
 * The browser's GA client/session ids. Send them with server requests that later
 * emit server-side events (e.g. create-order → `purchase`) so GA attributes the
 * server event to the same visitor and session/campaign. Resolves within
 * `timeoutMs` even when gtag.js is blocked, so it is safe on a pay click.
 */
export const getAnalyticsClientIds = async (
  timeoutMs = 500,
): Promise<AnalyticsClientIds> => {
  const [clientId, sessionId] = await Promise.all([
    readGtagField("client_id", timeoutMs),
    readGtagField("session_id", timeoutMs),
  ]);
  return {
    ...(clientId ? { clientId } : {}),
    ...(sessionId ? { sessionId } : {}),
  };
};

/** @internal Vitest only. */
export const resetAnalyticsClientForTesting = (): void => {
  state.appId = undefined;
  state.measurementId = undefined;
  state.lastPageViewUrl = undefined;
  state.lastPageLocation = undefined;
};
