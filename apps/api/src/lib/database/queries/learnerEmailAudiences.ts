import mongoose from "mongoose";

import {
  COMMUNITY_INVITE_LIMIT,
  COURSE_STATUS_PUBLISHED,
  LEARNER_EMAIL_RUN,
} from "@/lib/constants";
import { logger } from "@/lib/utils/logger";

import InterviewSheet from "../models/InterviewPrep/Sheet";
import UserSheet from "../models/InterviewPrep/UserSheet";
import PeriodScore from "../models/PeriodScore";
import Course from "../models/Shiksha/Course";
import UserCourse from "../models/Shiksha/UserCourse";
import User from "../models/User";

type QueryResult<T> = { data?: T; error?: string };

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const toObjectIds = (ids: string[]) =>
  ids
    .filter((id) => mongoose.isValidObjectId(id))
    .map((id) => new mongoose.Types.ObjectId(id));

export const getCommunityInvitePageFromDB = async (
  signedUpSince: Date,
  firstDay: string,
  today: string,
  cursor: string | null,
): Promise<QueryResult<{ userId: string; inviteNumber: number }[]>> => {
  try {
    const after = cursor ? new mongoose.Types.ObjectId(cursor) : null;
    const activeIds = await PeriodScore.distinct("userId", {
      type: "DAILY",
      periodKey: { $gte: firstDay, $lte: today },
      score: { $gt: 0 },
      ...(after && { userId: { $gt: after } }),
    });
    const users = await User.find({
      ...(after && { _id: { $gt: after } }),
      "community.joinedAt": null,
      "emailPreferences.communityInvites": { $ne: false },
      $or: [
        { createdAt: { $gte: signedUpSince } },
        { _id: { $in: activeIds } },
      ],
      $expr: {
        $lt: [
          { $ifNull: ["$community.invitesSent", 0] },
          COMMUNITY_INVITE_LIMIT,
        ],
      },
    })
      .select({ "community.invitesSent": 1 })
      .sort({ _id: 1 })
      .limit(LEARNER_EMAIL_RUN.PAGE_SIZE)
      .lean();
    return {
      data: users.map((user) => ({
        userId: String(user._id),
        inviteNumber: (user.community?.invitesSent ?? 0) + 1,
      })),
    };
  } catch (error) {
    logger.error("DB: getCommunityInvitePageFromDB failed", {
      error: errorMessage(error),
    });
    return { error: "Failed to load the Community Invite audience" };
  }
};

export interface DailyNudgeAudienceMember {
  userId: string;
  /** Distinct days in the window with a Daily Period Score above 0. */
  daysLearned: number;
}

/**
 * Learners with a Daily Period Score above 0 on any `windowKeys` day and none above 0 on
 * `todayKey`, in ascending id order after `afterUserId`. Index-backed on Period Scores.
 */
export const getDailyNudgeAudienceFromDB = async ({
  windowKeys,
  todayKey,
  afterUserId,
}: {
  windowKeys: string[];
  todayKey: string;
  afterUserId?: string | null;
}): Promise<QueryResult<DailyNudgeAudienceMember[]>> => {
  try {
    const userFilter = afterUserId
      ? { userId: { $gt: new mongoose.Types.ObjectId(afterUserId) } }
      : {};
    const [rows, learnedToday] = await Promise.all([
      PeriodScore.aggregate<{ _id: mongoose.Types.ObjectId; days: string[] }>([
        {
          $match: {
            type: "DAILY",
            periodKey: { $in: windowKeys },
            score: { $gt: 0 },
            ...userFilter,
          },
        },
        { $group: { _id: "$userId", days: { $addToSet: "$periodKey" } } },
        { $sort: { _id: 1 } },
      ]),
      PeriodScore.find(
        {
          type: "DAILY",
          periodKey: { $eq: todayKey },
          score: { $gt: 0 },
          ...userFilter,
        },
        { userId: 1 },
      ).lean(),
    ]);
    const today = new Set(learnedToday.map((row) => String(row.userId)));
    return {
      data: rows
        .filter((row) => !today.has(String(row._id)))
        .map((row) => ({
          userId: String(row._id),
          daysLearned: row.days.length,
        })),
    };
  } catch (error) {
    logger.error("DB: getDailyNudgeAudienceFromDB failed", {
      error: errorMessage(error),
    });
    return { error: "Failed to load the Daily Nudge audience" };
  }
};

