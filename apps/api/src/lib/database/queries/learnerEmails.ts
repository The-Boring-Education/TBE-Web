import type { EmailPreferences } from "@tbe/types";
import mongoose from "mongoose";

import { LEARNER_EMAIL_RUN } from "@/lib/constants";
import type {
  LearnerEmailContext,
  LearnerEmailFailureReason,
  LearnerEmailKind,
  LearnerEmailSkipReason,
  LearnerEmailUnsubscribeScope,
  UserEmailPreferences,
} from "@/lib/interfaces";
import { logger } from "@/lib/utils/logger";

import InterviewSheet from "../models/InterviewPrep/Sheet";
import LearnerEmailDelivery from "../models/LearnerEmailDelivery";
import Course from "../models/Shiksha/Course";
import UserCourse from "../models/Shiksha/UserCourse";
import User from "../models/User";

type QueryResult<T> = { data?: T; error?: string };

type LedgerConflict = Extract<
  LearnerEmailSkipReason,
  "ALREADY_SENT" | "DAILY_LIMIT"
>;

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const isDuplicateKeyError = (
  error: unknown,
): error is { code: number; keyPattern?: Record<string, unknown> } =>
  typeof error === "object" &&
  error !== null &&
  (error as { code?: unknown }).code === 11000;

export interface LearnerEmailRecipient {
  id: string;
  name: string;
  email: string;
  emailPreferences?: UserEmailPreferences;
  invitesSent?: number;
}

export const getLearnerEmailRecipientFromDB = async (
  userId: string,
): Promise<QueryResult<LearnerEmailRecipient | null>> => {
  try {
    if (!mongoose.isValidObjectId(userId)) return { data: null };
    const user = await User.findOne({ _id: { $eq: userId } })
      .select({
        name: 1,
        email: 1,
        emailPreferences: 1,
        "community.invitesSent": 1,
      })
      .lean();
    if (!user) return { data: null };
    return {
      data: {
        id: String(user._id),
        name: user.name || "",
        email: user.email || "",
        emailPreferences: user.emailPreferences,
        invitesSent: user.community?.invitesSent,
      },
    };
  } catch (error) {
    logger.error("DB: getLearnerEmailRecipientFromDB failed", {
      userId,
      error: errorMessage(error),
    });
    return { error: "Failed to load learner" };
  }
};

export const recordCommunityInviteInDB = async (
  userId: string,
  now: Date,
): Promise<QueryResult<true>> => {
  try {
    const result = await User.updateOne(
      { _id: { $eq: userId } },
      {
        $inc: { "community.invitesSent": 1 },
        $set: { "community.lastInvitedAt": now },
      },
    );
    if (!result.matchedCount) return { error: "Learner not found" };
    return { data: true };
  } catch (error) {
    logger.error("DB: recordCommunityInviteInDB failed", {
      userId,
      error: errorMessage(error),
    });
    return { error: "Failed to record community invite" };
  }
};

export const recordCommunityJoinedInDB = async (
  userId: string,
): Promise<QueryResult<true>> => {
  try {
    await User.updateOne(
      { _id: { $eq: userId }, "community.joinedAt": null },
      { $set: { "community.joinedAt": new Date() } },
    );
    return { data: true };
  } catch (error) {
    logger.error("DB: recordCommunityJoinedInDB failed", {
      userId,
      error: errorMessage(error),
    });
    return { error: "Failed to record community join" };
  }
};

export const getCourseNameAndSlugFromDB = async (
  courseId: string,
): Promise<QueryResult<{ id: string; name: string; slug: string } | null>> => {
  try {
    if (!mongoose.isValidObjectId(courseId)) return { data: null };
    const course = await Course.findOne({ _id: { $eq: courseId } })
      .select({ name: 1, slug: 1 })
      .lean();
    if (!course) return { data: null };
    return {
      data: { id: String(course._id), name: course.name, slug: course.slug },
    };
  } catch (error) {
    logger.error("DB: getCourseNameAndSlugFromDB failed", {
      courseId,
      error: errorMessage(error),
    });
    return { error: "Failed to load course" };
  }
};

