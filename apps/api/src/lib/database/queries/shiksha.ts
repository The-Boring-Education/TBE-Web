import type { ProjectSubmission } from "@tbe/types";
import {
  isPaidCourse,
  isValidChapterKey,
  normalizeChapterKey,
} from "@tbe/utils";
import { Types } from "mongoose";
import { v4 as uuidv4 } from "uuid";

import {
  COURSE_STATUS,
  COURSE_STATUS_DEFAULT,
  COURSE_STATUS_PUBLISHED,
  modelSelectParams,
} from "@/lib/constants";
import type {
  AddChapterToCourseRequestProps,
  AddCourseRequestPayloadProps,
  BaseShikshaCourseResponseProps,
  CourseModel,
  CourseStatusType,
  DatabaseQueryResponseType,
  EnrollCourseInDBRequestProps,
  UpdateChapterInCourseRequestProps,
  UpdateCourseRequestPayloadProps,
  UpdateUserChapterInCourseRequestProps,
} from "@/lib/interfaces";
import {
  getCourseProgress,
  type ProgressStep,
} from "@/lib/services/shiksha/progressCounts";
import { revalidateCourse } from "@/lib/services/shiksha/revalidateCourse";
import { logger } from "@/lib/utils/logger";

import { Course, Payment, User, UserCourse } from "../models";
import { updateUserPointsInDB } from "./gamification";

type CourseReadOptions = {
  // Admin-authenticated reads pass `true` so courses in every lifecycle
  // status are returned. Public reads always stay restricted to PUBLISHED.
  includeAllStatuses?: boolean;
};

// Fields a course must carry before it can be published. `chapters` is
// validated separately so the rejection message can name the reason.
const REQUIRED_FIELDS_FOR_PUBLISH: Array<keyof CourseModel> = [
  "name",
  "slug",
  "description",
  "coverImageURL",
  "liveOn",
  "roadmap",
  "difficultyLevel",
];

// Courses created before the lifecycle field have no stored `status` (schema
// defaults only apply to new documents), so they are treated as published
// until `backfill:course-status` has run. Drop the `$exists` arm once every
// environment is backfilled.
export const buildCourseStatusFilter = (options?: CourseReadOptions) =>
  options?.includeAllStatuses
    ? {}
    : {
        $or: [
          { status: COURSE_STATUS_PUBLISHED },
          { status: { $exists: false } },
        ],
      };

/** Returned when a chapter key is missing or is not kebab-case. */
const INVALID_CHAPTER_KEY_ERROR =
  "Chapter key must be kebab-case (lowercase letters, digits and single hyphens)";

/** Returned when a chapter key is already used by another chapter in the course. */
const DUPLICATE_CHAPTER_KEY_ERROR = "Chapter key already exists in this course";

