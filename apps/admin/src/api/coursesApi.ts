import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { routes } from "@tbe/constants";
import type { CourseLearner } from "@tbe/types";

import api from "@/lib/axios";
import type {
  ChapterFormData,
  Course,
  CourseFormData,
  StepCompileResult,
  StepContentFormat,
  UserCourse,
} from "@/types";

const learnersPath = (courseId: string) =>
  `/admin/shiksha/${encodeURIComponent(courseId)}/learners`;

export const useCourseLearners = (courseId: string) =>
  useQuery({
    queryKey: ["course", courseId, "learners"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () =>
      (await api.get<{ data: CourseLearner[] }>(learnersPath(courseId))).data
        .data,
  });

export const exportCourseLearners = async (courseId: string) => {
  const { data } = await api.get<Blob>(learnersPath(courseId), {
    params: { format: "csv" },
    responseType: "blob",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(data);
  link.download = `learners-${courseId}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
};

interface UserCoursesResponse {
  data: UserCourse[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export const useUserCourses = (page = 1, limit = 10, search = "") => {
  const query = useQuery<UserCoursesResponse>({
    queryKey: ["user-courses", page, limit, search],
    queryFn: async () => {
      const response = await api.get("/admin/dashboard", {
        params: {
          type: "user-courses",
          page,
          limit,
          search,
        },
      });

      const { items, total, totalPages } = response.data?.data || [];

      return {
        data: items,
        pagination: {
          page,
          limit,
          total,
          totalPages,
        },
      };
    },
  });

  return {
    ...query,
    data: query.data?.data || [],
    pagination: query.data?.pagination || {
      total: 0,
      page,
      limit,
      totalPages: 0,
    },
    isLoading: query.isLoading,
  };
};

export const useCourses = () => {
  return useQuery<Course[]>({
    queryKey: ["courses"],
    queryFn: async () => {
      const response = await api.get("/shiksha");
      return response.data?.data || [];
    },
  });
};

export const useCourse = (courseId?: string) => {
  return useQuery<Course>({
    queryKey: ["course", courseId],
    queryFn: async () => {
      if (!courseId) throw new Error("Course ID is required");
      const response = await api.get(`/shiksha/${courseId}`);
      return response.data?.data;
    },
    enabled: Boolean(courseId),
  });
};

export async function requestCoursePreview(courseId: string) {
  const { data } = await api.post<{ data: { token: string } }>(
    routes.api.coursePreviewToken(courseId),
  );
  if (!data.data?.token) throw new Error("Preview unavailable");
  return data.data.token;
}

export const useCreateCourse = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CourseFormData) => {
      const response = await api.post("/shiksha", {
        ...payload,
        title: payload.name,
      });
      return response.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["courses"] });
    },
  });
};

export const useUpdateCourse = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      courseId,
      data,
    }: {
      courseId: string;
      data: Partial<CourseFormData>;
    }) => {
      const response = await api.patch(`/shiksha/${courseId}`, {
        ...data,
        ...(data.name ? { title: data.name } : {}),
      });
      return response.data?.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      queryClient.invalidateQueries({
        queryKey: ["course", variables.courseId],
      });
    },
  });
};

export const useDeleteCourse = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (courseId: string) => {
      const response = await api.delete(`/shiksha/${courseId}`);
      return response.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["courses"] });
    },
  });
};

export const useUpdateCourseStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      courseId,
      status,
    }: {
      courseId: string;
      status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
    }) => {
      const response = await api.patch(`/shiksha/${courseId}/status`, {
        status,
      });
      return response.data?.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      queryClient.invalidateQueries({
        queryKey: ["course", variables.courseId],
      });
    },
  });
};

export const useCreateChapter = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      courseId,
      data,
    }: {
      courseId: string;
      data: ChapterFormData;
    }) => {
      const response = await api.post(`/shiksha/${courseId}/chapter`, data);
      return response.data?.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      queryClient.invalidateQueries({
        queryKey: ["course", variables.courseId],
      });
    },
  });
};

export const useUpdateChapter = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      courseId,
      chapterId,
      data,
    }: {
      courseId: string;
      chapterId: string;
      data: Partial<ChapterFormData>;
    }) => {
      const response = await api.patch(
        `/shiksha/${courseId}/chapter/${chapterId}`,
        data,
      );
      return response.data?.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      queryClient.invalidateQueries({
        queryKey: ["course", variables.courseId],
      });
    },
  });
};

export const useDeleteChapter = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      courseId,
      chapterId,
    }: {
      courseId: string;
      chapterId: string;
    }) => {
      const response = await api.delete(
        `/shiksha/${courseId}/chapter/${chapterId}`,
      );
      return response.data?.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      queryClient.invalidateQueries({
        queryKey: ["course", variables.courseId],
      });
    },
  });
};

/** Compiles a step exactly as learners will receive it, for Admin's live preview. */
export const compileStepPreview = async (
  content: string,
  format: StepContentFormat,
): Promise<StepCompileResult> => {
  const response = await api.post("/admin/shiksha/compile", {
    content,
    format,
  });
  return response.data?.data as StepCompileResult;
};
