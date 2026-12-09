import "@/styles/globals.css";

import { useAnalyticsShell } from "@tbe/analytics/react";
import { AuthProvider, getAccessToken, useAuth } from "@tbe/auth";
import { TBEQueryProvider } from "@tbe/query";
import type { AppProps } from "next/app";
import { useRouter } from "next/router";
import { useEffect } from "react";

function AnalyticsShell() {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  useAnalyticsShell({
    appId: "contributor",
    url: router.isReady ? router.asPath : undefined,
    userId: user?.id ?? null,
    isUserLoading: isLoading,
  });
  return null;
}

function CrossTabAuthSync() {
  const { isAuthenticated, refreshSession, signOut } = useAuth();

  useEffect(() => {
    const syncAuth = () => {
      const hasToken = Boolean(getAccessToken());
      if (isAuthenticated && !hasToken) {
        // Logged out in another tab
        signOut();
      } else if (!isAuthenticated && hasToken) {
        // Logged in in another tab
        refreshSession();
      }
    };

    window.addEventListener("focus", syncAuth);
    window.addEventListener("storage", syncAuth);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        syncAuth();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.removeEventListener("focus", syncAuth);
      window.removeEventListener("storage", syncAuth);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [isAuthenticated, refreshSession, signOut]);

  return null;
}

export default function App({ Component, pageProps }: AppProps) {
  return (
    <AuthProvider>
      <TBEQueryProvider>
        <CrossTabAuthSync />
        <AnalyticsShell />
        <Component {...pageProps} />
      </TBEQueryProvider>
    </AuthProvider>
  );
}
