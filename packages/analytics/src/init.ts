import type { AnalyticsAppId } from "./apps";
import { readMeasurementIdFromEnv, setClientConfig } from "./client";
import { installDelegatedListeners } from "./delegated";

export interface InitAnalyticsOptions {
  /** Which product this bundle is. Hardcode it in the app shell — never from env. */
  appId: AnalyticsAppId;
  /** GA4 measurement id (`G-…`). Defaults to `NEXT_PUBLIC_ANALYTICS_ID`. */
  measurementId?: string;
  /** Delegated `ui_click` / `ui_form_submit` capture. Default true. */
  captureInteractions?: boolean;
}

const GTAG_SRC = "https://www.googletagmanager.com/gtag/js";

let initializedFor: string | undefined;

/**
 * Load gtag.js once and configure GA4 for this app. Page views are NOT sent
 * automatically (`send_page_view: false`) — the app shell calls `trackPageView`
 * so SPA navigations are counted exactly once.
 */
export const initAnalytics = ({
  appId,
  measurementId = readMeasurementIdFromEnv(),
  captureInteractions = true,
}: InitAnalyticsOptions): void => {
  if (typeof window === "undefined") return;
  setClientConfig({ appId, measurementId });
  if (!measurementId || initializedFor === measurementId) return;
  initializedFor = measurementId;

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== "function") {
    // gtag.js only processes `arguments` objects pushed onto the dataLayer — not arrays.
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer?.push(arguments);
    };
  }
  window.gtag("js", new Date());
  window.gtag("set", { app_id: appId });
  window.gtag("config", measurementId, { send_page_view: false });

  if (!document.querySelector(`script[src^="${GTAG_SRC}"]`)) {
    const script = document.createElement("script");
    script.async = true;
    script.src = `${GTAG_SRC}?id=${encodeURIComponent(measurementId)}`;
    document.head.appendChild(script);
  }

  if (captureInteractions) installDelegatedListeners();
};

/** @internal Vitest only. */
export const resetInitForTesting = (): void => {
  initializedFor = undefined;
};
