import type { AnalyticsAppId } from "@tbe/analytics";
import { useAnalyticsShell } from "@tbe/analytics/react";
import { useAuth } from "@tbe/auth";
import { useRouter } from "next/router";

/**
 * Analytics for a Pages Router app. Call exactly once, in `_app.tsx`, with the
 * app's hardcoded id. To send events from components, import `trackEvent`
 * from `@tbe/analytics` — do not call this hook there.
 */
const useTracking = (appId: AnalyticsAppId): void => {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useAnalyticsShell({
    appId,
    url: router.isReady ? router.asPath : undefined,
    userId: user?.id ?? null,
    isUserLoading: isLoading,
  });
};

export default useTracking;
