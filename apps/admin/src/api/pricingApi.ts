import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import api from "@/lib/axios";
import type { PlanPayload, SubscriptionPlan } from "@/types/pricing";
import { logApiError } from "@/utils/errorLogger";

export const pricingPaths = {
  plans: "/admin/subscription-plans",
} as const;

export const useSubscriptionPlans = () =>
  useQuery<SubscriptionPlan[]>({
    queryKey: ["pricing", "plans"],
    queryFn: async () => {
      try {
        const res = await api.get(pricingPaths.plans);
        return (res.data?.data ?? []) as SubscriptionPlan[];
      } catch (error) {
        logApiError(error, "Fetch Pricing Plans", false);
        throw error;
      }
    },
    staleTime: 60 * 1000,
  });

/** Creates or updates one plan (keyed by product and plan key). */
export const useSavePlan = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (plan: PlanPayload) =>
      api.post(pricingPaths.plans, { plans: [plan] }).then((r) => r.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["pricing"] }),
  });
};

export const useDeletePlan = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      productType,
      planKey,
    }: Pick<SubscriptionPlan, "productType" | "planKey">) =>
      api
        .delete(pricingPaths.plans, { params: { productType, planKey } })
        .then((r) => r.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["pricing"] }),
  });
};
