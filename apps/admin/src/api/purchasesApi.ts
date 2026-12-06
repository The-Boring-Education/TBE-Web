import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import api from "@/lib/axios";
import type {
  AccessRecordFilters,
  AccessRecordRow,
  GrantAccessPayload,
  PagedResult,
  PaymentFilters,
  PaymentRow,
  RevokeAccessPayload,
} from "@/types/payments";
import { logApiError } from "@/utils/errorLogger";

export const purchasesPaths = {
  payments: "/admin/payments",
  productAccess: "/admin/product-access",
  revokeProductAccess: "/admin/product-access/revoke",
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

export const useAccessRecords = (filters: AccessRecordFilters) =>
  useQuery<PagedResult<AccessRecordRow>>({
    queryKey: ["purchases", "access", filters],
    queryFn: async () => {
      try {
        const res = await api.get(purchasesPaths.productAccess, {
          params: withoutEmpty(filters),
        });
        return res.data?.data as PagedResult<AccessRecordRow>;
      } catch (error) {
        logApiError(error, "Fetch Access Holders", false);
        throw error;
      }
    },
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
  });

export const useGrantAccess = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: GrantAccessPayload) =>
      api.post(purchasesPaths.productAccess, payload).then((r) => r.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["purchases"] }),
  });
};

export const useRevokeAccess = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: RevokeAccessPayload) =>
      api.post(purchasesPaths.revokeProductAccess, payload).then((r) => r.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["purchases"] }),
  });
};
