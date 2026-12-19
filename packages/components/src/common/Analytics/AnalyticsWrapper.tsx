"use client";

import type { AnalyticsAppId } from "@tbe/analytics";
import { useAnalyticsShell } from "@tbe/analytics/react";
import { useAuth } from "@tbe/auth";
import { usePathname, useSearchParams } from "next/navigation";

/** Analytics for an App Router app. Mount once in the root providers. */
const AnalyticsWrapper = ({
  appId,
  children,
}: {
  appId: AnalyticsAppId;
  children: React.ReactNode;
}) => {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, isLoading } = useAuth();
  const query = searchParams?.toString();

  useAnalyticsShell({
    appId,
    url: pathname ? `${pathname}${query ? `?${query}` : ""}` : undefined,
    userId: user?.id ?? null,
    isUserLoading: isLoading,
  });

  return <>{children}</>;
};

export default AnalyticsWrapper;
