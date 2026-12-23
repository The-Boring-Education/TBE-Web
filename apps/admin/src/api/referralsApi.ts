import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type {
  AdminReferralsOverviewResponse,
  AdminReferralStatusFilter,
} from "@tbe/types";

import api from "@/lib/axios";
import { logApiError } from "@/utils/errorLogger";

export interface AdminReferralsFilters {
  page: number;
  limit: number;
  status: AdminReferralStatusFilter;
  search?: string;
}

export const adminReferralsPath = "/admin/referrals" as const;

export const useAdminReferrals = (filters: AdminReferralsFilters) =>
  useQuery<AdminReferralsOverviewResponse>({
    queryKey: ["admin", "referrals", filters],
    queryFn: async () => {
      try {
        const res = await api.get(adminReferralsPath, {
          params: {
            page: filters.page,
            limit: filters.limit,
            status: filters.status,
            ...(filters.search?.trim()
              ? { search: filters.search.trim() }
              : {}),
          },
        });
        return res.data?.data as AdminReferralsOverviewResponse;
      } catch (error) {
        logApiError(error, "Fetch Admin Referrals", false);
        throw error;
      }
    },
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });
