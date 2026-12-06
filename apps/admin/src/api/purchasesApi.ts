import { keepPreviousData, useQuery } from "@tanstack/react-query";

import api from "@/lib/axios";
import type { PagedResult, PaymentFilters, PaymentRow } from "@/types/payments";
import { logApiError } from "@/utils/errorLogger";

export const purchasesPaths = {
  payments: "/admin/payments",
} as const;

const withoutEmpty = (params: object) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== "",
    ),
  );

export const usePayments = (filters: PaymentFilters) =>
  useQuery<PagedResult<PaymentRow>>({
    queryKey: ["purchases", "payments", filters],
    queryFn: async () => {
      try {
        const res = await api.get(purchasesPaths.payments, {
          params: withoutEmpty(filters),
        });
        return res.data?.data as PagedResult<PaymentRow>;
      } catch (error) {
        logApiError(error, "Fetch Payments", false);
        throw error;
      }
    },
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
  });
