import { routes, SITE_SETTING_DEFAULTS, toSiteSettings } from "@tbe/constants";
import { queryKeys, useQuery } from "@tbe/query";
import type { SiteSettings } from "@tbe/types";
import { fetchPublicApi } from "@tbe/utils";

export interface UseSiteSettingsResult {
  /** Effective switches; the safe defaults (today's behaviour) until real values load. */
  settings: SiteSettings;
  /** True once real values have loaded (false while loading or after an error). */
  isLoaded: boolean;
}

const SITE_SETTINGS_STALE_TIME = 60 * 1000;

const fetchSiteSettings = async (): Promise<SiteSettings> =>
  toSiteSettings(await fetchPublicApi<unknown>(routes.api.siteSettings));

/** Reads the public Site Settings; never throws and never blocks rendering. */
export const useSiteSettings = (): UseSiteSettingsResult => {
  const { data } = useQuery({
    queryKey: queryKeys.siteSettings.all,
    queryFn: fetchSiteSettings,
    staleTime: SITE_SETTINGS_STALE_TIME,
    refetchOnWindowFocus: true,
    retry: 1,
  });

  return {
    settings: data ?? SITE_SETTING_DEFAULTS,
    isLoaded: data !== undefined,
  };
};