/**
 * True only when the learner has ticked every chapter the course has. UserCourse.isCompleted
 * isn't enough: legacy enrollments start with no chapter rows, so one tick marks them complete.
 */
export const hasFinishedEveryCourseChapterInDB = async (
  userId: string,
  courseId: string,
): Promise<QueryResult<boolean>> => {
  try {
    if (
      !mongoose.isValidObjectId(userId) ||
      !mongoose.isValidObjectId(courseId)
    )
      return { data: false };
    const [course, userCourse] = await Promise.all([
      Course.findOne({ _id: { $eq: courseId } })
        .select({ "chapters._id": 1 })
        .lean(),
      UserCourse.findOne({
        userId: { $eq: userId },
        courseId: { $eq: courseId },
      })
        .select({ chapters: 1 })
        .lean(),
    ]);
    const chapterIds = (course?.chapters || []).map((chapter) =>
      String(chapter._id),
    );
    if (!userCourse || chapterIds.length === 0) return { data: false };
    const completed = new Set(
      (userCourse.chapters || [])
        .filter((chapter) => chapter.isCompleted)
        .map((chapter) => String(chapter.chapterId)),
    );
    return { data: chapterIds.every((id) => completed.has(id)) };
  } catch (error) {
    logger.error("DB: hasFinishedEveryCourseChapterInDB failed", {
      userId,
      courseId,
      error: errorMessage(error),
    });
    return { error: "Failed to load course progress" };
  }
};

/** The sheet's name, slug and current question ids, to check a learner covered every question. */
export const getSheetNameSlugAndQuestionIdsFromDB = async (
  sheetId: string,
): Promise<
  QueryResult<{
    id: string;
    name: string;
    slug: string;
    questionIds: string[];
  } | null>
> => {
  try {
    if (!mongoose.isValidObjectId(sheetId)) return { data: null };
    const sheet = await InterviewSheet.findOne({ _id: { $eq: sheetId } })
      .select({ name: 1, slug: 1, "questions._id": 1 })
      .lean();
    if (!sheet) return { data: null };
    return {
      data: {
        id: String(sheet._id),
        name: sheet.name,
        slug: sheet.slug,
        questionIds: (sheet.questions ?? []).map((q) => String(q._id)),
      },
    };
  } catch (error) {
    logger.error("DB: getSheetNameSlugAndQuestionIdsFromDB failed", {
      sheetId,
      error: errorMessage(error),
    });
    return { error: "Failed to load sheet" };
  }
};

const toEmailPreferences = (user: {
  emailPreferences?: UserEmailPreferences;
  leaderboard?: { emails?: boolean };
}): EmailPreferences => ({
  completionEmails: user.emailPreferences?.completionEmails !== false,
  dailyNudges: user.emailPreferences?.dailyNudges !== false,
  communityInvites: user.emailPreferences?.communityInvites !== false,
  leaderboardEmails: user.leaderboard?.emails !== false,
});

/** All four Email Preferences for a learner; a missing value reads as on. Null when the learner is missing. */
export const getEmailPreferencesFromDB = async (
  userId: string,
): Promise<QueryResult<EmailPreferences | null>> => {
  try {
    const user = await User.findById(userId)
      .select({ emailPreferences: 1, leaderboard: 1 })
      .lean();
    return { data: user ? toEmailPreferences(user) : null };
  } catch (error) {
    logger.error("DB: getEmailPreferencesFromDB failed", {
      userId,
      error: errorMessage(error),
    });
    return { error: "Failed to load email preferences" };
  }
};

