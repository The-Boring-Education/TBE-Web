import {
  getCourseNameAndSlugFromDB,
  getSheetNameSlugAndQuestionIdsFromDB,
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

/**
 * Sends the sheet's Completion Email when a question toggle finishes it: the tick marked
 * a question complete, every question in the learner's progress is done, and that
 * progress covers every question in the sheet's current content. The sheet is only
 * read once the first two hold. Never throws, so it can't fail the toggle.
 */
export const notifySheetQuestionToggled = async ({
  userId,
  sheetId,
  userSheet,
  isCompleted,
}: {
  userId: string;
  sheetId: string;
  userSheet?: {
    questions?: { questionId?: unknown; isCompleted?: boolean }[];
  } | null;
  isCompleted: boolean;
}): Promise<LearnerEmailOutcome | null> => {
  try {
    const progress = userSheet?.questions ?? [];
    if (
      isCompleted !== true ||
      progress.length === 0 ||
      progress.some((q) => !q.isCompleted)
    ) {
      return null;
    }

    const { data: sheet, error } =
      await getSheetNameSlugAndQuestionIdsFromDB(sheetId);
    if (error || !sheet) {
      logger.warn("Completion email: sheet not found", {
        userId,
        sheetId,
        error,
      });
      return null;
    }

    const done = new Set(progress.map((q) => String(q.questionId)));
    if (
      sheet.questionIds.length === 0 ||
      !sheet.questionIds.every((id) => done.has(id))
    ) {
      return null;
    }

    return await sendLearnerEmail({
      kind: "COMPLETION_EMAIL",
      userId,
      context: {
        item: {
          type: "INTERVIEW_SHEET",
          id: sheet.id,
          name: sheet.name,
          slug: sheet.slug,
        },
      },
    });
  } catch (error) {
    logger.error("Completion email: sheet notifier failed", {
      userId,
      sheetId,
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
};
