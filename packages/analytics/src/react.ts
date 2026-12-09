import { useEffect, useRef } from "react";

import type { AnalyticsAppId } from "./apps";
import { flushAuthLifecycle } from "./authLifecycle";
import { trackPageView } from "./client";
import { initAnalytics } from "./init";

export interface AnalyticsShellOptions {
  appId: AnalyticsAppId;
  /** Current path + query. Pass `undefined` until the router is ready. */
  url?: string;
  /** Signed-in user id, or null when signed out. */
  userId?: string | null;
  /** True while auth is still resolving; identity events wait for it. */
  isUserLoading?: boolean;
  /** Defaults to `NEXT_PUBLIC_ANALYTICS_ID` (pass explicitly in Vite apps). */
  measurementId?: string;
}

/**
 * Mount exactly once per app (in the root shell). Loads GA, sends one
 * `page_view` per URL, and keeps GA User-ID + login/sign_up/logout in sync.
 * Components that only need to send events import `trackEvent` directly.
 */
export const useAnalyticsShell = ({
  appId,
  url,
  userId = null,
  isUserLoading = false,
  measurementId,
}: AnalyticsShellOptions): void => {
  const previousUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    initAnalytics({ appId, measurementId });
  }, [appId, measurementId]);

  useEffect(() => {
    if (url) trackPageView(url);
  }, [url]);

  useEffect(() => {
    if (isUserLoading) return;
    previousUserIdRef.current = flushAuthLifecycle(
      userId,
      previousUserIdRef.current,
    );
  }, [userId, isUserLoading]);
};
