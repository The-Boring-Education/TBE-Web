import { routes } from "@tbe/constants";
import {
  CACHE_TIMES,
  queryKeys,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tbe/query";
import type { EmailPreferences } from "@tbe/types";
import { sendRequest } from "@tbe/utils";

import useUser from "./useUser";

export interface UseEmailPreferencesResult {
  /** Null while loading or when the preferences couldn't be read. */
  preferences: EmailPreferences | null;
  loading: boolean;
  updatePreferences: (
    changes: Partial<EmailPreferences>,
  ) => Promise<EmailPreferences>;
  updating: boolean;
}

/** `sendRequest` resolves HTTP failures, so check the envelope and throw on failure. */
const unwrap = (res: unknown): EmailPreferences => {
  const r = (res ?? {}) as {
    status?: unknown;
    message?: string;
    data?: EmailPreferences;
  };
  if (r.status !== true || !r.data) {
    throw new Error(r.message || "Failed to load email preferences");
  }
  return r.data;
};

/** Read and change the learner's Email Preferences, updating optimistically. */
export const useEmailPreferences = (): UseEmailPreferencesResult => {
  const { user } = useUser();
  const queryClient = useQueryClient();
  const key = queryKeys.user.emailPreferences(user?.id ?? "");

  const { data, isLoading } = useQuery({
    queryKey: key,
    queryFn: async () =>
      unwrap(
        await sendRequest({ method: "GET", url: routes.api.emailPreferences }),
      ),
    ...CACHE_TIMES.STANDARD,
    enabled: !!user?.id,
  });

  const { mutateAsync, isPending } = useMutation({
    mutationFn: async (changes: Partial<EmailPreferences>) =>
      unwrap(
        await sendRequest({
          method: "PATCH",
          url: routes.api.emailPreferences,
          body: changes,
        }),
      ),
    onMutate: async (changes) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<EmailPreferences>(key);
      if (previous) queryClient.setQueryData(key, { ...previous, ...changes });
      return { previous };
    },
    onError: (_error, _changes, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSuccess: (prefs) => {
      queryClient.setQueryData(key, prefs);
      // Leaderboard emails are also part of the leaderboard preferences.
      void queryClient.invalidateQueries({
        queryKey: queryKeys.gamification.preferences(user?.id ?? ""),
      });
    },
  });

  return {
    preferences: data ?? null,
    loading: isLoading,
    updatePreferences: mutateAsync,
    updating: isPending,
  };
};
