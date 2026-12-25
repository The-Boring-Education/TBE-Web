"use client";

import { AuthProvider } from "@tbe/auth";
import { AnalyticsWrapper, SiteSearchProvider } from "@tbe/components";
import { routes } from "@tbe/constants";
import { TBEQueryProvider } from "@tbe/query";
import { usePathname, useRouter } from "next/navigation";
import React from "react";
import { Suspense } from "react";

import { TechYatraOnboardingGate } from "@/components/TechYatraOnboardingGate";

const SITE_SEARCH_EXCLUDED_PATHS = [routes.techyatra.login, "/auth/*"];

export function Providers({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  // Cast to avoid ReactNode mismatch when monorepo packages use different
  // @types/react (e.g. one allows bigint in ReactNode, the other does not).
  const content = children as Parameters<
    typeof TBEQueryProvider
  >[0]["children"];
  return (
    <AuthProvider>
      <TBEQueryProvider>
        <SiteSearchProvider
          app="techyatra"
          excludedPaths={SITE_SEARCH_EXCLUDED_PATHS}
          pathname={pathname ?? undefined}
          onNavigate={(href) => router.push(href)}
        >
          <Suspense fallback={<>{content}</>}>
            <AnalyticsWrapper appId="techyatra">
              <TechYatraOnboardingGate />
              {content}
            </AnalyticsWrapper>
          </Suspense>
        </SiteSearchProvider>
      </TBEQueryProvider>
    </AuthProvider>
  );
}