/** Writes the given Email Preferences; `leaderboardEmails` maps onto `leaderboard.emails`. */
export const updateEmailPreferencesInDB = async (
  userId: string,
  changes: Partial<EmailPreferences>,
): Promise<QueryResult<EmailPreferences | null>> => {
  try {
    const update: Record<string, boolean> = {};
    for (const key of [
      "completionEmails",
      "dailyNudges",
      "communityInvites",
      "leaderboardEmails",
    ] as const) {
      const value = changes[key];
      if (typeof value !== "boolean") continue;
      update[
        key === "leaderboardEmails"
          ? "leaderboard.emails"
          : `emailPreferences.${key}`
      ] = value;
    }
    if (Object.keys(update).length === 0) {
      return { error: "No email preferences to update" };
    }
    const user = await User.findByIdAndUpdate(
      userId,
      { $set: update },
      { new: true, projection: { emailPreferences: 1, leaderboard: 1 } },
    ).lean();
    return { data: user ? toEmailPreferences(user) : null };
  } catch (error) {
    logger.error("DB: updateEmailPreferencesInDB failed", {
      userId,
      error: errorMessage(error),
    });
    return { error: "Failed to update email preferences" };
  }
};

/** Turns the scope's Email Preference off; "all" also turns off leaderboard emails. */
export const turnOffLearnerEmailPreferenceInDB = async (
  userId: string,
  scope: LearnerEmailUnsubscribeScope,
): Promise<QueryResult<true>> => {
  try {
    const update =
      scope === "all"
        ? {
            "emailPreferences.completionEmails": false,
            "emailPreferences.dailyNudges": false,
            "emailPreferences.communityInvites": false,
            "leaderboard.emails": false,
          }
        : { [`emailPreferences.${scope}`]: false };
    await User.updateOne({ _id: userId }, { $set: update });
    return { data: true };
  } catch (error) {
    logger.error("DB: turnOffLearnerEmailPreferenceInDB failed", {
      userId,
      scope,
      error: errorMessage(error),
    });
    return { error: "Failed to update email preferences" };
  }
};

const conflictFromDuplicate = (error: {
  keyPattern?: Record<string, unknown>;
}): LedgerConflict =>
  error.keyPattern && "scheduledDay" in error.keyPattern
    ? "DAILY_LIMIT"
    : "ALREADY_SENT";

const retryableCompletions = (now: Date) => ({
  kind: "COMPLETION_EMAIL",
  status: "FAILED",
  "failure.reason": { $in: ["REJECTED", "ERROR"] },
  createdAt: { $gte: new Date(now.getTime() - 24 * 60 * 60 * 1000), $lte: now },
  attempts: { $lt: 3 },
});

interface RetryDelivery {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  attempts: number;
  context: LearnerEmailContext["COMPLETION_EMAIL"];
}

export const getCompletionRetryPageFromDB = async (
  now: Date,
  cursor: string | null,
): Promise<QueryResult<RetryDelivery[]>> => {
  try {
    const data = await LearnerEmailDelivery.find({
      ...retryableCompletions(now),
      ...(cursor && { _id: { $gt: new mongoose.Types.ObjectId(cursor) } }),
    })
      .select({ userId: 1, attempts: 1, context: 1 })
      .sort({ _id: 1 })
      .limit(LEARNER_EMAIL_RUN.PAGE_SIZE)
      .lean<RetryDelivery[]>();
    return { data };
  } catch (error) {
    logger.error("DB: getCompletionRetryPageFromDB failed", {
      error: errorMessage(error),
    });
    return { error: "Failed to load retryable completions" };
  }
};

export const reclaimCompletionInDB = async (
  key: string,
  retry: { id: string; attempts: number },
  now: Date,
): Promise<QueryResult<"CLAIMED" | "ALREADY_SENT">> => {
  try {
    const filter = retryableCompletions(now);
    const result = await LearnerEmailDelivery.updateOne(
      {
        ...filter,
        _id: { $eq: retry.id },
        key: { $eq: key },
        attempts: { ...filter.attempts, $eq: retry.attempts },
      },
      {
        $set: { status: "CLAIMED" },
        $inc: { attempts: 1 },
        $unset: { failure: 1 },
      },
    );
    return { data: result.modifiedCount ? "CLAIMED" : "ALREADY_SENT" };
  } catch (error) {
    logger.error("DB: reclaimCompletionInDB failed", {
      key,
      error: errorMessage(error),
    });
    return { error: "Failed to reclaim completion email" };
  }
};

