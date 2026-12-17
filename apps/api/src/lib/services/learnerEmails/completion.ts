import {
  getCourseNameAndSlugFromDB,
  hasFinishedEveryCourseChapterInDB,
} from "@/lib/database/queries/learnerEmails";
import type { LearnerEmailOutcome } from "@/lib/interfaces";
import { logger } from "@/lib/utils/logger";

import { sendLearnerEmail } from "./sender";

/**
 * Sends the Completion Email for a course the learner just finished. Awaited by the
 * chapter-toggle route; never throws, so it can't fail the toggle.
 */
export const notifyCourseCompleted = async (
  userId: string,
  courseId: string,
): Promise<LearnerEmailOutcome | null> => {
  try {
    const { data: finished, error: progressError } =
      await hasFinishedEveryCourseChapterInDB(userId, courseId);
    if (progressError || !finished) {
      if (progressError) {
        logger.warn("Completion email: could not check course progress", {
          userId,
          courseId,
          error: progressError,
        });
      }
      return null;
    }
    const { data: course, error } = await getCourseNameAndSlugFromDB(courseId);
    if (error || !course) {
      logger.warn("Completion email: course not found", {
        userId,
        courseId,
        error,
      });
      return null;
    }
    return await sendLearnerEmail({
      kind: "COMPLETION_EMAIL",
      userId,
      context: { item: { type: "COURSE", ...course } },
    });
  } catch (error) {
    logger.error("Completion email: notifier failed", {
      userId,
      courseId,
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
};
