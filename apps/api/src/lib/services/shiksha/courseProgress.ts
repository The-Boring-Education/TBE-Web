import type { SubmitMiniProjectRequest } from "@tbe/types";

import { apiStatusCodes } from "@/lib/constants";
import { awardPoints, updateUserCourseChapterInDB } from "@/lib/database";
import { httpsUrl, validRepository } from "@/lib/validation/shiksha";

import { loadCourseForViewer } from "./courseAccess";

export { getCourseProgress } from "./progressCounts";

type StepTarget = { userId: string; courseId: string; stepId: string };
type Submission = SubmitMiniProjectRequest & StepTarget;

const saveProgress = async (
  input: Submission | (StepTarget & { isCompleted: boolean }),
) => {
  const { userId, courseId, stepId } = input;
  const project = "repoUrl" in input;
  const isCompleted = project || input.isCompleted;
  const failure = (code: number, message: string) => ({
    code,
    message,
    status: false as const,
  });
  const failed = failure(
    apiStatusCodes.INTERNAL_SERVER_ERROR,
    project ? "Failed to save submission" : "Failed to update chapter status",
  );
  if (
    !userId ||
    typeof courseId !== "string" ||
    !courseId ||
    typeof stepId !== "string" ||
    !stepId ||
    typeof isCompleted !== "boolean"
  ) {
    return failure(
      apiStatusCodes.BAD_REQUEST,
      "Invalid course, step or completion status",
    );
  }
  try {
    const load = () =>
      loadCourseForViewer({
        courseId,
        viewer: { userId, isAdmin: false },
        allowEnrolledWhenUnpublished: true,
      });
    const { data: course, notFound } = await load();
    if (!course)
      return notFound
        ? failure(apiStatusCodes.NOT_FOUND, "Course not found")
        : failed;
    const step = course.chapters?.find((s) => String(s._id) === stepId);
    if (!step)
      return failure(apiStatusCodes.NOT_FOUND, "Step not found in this course");
    if (course.access?.lockedStepIds.includes(stepId)) {
      return failure(
        apiStatusCodes.FORBIDDEN,
        "This step is locked. Unlock the full course to continue.",
      );
    }
    if (project !== (step.type === "MINI_PROJECT")) {
      return failure(
        apiStatusCodes.BAD_REQUEST,
        "Only Mini Projects are completed by submitting a repository",
      );
    }
    if (
      project &&
      (!validRepository(input.repoUrl) ||
        (input.liveUrl !== undefined &&
          (!httpsUrl(input.liveUrl) || input.liveUrl.length > 300)))
    ) {
      return failure(
        apiStatusCodes.BAD_REQUEST,
        "Use https://github.com/owner/repo and an optional HTTPS live URL (300 characters maximum)",
      );
    }
    const saved = await updateUserCourseChapterInDB({
      userId,
      courseId,
      chapterId: stepId,
      steps: course.chapters ?? [],
      isCompleted,
      links: project
        ? { repoUrl: input.repoUrl, liveUrl: input.liveUrl }
        : undefined,
    });
    if (saved.error || !saved.data) return failed;
    const gamification =
      !project || saved.firstSubmission
        ? await awardPoints({
            userId,
            isCompleted,
            itemId: stepId,
            actionType: project
              ? "COMPLETE_COURSE_MINI_PROJECT"
              : "COMPLETE_COURSE_CHAPTER",
          })
        : undefined;
    const solutionUrl = project
      ? (step.solutionUrl ??
        (await load()).data?.chapters?.find((s) => String(s._id) === stepId)
          ?.solutionUrl)
      : undefined;
    return {
      code: apiStatusCodes.OKAY,
      status: true as const,
      gamification,
      message: project
        ? "Submission saved"
        : "Chapter status updated successfully",
      data: project
        ? {
            submission: saved.submission,
            solutionUrl,
            progress: saved.progress,
            isCompleted: saved.data.isCompleted,
          }
        : saved.data,
    };
  } catch {
    return failed;
  }
};

export const completeStep = (input: StepTarget & { isCompleted: boolean }) =>
  saveProgress(input);

export const submitMiniProject = (input: Submission) => saveProgress(input);
