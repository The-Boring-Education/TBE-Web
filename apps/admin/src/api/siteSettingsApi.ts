import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SiteSettingRecord, SiteSettingUpdateRequest } from "@tbe/types";

import api from "@/lib/axios";
import { logApiError } from "@/utils/errorLogger";

const SITE_SETTINGS_QUERY_KEY = ["site-settings"];

export const useSiteSettingRecords = () => {
  const query = useQuery<SiteSettingRecord[]>({
    queryKey: SITE_SETTINGS_QUERY_KEY,
    queryFn: async () => {
      try {
        const res = await api.get("/admin/site-settings");
        return (res.data?.data || []) as SiteSettingRecord[];
      } catch (error) {
        logApiError(error, "Fetch Site Settings", false);
        throw error;
      }
    },
    staleTime: 30 * 1000,
    retry: 2,
  });

  return { ...query, data: query.data || [] };
};

export const useUpdateSiteSetting = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: SiteSettingUpdateRequest) => {
      const res = await api.patch("/admin/site-settings", payload);
      return res.data?.data as SiteSettingRecord;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: SITE_SETTINGS_QUERY_KEY }),
  });
};