const addACourseToDB = async (
  courseDetails: AddCourseRequestPayloadProps,
): Promise<DatabaseQueryResponseType> => {
  try {
    if (courseDetails.status === COURSE_STATUS_PUBLISHED) {
      return { error: "Cannot publish a course with no chapters" };
    }
    const course = new Course({
      ...courseDetails,
      contentVersion: 1,
      isPremium: isPaidCourse(courseDetails),
      status: courseDetails.status || COURSE_STATUS_DEFAULT,
      contentId: uuidv4(),
    });
    await course.save();
    await revalidateCourse(course.slug);
    return { data: course };
  } catch (error) {
    logger.error("DB: addACourseToDB failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return { error: "Failed while adding course", details: error };
  }
};

const updateACourseInDB = async ({
  courseId,
  updatedData,
}: UpdateCourseRequestPayloadProps): Promise<DatabaseQueryResponseType> => {
  try {
    const existingCourse = await Course.findById(courseId);

    if (!existingCourse) return { error: "Course does not exists" };

    const nextSlug = (updatedData as { slug?: string })?.slug;

    if (
      existingCourse.status === "PUBLISHED" &&
      nextSlug &&
      nextSlug !== existingCourse.slug
    ) {
      return {
        error: "Slug cannot be changed once the course is published",
      };
    }

    const nextStatus = (updatedData as { status?: CourseStatusType })?.status;
    if (
      nextStatus === COURSE_STATUS_PUBLISHED &&
      (!existingCourse.chapters || existingCourse.chapters.length === 0)
    ) {
      return {
        error: "Cannot publish a course with no chapters",
      };
    }

    // `isPremium` is derived from the price on every save and is never taken
    // from the request, so the two can't disagree.
    const { isPremium: _ignoredIsPremium, ...writableData } = (updatedData ??
      {}) as Record<string, unknown>;
    const nextPrice =
      "price" in writableData
        ? (writableData.price as number | null | undefined)
        : existingCourse.price;

    const updatedCourse = await Course.findByIdAndUpdate(
      courseId,
      {
        $set: {
          ...writableData,
          isPremium: isPaidCourse({ price: nextPrice }),
        },
        $inc: { contentVersion: 1 },
      },
      { new: true },
    );

    if (!updatedCourse) return { error: "Course does not exists" };

    await revalidateCourse(updatedCourse.slug);
    if (existingCourse.slug !== updatedCourse.slug)
      await revalidateCourse(existingCourse.slug);
    return { data: updatedCourse };
  } catch (error) {
    logger.error("DB: updateACourseInDB failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return { error: "Failed while updating course", details: error };
  }
};

const deleteACourseFromDBById = async (
  courseId: string,
): Promise<DatabaseQueryResponseType> => {
  try {
    const deletedCourse = await Course.findByIdAndDelete(courseId);

    if (!deletedCourse) {
      return { error: "Course not found" };
    }
    await revalidateCourse(deletedCourse.slug);
    return { data: "Course deleted" };
  } catch (error) {
    logger.error("DB: deleteACourseFromDBById failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return { error: "Failed while deleting course", details: error };
  }
};

const getAllCourseFromDB = async (
  options?: CourseReadOptions,
): Promise<DatabaseQueryResponseType> => {
  try {
    const course = await Course.find(buildCourseStatusFilter(options))
      .select(modelSelectParams.coursePreview)
      .exec();

    if (!course) {
      return { error: "Course not found" };
    }

    return { data: course };
  } catch (error) {
    logger.error("DB: getAllCourseFromDB failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return {
      error: "Failed while fetching courses from database",
      details: error,
    };
  }
};

const getACourseFromDBById = async (
  courseId: string,
  userId?: string,
  options?: CourseReadOptions,
): Promise<DatabaseQueryResponseType> => {
  try {
    const course = await Course.findOne({
      _id: courseId,
      ...buildCourseStatusFilter(options),
    });

    if (!course) {
      return { error: "Course not found" };
    }

    if (userId) {
      const { data } = await getEnrolledCourseFromDB({ userId, courseId });

      return {
        data: {
          ...course.toObject(),
          isEnrolled: !!data,
        } as BaseShikshaCourseResponseProps,
      };
    }

    return { data: course };
  } catch (error) {
    logger.error("DB: getACourseFromDBById failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return {
      error: "Failed while fetching course by ID from database",
      details: error,
    };
  }
};

const addChapterToCourseInDB = async (
  courseId: string,
  chapter: AddChapterToCourseRequestProps,
  options?: { deferRevalidation: boolean },
) => {
  try {
    const key = normalizeChapterKey(chapter?.key);

    if (!isValidChapterKey(key)) {
      return { error: INVALID_CHAPTER_KEY_ERROR };
    }

    // A new course's first chapter is its Free Preview unless the admin says otherwise.
    let isFreePreview = chapter?.isFreePreview;
    if (isFreePreview === undefined) {
      const existing = await Course.findById(courseId)
        .select("chapters.type")
        .lean();
      isFreePreview =
        chapter.type !== "MINI_PROJECT" &&
        !existing?.chapters?.some((step) => step.type !== "MINI_PROJECT");
    }

    // Filtering on the key makes the duplicate check atomic with the push.
    const updatedCourse = await Course.findOneAndUpdate(
      { _id: courseId, "chapters.key": { $ne: key } },
      {
        $inc: { contentVersion: 1 },
        $push: { chapters: { ...chapter, key, isFreePreview } },
      },
      { new: true },
    );

    if (!updatedCourse) {
      const courseExists = await Course.exists({ _id: courseId });
      return {
        error: courseExists ? DUPLICATE_CHAPTER_KEY_ERROR : "Course not found",
      };
    }

    if (!options?.deferRevalidation) await revalidateCourse(updatedCourse.slug);
    return { data: updatedCourse };
  } catch (error) {
    logger.error("DB: addChapterToCourseInDB failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return { error: "Failed to add chapter to course", details: error };
  }
};

const updateCourseChapterInDB = async (
  courseId: string,
  chapterId: string,
  {
    name,
    content,
    isOptional,
    isFreePreview,
    durationMinutes,
    contentFormat,
    type,
    requirements,
    starterRepoUrl,
    solutionUrl,
  }: UpdateChapterInCourseRequestProps,
) => {
  try {
    // `key` is deliberately not updatable: it is the stable identity of a
    // chapter and must survive re-titling, re-authoring and re-imports.
    const updates: Record<string, unknown> = {};
    if (name !== undefined) updates["chapters.$.name"] = name;
    if (content !== undefined) updates["chapters.$.content"] = content;
    if (isOptional !== undefined) updates["chapters.$.isOptional"] = isOptional;
    if (isFreePreview !== undefined)
      updates["chapters.$.isFreePreview"] = Boolean(isFreePreview);
    if (contentFormat !== undefined)
      updates["chapters.$.contentFormat"] = contentFormat;
    const unsets: Record<string, ""> = {};
    if (type !== undefined) updates["chapters.$.type"] = type;
    for (const [key, value] of Object.entries({
      requirements,
      starterRepoUrl,
      solutionUrl,
    })) {
      if (type === "CHAPTER" || value === "" || value === null)
        unsets[`chapters.$.${key}`] = "";
      else if (value !== undefined) updates[`chapters.$.${key}`] = value;
    }
    if (durationMinutes === null) unsets["chapters.$.durationMinutes"] = "";
    else if (durationMinutes !== undefined)
      updates["chapters.$.durationMinutes"] = durationMinutes;

    const isObjectId = Types.ObjectId.isValid(chapterId);
    const filter = isObjectId
      ? { _id: courseId, "chapters._id": chapterId }
      : { _id: courseId, "chapters.key": chapterId };

    const course = await Course.findOneAndUpdate(
      filter,
      {
        $inc: { contentVersion: 1 },
        ...(Object.keys(updates).length ? { $set: updates } : {}),
        ...(Object.keys(unsets).length ? { $unset: unsets } : {}),
      },
      { new: true },
    );

    if (course) await revalidateCourse(course.slug);
    return { data: course };
  } catch (error) {
    logger.error("DB: updateCourseChapterInDB failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return { error: "Failed to update chapter to course", details: error };
  }
};

const deleteCourseChapterByIdFromDB = async (
  courseId: string,
  chapterId: string,
) => {
  try {
    const isObjectId = Types.ObjectId.isValid(chapterId);
    const pullCondition = isObjectId
      ? { $or: [{ _id: chapterId }, { key: chapterId }] }
      : { key: chapterId };

    const course = await Course.findOneAndUpdate(
      { _id: courseId },
      { $inc: { contentVersion: 1 }, $pull: { chapters: pullCondition } },
      { new: true },
    );
    if (course) await revalidateCourse(course.slug);
    return { data: course };
  } catch (error) {
    logger.error("DB: deleteCourseChapterByIdFromDB failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return { error: "Failed to delete chapter from course", details: error };
  }
};

const enrollInACourse = async ({
  userId,
  courseId,
}: EnrollCourseInDBRequestProps): Promise<DatabaseQueryResponseType> => {
  try {
    const course = await Course.findOne({
      _id: courseId,
      ...buildCourseStatusFilter(),
    }).lean();
    if (!course) {
      return { error: "Course not found" };
    }

    const chapters = course.chapters.map((chapter: any) => ({
      chapterId: chapter._id,
      isCompleted: false,
    }));

    const result = await UserCourse.findOneAndUpdate(
      { userId, courseId },
      { $setOnInsert: { chapters, enrolledWhileFree: !isPaidCourse(course) } },
      { upsert: true, new: true, includeResultMetadata: true },
    );
    if (result.lastErrorObject?.upserted) {
      await updateUserPointsInDB(userId, "ENROLL_COURSE");
    }
    return { data: result.value };
  } catch (error) {
    logger.error("DB: enrollInACourse failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return { error: "Failed while enrolling in a course", details: error };
  }
};

const getEnrolledCourseFromDB = async ({
  userId,
  courseId,
}: EnrollCourseInDBRequestProps): Promise<DatabaseQueryResponseType> => {
  try {
    const enrolledCourse = await UserCourse.findOne({ userId, courseId });
    return { data: enrolledCourse };
  } catch (error) {
    logger.error("DB: getEnrolledCourseFromDB failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return { error: "Failed while fetching enrolled course", details: error };
  }
};

const getAllEnrolledCoursesFromDB = async (
  userId: string,
): Promise<DatabaseQueryResponseType> => {
  try {
    const enrolledCourse = await UserCourse.find({ userId })
      .populate({
        path: "course",
        select: `${modelSelectParams.coursePreview} chapters._id`,
      })
      .exec();

    const enrolledCoursesData: BaseShikshaCourseResponseProps[] = enrolledCourse
      .map((userCourse) => {
        const course = userCourse.course as any;
        if (!course) return null;

        const {
          totalRequired: totalChapters,
          completedRequired: completedChapters,
        } = getCourseProgress(course, userCourse);

        const percentage =
          totalChapters > 0
            ? Math.round((completedChapters / totalChapters) * 100)
            : 0;

        const courseObj = course.toObject ? course.toObject() : course;

        return {
          ...courseObj,
          title: courseObj.name,
          isEnrolled: true,
          progress: {
            completed: completedChapters,
            total: totalChapters,
            percentage,
          },
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    return {
      data: enrolledCoursesData,
    };
  } catch (error) {
    logger.error("DB: getAllEnrolledCoursesFromDB failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return { error: "Failed while fetching enrolled courses", details: error };
  }
};

const getCourseBySlugFromDB = async (
  slug: string,
  options?: CourseReadOptions,
): Promise<DatabaseQueryResponseType> => {
  try {
    const course = await Course.findOne({
      slug,
      ...buildCourseStatusFilter(options),
    });

    if (!course) {
      return { error: "Course not found" };
    }

    return { data: course };
  } catch (error) {
    logger.error("DB: getCourseBySlugFromDB failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return {
      error: "Failed to fetch course by slug from database",
      details: error,
    };
  }
};

/** Returns every step's content unredacted. Routes must read courses through `loadCourseForViewer`. */
const getCourseBySlugWithUserFromDB = async (
  slug: string,
  userId?: string,
  options?: CourseReadOptions,
): Promise<DatabaseQueryResponseType> => {
  try {
    const course = await Course.findOne({
      slug,
      ...buildCourseStatusFilter(options),
    });

    if (!course) {
      return { error: "Course not found" };
    }

    let isEnrolled = false;
    let mappedChapters = course.chapters.map((chapter) => chapter.toObject());

    if (userId) {
      const userCourse = await UserCourse.findOne({
        userId,
        courseId: course._id,
      });

      isEnrolled = !!userCourse;

      if (userCourse) {
        mappedChapters = course.chapters.map((chapter) => {
          const userChapter = userCourse.chapters.find(
            (uc) => uc.chapterId.toString() === chapter._id.toString(),
          );

          return {
            ...chapter.toObject(),
            isCompleted: userChapter?.isCompleted || false,
          };
        });
      }
    }

    return {
      data: {
        ...course.toObject(),
        isEnrolled,
        chapters: mappedChapters,
      },
    };
  } catch (error) {
    logger.error("DB: getCourseBySlugWithUserFromDB failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return {
      error: "Failed to fetch course by slug with user from database",
      details: error,
    };
  }
};

const updateUserCourseChapterInDB = async ({
  userId,
  courseId,
  chapterId,
  isCompleted,
  steps,
  links,
}: UpdateUserChapterInCourseRequestProps & {
  steps: ProgressStep[];
  links?: Pick<ProjectSubmission, "repoUrl" | "liveUrl">;
}) => {
  try {
    for (let attempt = 0; ; attempt++) {
      const userCourse = await UserCourse.findOne({ userId, courseId });
      if (!userCourse) return { error: "User course not found" };
      let row = userCourse.chapters.find(
        (c) => String(c.chapterId) === chapterId,
      );
      if (!row) {
        userCourse.chapters.push({ chapterId, isCompleted });
        row = userCourse.chapters[userCourse.chapters.length - 1]!;
      }
      const firstSubmission = Boolean(links && !row.submission);
      if (links) {
        const now = new Date();
        row.submission = {
          ...links,
          submittedAt: row.submission?.submittedAt ?? now,
          updatedAt: now,
        };
      }
      row.isCompleted = isCompleted;
      const { isCourseComplete, ...progress } = getCourseProgress(
        { chapters: steps },
        userCourse,
      );
      userCourse.isCompleted = isCourseComplete;
      try {
        await userCourse.save();
        return {
          data: userCourse,
          firstSubmission,
          submission: row.submission,
          progress,
        };
      } catch (error) {
        if (
          !(error instanceof Error && error.name === "VersionError") ||
          attempt >= 3
        )
          throw error;
      }
    }
  } catch (error) {
    logger.error("DB: updateUserCourseChapterInDB failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return { error: "Failed to update chapter in user course", details: error };
  }
};

/** Returns every step's content unredacted. Routes must read courses through `loadCourseForViewer`. */
const getACourseForUserFromDB = async (
  userId: string,
  courseId: string,
  options?: CourseReadOptions,
) => {
  try {
    // A falsy userId must not reach UserCourse.findOne — Mongoose strips
    // undefined from the filter, which would match any user's enrolment.
    const userCourse = userId
      ? await UserCourse.findOne({ userId, courseId })
          .populate({
            path: "course",
          })
          .exec()
      : null;

    // If the user is not enrolled in the course, fetch the course data without user-specific data
    if (!userCourse) {
      const { data: course, error } = await getACourseFromDBById(
        courseId,
        undefined,
        options,
      );

      if (error || !course) {
        return { error: error ?? "Course not found" };
      }

      return { data: { ...course.toObject(), isEnrolled: false } };
    }

    // Already-enrolled learners keep access regardless of lifecycle status, so
    // unpublishing a course never strips it from people part-way through it.

    // Map the chapters to include the `isCompleted` status from the embedded chapters in UserCourse
    const mappedChapters = userCourse.course.chapters.map((chapter) => {
      const isCompleted = userCourse.chapters.find(
        (uc) => uc.chapterId.toString() === chapter._id.toString(),
      )?.isCompleted;

      return {
        ...chapter.toObject(),
        isCompleted,
      };
    });

    // Construct the updated course response
    const updatedCourseResponse = {
      ...userCourse.course.toObject(),
      chapters: mappedChapters,
      isCompleted: userCourse.isCompleted,
      certificateId: userCourse.certificateId,
    };

    return {
      data: {
        ...updatedCourseResponse,
        isEnrolled: true,
      } as BaseShikshaCourseResponseProps,
    };
  } catch (error) {
    logger.error("DB: getACourseForUserFromDB failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return {
      error: "Failed to fetch courses with chapter status",
      details: error,
    };
  }
};

interface LearnerRecord {
  userId: string;
  name: string;
  email: string;
  enrolledAt: string | null;
  enrolledWhileFree: boolean;
  isOwner: boolean;
  chapters: NonNullable<CourseAccessFactsFromDB["userCourse"]>["chapters"];
}

export async function getCourseLearnersFromDB(
  courseId: string,
): Promise<DatabaseQueryResponseType<LearnerRecord[]>> {
  try {
    const enrollments = await UserCourse.find({ courseId })
      .select("userId chapters enrolledWhileFree createdAt")
      .sort({ createdAt: -1 })
      .lean();
    const [users, purchases] = await Promise.all([
      User.find({ _id: { $in: enrollments.map((row) => row.userId) } })
        .select("name email")
        .lean(),
      Payment.distinct("user", {
        productId: courseId,
        productType: "SHIKSHA",
        status: "SUCCESS",
      }),
    ]);
    const owners = new Set(purchases.map(String));
    const profiles = new Map(users.map((user) => [String(user._id), user]));
    return {
      data: enrollments.map((row) => {
        const userId = String(row.userId);
        const profile = profiles.get(userId);
        return {
          userId,
          name: profile?.name ?? "Deleted user",
          email: profile?.email ?? "",
          enrolledAt:
            (row as { createdAt?: Date }).createdAt?.toISOString() ?? null,
          isOwner: owners.has(userId),
          enrolledWhileFree: row.enrolledWhileFree !== false,
          chapters: row.chapters,
        };
      }),
    };
  } catch (error) {
    logger.error("Failed to load course learners", { courseId, error });
    return { error: "Failed to load course learners" };
  }
}

export interface CourseAccessFactsFromDB {
  userCourse: {
    chapters: {
      chapterId: unknown;
      isCompleted?: boolean;
      submission?: ProjectSubmission;
    }[];
    isCompleted?: boolean;
    certificateId?: string | null;
    enrolledWhileFree?: boolean;
  } | null;
  isOwner: boolean;
}

/**
 * What the database knows about one learner and one course: their enrollment
 * (with progress) and whether they bought it. Only paid courses are checked for
 * a purchase, so free-course reads cost one query.
 */
const getCourseAccessFactsFromDB = async ({
  userId,
  courseId,
  checkPurchase,
}: {
  userId: string;
  courseId: string;
  checkPurchase: boolean;
}): Promise<{ data?: CourseAccessFactsFromDB; error?: string }> => {
  try {
    const [userCourse, purchase] = await Promise.all([
      UserCourse.findOne({ userId, courseId })
        .select("chapters isCompleted certificateId enrolledWhileFree")
        .lean(),
      checkPurchase
        ? Payment.exists({
            user: userId,
            productId: String(courseId),
            productType: "SHIKSHA",
            status: "SUCCESS",
          })
        : null,
    ]);

    return {
      data: {
        userCourse:
          (userCourse as CourseAccessFactsFromDB["userCourse"]) ?? null,
        isOwner: Boolean(purchase),
      },
    };
  } catch (error) {
    logger.error("DB: getCourseAccessFactsFromDB failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return { error: "Failed to load course access" };
  }
};

/** A course with every lifecycle status, for access-aware reads that filter status themselves. */
const findCourseForReadFromDB = async ({
  courseId,
  slug,
}: {
  courseId?: string;
  slug?: string;
}): Promise<{ data?: Record<string, any> | null; error?: string }> => {
  try {
    if (courseId && !Types.ObjectId.isValid(courseId)) return { data: null };
    const filter = courseId ? { _id: courseId } : { slug: String(slug) };
    const course = await Course.findOne(filter).lean();
    return { data: (course as Record<string, any> | null) ?? null };
  } catch (error) {
    logger.error("DB: findCourseForReadFromDB failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return { error: "Failed to fetch course" };
  }
};

const updateCertificateToUserShikshaCourseDoc = async (
  userId: string,
  courseId: string,
  certificateId: string,
) => {
  try {
    const userCourse = await UserCourse.findOneAndUpdate(
      { userId, courseId },
      { certificateId },
      { new: true },
    );

    if (!userCourse) {
      return { error: "User course not found" };
    }

    return { data: userCourse };
  } catch (error) {
    logger.error("DB: updateCertificateToUserShikshaCourseDoc failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return {
      error: "Failed to update certificate status in user course",
      details: error,
    };
  }
};

const updateCourseStatusInDB = async (
  courseId: string,
  status: CourseStatusType,
): Promise<DatabaseQueryResponseType> => {
  try {
    if (!COURSE_STATUS.includes(status)) {
      return {
        error: `Invalid course status. Allowed values: ${COURSE_STATUS.join(", ")}`,
      };
    }

    const course = await Course.findById(courseId);

    if (!course) {
      return { error: "Course not found" };
    }

    if (status === "PUBLISHED") {
      if (!course.chapters?.length) {
        return { error: "Cannot publish a course with no chapters" };
      }

      const missingField = REQUIRED_FIELDS_FOR_PUBLISH.find((field) => {
        const value = course[field];
        return (
          value === undefined ||
          value === null ||
          (typeof value === "string" && value.trim() === "")
        );
      });

      if (missingField) {
        return {
          error: `Cannot publish a course without ${String(missingField)}`,
        };
      }
    }

    course.status = status;
    course.$inc("contentVersion", 1);
    await course.save();
    await revalidateCourse(course.slug);

    return { data: course };
  } catch (error) {
    logger.error("DB: updateCourseStatusInDB failed", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return { error: "Failed while updating course status", details: error };
  }
};

export {
  addACourseToDB,
  addChapterToCourseInDB,
  deleteACourseFromDBById,
  deleteCourseChapterByIdFromDB,
  DUPLICATE_CHAPTER_KEY_ERROR,
  enrollInACourse,
  findCourseForReadFromDB,
  getACourseForUserFromDB,
  getACourseFromDBById,
  getAllCourseFromDB,
  getAllEnrolledCoursesFromDB,
  getCourseAccessFactsFromDB,
  getCourseBySlugFromDB,
  getCourseBySlugWithUserFromDB,
  getEnrolledCourseFromDB,
  INVALID_CHAPTER_KEY_ERROR,
  updateACourseInDB,
  updateCertificateToUserShikshaCourseDoc,
  updateCourseChapterInDB,
  updateCourseStatusInDB,
  updateUserCourseChapterInDB,
};