/** Claims a delivery key before sending; a duplicate means someone else owns this occasion. */
export const claimLearnerEmailDeliveryInDB = async (row: {
  key: string;
  kind: LearnerEmailKind;
  userId: string;
  context: Record<string, unknown>;
  scheduledDay?: string;
  expiresAt?: Date;
}): Promise<QueryResult<"CLAIMED" | LedgerConflict>> => {
  try {
    await LearnerEmailDelivery.create({
      ...row,
      status: "CLAIMED",
      attempts: 1,
    });
    return { data: "CLAIMED" };
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return { data: conflictFromDuplicate(error) };
    }
    logger.error("DB: claimLearnerEmailDeliveryInDB failed", {
      key: row.key,
      error: errorMessage(error),
    });
    return { error: "Failed to claim learner email delivery" };
  }
};

/** Read-only version of the claim, for dry runs. */
export const findLearnerEmailDeliveryConflictInDB = async ({
  key,
  userId,
  scheduledDay,
}: {
  key: string;
  userId: string;
  scheduledDay?: string;
}): Promise<QueryResult<LedgerConflict | null>> => {
  try {
    if (await LearnerEmailDelivery.exists({ key: { $eq: key } })) {
      return { data: "ALREADY_SENT" };
    }
    if (
      scheduledDay &&
      (await LearnerEmailDelivery.exists({
        userId: { $eq: userId },
        scheduledDay: { $eq: scheduledDay },
      }))
    ) {
      return { data: "DAILY_LIMIT" };
    }
    return { data: null };
  } catch (error) {
    logger.error("DB: findLearnerEmailDeliveryConflictInDB failed", {
      key,
      error: errorMessage(error),
    });
    return { error: "Failed to read learner email delivery" };
  }
};

export const markLearnerEmailDeliverySentInDB = async (
  key: string,
  sentAt: Date,
): Promise<QueryResult<true>> => {
  try {
    await LearnerEmailDelivery.updateOne(
      { key: { $eq: key }, status: "CLAIMED" },
      { $set: { status: "SENT", sentAt }, $unset: { failure: 1 } },
    );
    return { data: true };
  } catch (error) {
    logger.error("DB: markLearnerEmailDeliverySentInDB failed", {
      key,
      error: errorMessage(error),
    });
    return { error: "Failed to mark learner email sent" };
  }
};

export const markLearnerEmailDeliveryFailedInDB = async (
  key: string,
  failure: { reason: LearnerEmailFailureReason; message: string },
): Promise<QueryResult<true>> => {
  try {
    await LearnerEmailDelivery.updateOne(
      { key: { $eq: key }, status: "CLAIMED" },
      { $set: { status: "FAILED", failure } },
    );
    return { data: true };
  } catch (error) {
    logger.error("DB: markLearnerEmailDeliveryFailedInDB failed", {
      key,
      error: errorMessage(error),
    });
    return { error: "Failed to mark learner email failed" };
  }
};

/** Releases a claim so a later run may try again (Scheduled Emails only). */
export const releaseLearnerEmailDeliveryInDB = async (
  key: string,
): Promise<QueryResult<true>> => {
  try {
    await LearnerEmailDelivery.deleteOne({
      key: { $eq: key },
      status: "CLAIMED",
    });
    return { data: true };
  } catch (error) {
    logger.error("DB: releaseLearnerEmailDeliveryInDB failed", {
      key,
      error: errorMessage(error),
    });
    return { error: "Failed to release learner email claim" };
  }
};
