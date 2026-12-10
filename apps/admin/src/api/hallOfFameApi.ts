import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import api from "@/lib/axios";
import type { AdminSuccessStory, SuccessStoryStatus } from "@/types/hallOfFame";

const SUCCESS_STORIES_KEY = ["admin-success-stories"] as const;

export const useSuccessStories = (status: SuccessStoryStatus) =>
  useQuery<AdminSuccessStory[]>({
    queryKey: [...SUCCESS_STORIES_KEY, status],
    queryFn: async () => {
      const response = await api.get("/admin/hall-of-fame/stories", {
        params: { status },
      });
      return response.data?.data ?? [];
    },
    staleTime: 5 * 60 * 1000,
  });

export const useReviewSuccessStory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: string;
      status: Exclude<SuccessStoryStatus, "pending">;
    }) => {
      const response = await api.patch(
        `/admin/hall-of-fame/stories/${encodeURIComponent(id)}`,
        { status },
      );
      return response.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: SUCCESS_STORIES_KEY }),
  });
};
