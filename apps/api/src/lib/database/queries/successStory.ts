/**
 * Success Stories: learners submit them, admins approve or reject them, and only approved ones
 * are public on the Hall of Fame.
 */
import type {
  AdminSuccessStory,
  PublicSuccessStory,
  SuccessStoryStatus,
} from "@tbe/types";
import mongoose, { type Types } from "mongoose";

import type {
  DatabaseQueryResponseType,
  SuccessStoryModel,
} from "@/lib/interfaces";
import { logger } from "@/lib/utils/logger";

import { SuccessStory } from "../models";

/** The newest stories in each admin list. */
const ADMIN_LIST_LIMIT = 100;

type StoryDocument = SuccessStoryModel & { _id: Types.ObjectId };

const toPublicStory = (doc: StoryDocument): PublicSuccessStory => ({
  id: doc._id.toString(),
  name: doc.name,
  photoUrl: doc.photoUrl ?? null,
  title: doc.title,
  story: doc.story,
  link: doc.link ?? null,
  approvedAt: (doc.reviewedAt ?? doc.createdAt).toISOString(),
});

const toAdminStory = (doc: StoryDocument): AdminSuccessStory => ({
  id: doc._id.toString(),
  name: doc.name,
  email: doc.email,
  photoUrl: doc.photoUrl ?? null,
  title: doc.title,
  story: doc.story,
  link: doc.link ?? null,
  status: doc.status,
  submittedAt: doc.createdAt.toISOString(),
  reviewedAt: doc.reviewedAt ? doc.reviewedAt.toISOString() : null,
  reviewedBy: doc.reviewedBy ?? null,
});

const failed = (message: string, error: unknown) => {
  logger.error(message, { error: (error as Error)?.message });
  return { error: message };
};

/** Saves a learner's story; it waits for review. */
export const createSuccessStoryInDB = async (story: {
  userId: string;
  name: string;
  email: string;
  photoUrl: string | null;
  title: string;
  story: string;
  link: string | null;
}): Promise<DatabaseQueryResponseType> => {
  try {
    const doc = await SuccessStory.create({ ...story, status: "pending" });
    return { data: toAdminStory(doc.toObject() as StoryDocument) };
  } catch (error) {
    return failed("Failed to save Success Story", error);
  }
};

/** How many of a learner's stories are waiting for review. */
export const countPendingSuccessStoriesInDB = async (
  userId: string,
): Promise<DatabaseQueryResponseType> => {
  if (typeof userId !== "string" || !mongoose.isValidObjectId(userId)) {
    return { data: 0 };
  }
  try {
    return {
      data: await SuccessStory.countDocuments({ userId, status: "pending" }),
    };
  } catch (error) {
    return failed("Failed to count Success Stories", error);
  }
};

/** The newest approved stories, as everyone sees them (no email or account id). */
export const getApprovedSuccessStoriesFromDB = async (
  limit: number,
): Promise<DatabaseQueryResponseType> => {
  try {
    const docs = await SuccessStory.find({ status: "approved" })
      .sort({ reviewedAt: -1, _id: -1 })
      .limit(limit)
      .lean<StoryDocument[]>();
    return { data: docs.map(toPublicStory) };
  } catch (error) {
    return failed("Failed to read Success Stories", error);
  }
};

/** Stories with one status, newest submission first, for admins. */
export const getSuccessStoriesForAdminFromDB = async (
  status: SuccessStoryStatus,
): Promise<DatabaseQueryResponseType> => {
  try {
    const docs = await SuccessStory.find({ status })
      .sort({ createdAt: -1, _id: -1 })
      .limit(ADMIN_LIST_LIMIT)
      .lean<StoryDocument[]>();
    return { data: docs.map(toAdminStory) };
  } catch (error) {
    return failed("Failed to read Success Stories", error);
  }
};

/** Approves or rejects a story and records who did it. `data` is null when there's no such story. */
export const reviewSuccessStoryInDB = async ({
  id,
  status,
  reviewedBy,
}: {
  id: string;
  status: Exclude<SuccessStoryStatus, "pending">;
  reviewedBy: string;
}): Promise<DatabaseQueryResponseType> => {
  if (typeof id !== "string" || !mongoose.isValidObjectId(id)) {
    return { data: null };
  }
  try {
    const doc = await SuccessStory.findByIdAndUpdate(
      id,
      { $set: { status, reviewedBy, reviewedAt: new Date() } },
      { new: true },
    ).lean<StoryDocument>();
    return { data: doc ? toAdminStory(doc) : null };
  } catch (error) {
    return failed("Failed to review Success Story", error);
  }
};
