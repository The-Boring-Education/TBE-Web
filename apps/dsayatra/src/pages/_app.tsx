import "@tbe/components/styles/common.css";
import "@/index.css";

import { SiteSearchProvider } from "@tbe/components";
import { routes } from "@tbe/constants";
import { useTracking } from "@tbe/hooks";
import type { AppProps } from "next/app";
import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect } from "react";

import DsaDashboardLayout from "@/components/layout/DsaDashboardLayout";
import Layout from "@/components/layout/Layout";
import { OnboardingCheck } from "@/components/onboarding/OnboardingCheck";
import { Providers } from "@/components/providers/Providers";

const DSA_APP_SHELL_PATHS = new Set([
  "/dashboard",
  "/sheets",
  "/revisions",
  "/topics",
  "/pattern-quiz",
  "/visualizers",
  "/visualizers/[slug]",
]);

const SITE_SEARCH_EXCLUDED_PATHS = [routes.dsayatra.login, "/auth/*"];

function AppWithShell({ Component, pageProps }: AppProps) {
  const router = useRouter();
  const useDsaShell = DSA_APP_SHELL_PATHS.has(router.pathname);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.classList.remove("light");
      document.documentElement.classList.add("dark");
    }
  }, []);

  useTracking("dsayatra");
  const page = <Component {...pageProps} />;

  return (
    <Providers>
      <SiteSearchProvider
        app="dsayatra"
        excludedPaths={SITE_SEARCH_EXCLUDED_PATHS}
        pathname={router.pathname}
        onNavigate={(href) => void router.push(href)}
      >
        <OnboardingCheck />
        {useDsaShell ? (
          <DsaDashboardLayout>{page}</DsaDashboardLayout>
        ) : (
          <Layout>{page}</Layout>
        )}
      </SiteSearchProvider>
    </Providers>
  );
}

export default function MyApp(props: AppProps) {
  return (
    <>
      <Head>
        <link rel="icon" type="image/svg+xml" href="/dsayatra_favicon.svg" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=0"
        />
      </Head>
      <AppWithShell {...props} />
    </>
  );
}
