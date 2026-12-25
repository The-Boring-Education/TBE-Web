import { routes, SITE_SETTING_DEFAULTS, toSiteSettings } from "@tbe/constants";
import { queryKeys, useQuery } from "@tbe/query";
import type { SiteSettings } from "@tbe/types";
import { fetchPublicApi } from "@tbe/utils/api";

export interface UseSiteSettingsResult {
  /** Effective switches; the safe defaults (today's behaviour) while loading or when the latest fetch failed. */
  settings: SiteSettings;
  /** True while real values are in use (false while loading or after an error). */
  isLoaded: boolean;
}

const SITE_SETTINGS_STALE_TIME = 60 * 1000;

const fetchSiteSettings = async (baseUrl?: string): Promise<SiteSettings> =>
  toSiteSettings(
    await fetchPublicApi<unknown>(routes.api.siteSettings, { baseUrl }),
  );

/** Reads the public Site Settings; never throws and never blocks rendering. */
export const useSiteSettings = (apiBaseUrl?: string): UseSiteSettingsResult => {
  const { data, isError } = useQuery({
    queryKey: apiBaseUrl
      ? [...queryKeys.siteSettings.all, apiBaseUrl]
      : queryKeys.siteSettings.all,
    queryFn: () => fetchSiteSettings(apiBaseUrl),
    staleTime: SITE_SETTINGS_STALE_TIME,
    // The provider stays mounted across navigation, so poll for admin changes while the tab is active.
    refetchInterval: SITE_SETTINGS_STALE_TIME,
    refetchOnWindowFocus: true,
    retry: 1,
  });

  // A failed refetch keeps the previous data in the cache; don't keep acting on it.
  const liveSettings = isError ? undefined : data;
  return {
    settings: liveSettings ?? SITE_SETTING_DEFAULTS,
    isLoaded: liveSettings !== undefined,
  };
};
