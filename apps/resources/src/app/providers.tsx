"use client";

import { AuthProvider } from "@tbe/auth";
import { AnalyticsWrapper, SiteSearchProvider } from "@tbe/components";
import { TBEQueryProvider } from "@tbe/query";
import { usePathname, useRouter } from "next/navigation";
import React from "react";
import { Suspense } from "react";

const SITE_SEARCH_EXCLUDED_PATHS = ["/login", "/auth/*"];

export function Providers({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const content = children as Parameters<
    typeof TBEQueryProvider
  >[0]["children"];

  return (
    <AuthProvider>
      <TBEQueryProvider>
        <SiteSearchProvider
          app="resources"
          excludedPaths={SITE_SEARCH_EXCLUDED_PATHS}
          pathname={pathname}
          theme="dark"
          onNavigate={(href) => router.push(href)}
        >
          <Suspense fallback={<>{content}</>}>
            <AnalyticsWrapper appId="resources">{content}</AnalyticsWrapper>
          </Suspense>
        </SiteSearchProvider>
      </TBEQueryProvider>
    </AuthProvider>
  );
}
