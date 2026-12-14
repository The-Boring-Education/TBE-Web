import { encodeInterviewQuestionTitleForUrl } from "@tbe/utils";

import {
  getLearningProgressFromDB,
  type LearningProgress,
} from "@/lib/database/queries/learnerEmailAudiences";
import type { NextStep } from "@/lib/interfaces";

import { learnerEmailPlatformUrl } from "./links";

interface Candidate {
  recency: number;
  nextStep: NextStep;
}

/** Latest update among finished steps; legacy steps without times fall back to the record's. */
const recencyOf = (
  steps: { isCompleted?: boolean; updatedAt?: Date }[],
  recordUpdatedAt?: Date,
) => {
  const times = steps
    .filter((step) => step.isCompleted && step.updatedAt)
    .map((step) => new Date(step.updatedAt!).getTime());
  if (times.length > 0) return Math.max(...times);
  return recordUpdatedAt ? new Date(recordUpdatedAt).getTime() : 0;
};

/** The first unfinished step in content order, with progress counted against current content. */
const firstUnfinished = (
  content: { id: string; title: string }[],
  finished: Set<string>,
) => {
  const step = content.find((item) => !finished.has(item.id));
  if (!step) return null;
  return {
    step,
    done: content.filter((item) => finished.has(item.id)).length,
    total: content.length,
  };
};

/**
 * Next Step per learner: among started-but-unfinished courses (PUBLISHED only) and
 * interview sheets, the one with the most recent progress, at its first unfinished
 * chapter or question in content order. Learners without one are absent from the map.
 */
export const pickNextSteps = (
  progress: LearningProgress,
): Map<string, NextStep> => {
  const best = new Map<string, Candidate>();
  const consider = (userId: string, candidate: Candidate) => {
    const current = best.get(userId);
    if (!current || candidate.recency > current.recency) {
      best.set(userId, candidate);
    }
  };

  for (const enrollment of progress.enrollments) {
    const course = progress.courses.get(enrollment.courseId);
    if (!course) continue;
    const finished = new Set(
      enrollment.chapters.filter((c) => c.isCompleted).map((c) => c.chapterId),
    );
    if (finished.size === 0) continue;
    const next = firstUnfinished(course.chapters, finished);
    if (!next) continue;
    consider(enrollment.userId, {
      recency: recencyOf(enrollment.chapters, enrollment.updatedAt),
      nextStep: {
        itemType: "COURSE",
        itemId: enrollment.courseId,
        itemName: course.name,
        stepId: next.step.id,
        stepTitle: next.step.title,
        url: learnerEmailPlatformUrl(
          `/shiksha/${encodeURIComponent(course.slug)}/learn?chapterId=${encodeURIComponent(next.step.id)}`,
        ),
        done: next.done,
        total: next.total,
      },
    });
  }

  for (const record of progress.sheetProgress) {
    const sheet = progress.sheets.get(record.sheetId);
    if (!sheet) continue;
    const finished = new Set(
      record.questions.filter((q) => q.isCompleted).map((q) => q.questionId),
    );
    if (finished.size === 0) continue;
    const next = firstUnfinished(sheet.questions, finished);
    if (!next) continue;
    consider(record.userId, {
      recency: recencyOf(record.questions, record.updatedAt),
      nextStep: {
        itemType: "INTERVIEW_SHEET",
        itemId: record.sheetId,
        itemName: sheet.name,
        stepId: next.step.id,
        stepTitle: next.step.title,
        url: learnerEmailPlatformUrl(
          `/interview-prep/${encodeURIComponent(sheet.slug)}?question=${encodeURIComponent(
            encodeInterviewQuestionTitleForUrl(next.step.title),
          )}`,
        ),
        done: next.done,
        total: next.total,
      },
    });
  }

  return new Map(
    [...best.entries()].map(([userId, { nextStep }]) => [userId, nextStep]),
  );
};

/** Next Steps for a page of learners; throws if progress can't be read. */
export const resolveNextSteps = async (userIds: string[]) => {
  const { data, error } = await getLearningProgressFromDB(userIds);
  if (error || !data) throw new Error(error || "Learning progress unavailable");
  return pickNextSteps(data);
};