/** Distinct `windowKeys` days on which the learner had a Daily Period Score above 0. */
export const getDaysLearnedFromDB = async (
  userId: string,
  windowKeys: string[],
): Promise<QueryResult<number>> => {
  try {
    if (!mongoose.isValidObjectId(userId)) return { data: 0 };
    const days = await PeriodScore.distinct("periodKey", {
      type: "DAILY",
      periodKey: { $in: windowKeys },
      userId: new mongoose.Types.ObjectId(userId),
      score: { $gt: 0 },
    });
    return { data: days.length };
  } catch (error) {
    logger.error("DB: getDaysLearnedFromDB failed", {
      userId,
      error: errorMessage(error),
    });
    return { error: "Failed to count days learned" };
  }
};

interface ProgressStep {
  isCompleted?: boolean;
  updatedAt?: Date;
}

export interface LearningProgress {
  enrollments: {
    userId: string;
    courseId: string;
    updatedAt?: Date;
    chapters: (ProgressStep & { chapterId: string })[];
  }[];
  sheetProgress: {
    userId: string;
    sheetId: string;
    updatedAt?: Date;
    questions: (ProgressStep & { questionId: string })[];
  }[];
  /** PUBLISHED courses only, keyed by id, with chapters in content order. */
  courses: Map<
    string,
    { name: string; slug: string; chapters: { id: string; title: string }[] }
  >;
  /** Interview sheets keyed by id, with questions in content order. */
  sheets: Map<
    string,
    { name: string; slug: string; questions: { id: string; title: string }[] }
  >;
}

/** Started courses and interview sheets for a page of learners, with their current content. */
export const getLearningProgressFromDB = async (
  userIds: string[],
): Promise<QueryResult<LearningProgress>> => {
  try {
    const ids = toObjectIds(userIds);
    const [enrollments, sheetProgress] = await Promise.all([
      UserCourse.find({
        userId: { $in: ids },
        "chapters.isCompleted": true,
      })
        .select({ userId: 1, courseId: 1, chapters: 1, updatedAt: 1 })
        .lean(),
      UserSheet.find({
        userId: { $in: ids },
        "questions.isCompleted": true,
      })
        .select({
          userId: 1,
          sheetId: 1,
          "questions.questionId": 1,
          "questions.isCompleted": 1,
          "questions.updatedAt": 1,
          updatedAt: 1,
        })
        .lean(),
    ]);

    const courseIds = [...new Set(enrollments.map((e) => String(e.courseId)))];
    const sheetIds = [...new Set(sheetProgress.map((s) => String(s.sheetId)))];
    const [courses, sheets] = await Promise.all([
      Course.find({
        _id: { $in: toObjectIds(courseIds) },
        status: COURSE_STATUS_PUBLISHED,
      })
        .select({ name: 1, slug: 1, "chapters._id": 1, "chapters.name": 1 })
        .lean(),
      InterviewSheet.find({ _id: { $in: toObjectIds(sheetIds) } })
        .select({
          name: 1,
          slug: 1,
          "questions._id": 1,
          "questions.title": 1,
        })
        .lean(),
    ]);

    return {
      data: {
        enrollments: enrollments.map((e) => ({
          userId: String(e.userId),
          courseId: String(e.courseId),
          updatedAt: (e as { updatedAt?: Date }).updatedAt,
          chapters: (e.chapters ?? []).map((c) => ({
            chapterId: String(c.chapterId),
            isCompleted: c.isCompleted,
            updatedAt: (c as { updatedAt?: Date }).updatedAt,
          })),
        })),
        sheetProgress: sheetProgress.map((s) => ({
          userId: String(s.userId),
          sheetId: String(s.sheetId),
          updatedAt: (s as { updatedAt?: Date }).updatedAt,
          questions: (s.questions ?? []).map((q) => ({
            questionId: String(q.questionId),
            isCompleted: q.isCompleted,
            updatedAt: (q as { updatedAt?: Date }).updatedAt,
          })),
        })),
        courses: new Map(
          courses.map((c) => [
            String(c._id),
            {
              name: c.name,
              slug: c.slug,
              chapters: (c.chapters ?? []).map((ch) => ({
                id: String(ch._id),
                title: ch.name,
              })),
            },
          ]),
        ),
        sheets: new Map(
          sheets.map((s) => [
            String(s._id),
            {
              name: s.name,
              slug: s.slug,
              questions: (s.questions ?? []).map((q) => ({
                id: String(q._id),
                title: q.title,
              })),
            },
          ]),
        ),
      },
    };
  } catch (error) {
    logger.error("DB: getLearningProgressFromDB failed", {
      error: errorMessage(error),
    });
    return { error: "Failed to load learning progress" };
  }
};
