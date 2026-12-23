import { isPaidCourse } from "@tbe/utils";

import { verifyCoursePreview } from "@/lib/auth/jwt";
import { COURSE_STATUS_PUBLISHED } from "@/lib/constants";
import {
  type CourseAccessFactsFromDB,
  findCourseForReadFromDB,
  getCourseAccessFactsFromDB,
} from "@/lib/database";
import type {
  BaseShikshaCourseResponseProps,
  FullAccessReason,
  PublicCourseAccess,
  StepAccess,
} from "@/lib/interfaces";
import { captureAuthError } from "@/lib/utils/sentry";

import { resolveFeaturedCoupon } from "./featuredCoupon";
import { getCourseProgress, stepDone } from "./progressCounts";
import { compileStepContent } from "./stepContent";

/**
 * Course Access: who may open which Course Step, and the course as a given
 * viewer is allowed to see it. Every course read that can include step content
 * goes through `loadCourseForViewer`, so a Locked Step's content never leaves
 * the server. See CONTEXT.md ("Shiksha Courses") and the C1 spec.
 */

export interface CourseViewer {
  previewToken?: string;
  /** From the verified token only, never from the query or body. */
  userId: string | null;
  /** Admins see every step of every course. */
  isAdmin: boolean;
}

export interface CourseAccessFacts {
  isEnrolled: boolean;
  /** Enrollments made before paid courses existed have no value; pass `true` for those. */
  enrolledWhileFree: boolean;
  /** Has a successful SHIKSHA payment for this course. */
  isOwner: boolean;
}

interface AccessStep {
  type?: string;
  isOptional?: boolean;
  submission?: unknown;
  solutionUrl?: string;
  _id?: unknown;
  isFreePreview?: boolean;
  contentFormat?: string;
  content?: unknown;
}

export interface CourseAccess {
  isAdmin: boolean;
  isEnrolled: boolean;
  isPaid: boolean;
  hasFullAccess: boolean;
  fullAccessReason: FullAccessReason | null;
  stepAccess: (step: AccessStep) => StepAccess;
}

export const NO_COURSE_ACCESS_FACTS: CourseAccessFacts = {
  isEnrolled: false,
  enrolledWhileFree: false,
  isOwner: false,
};

/** Fields a viewer who can't open a step must never receive. */
export const LOCKED_STEP_FIELDS = [
  "content",
  "requirements",
  "starterRepoUrl",
  "solutionUrl",
] as const;

const resolveFullAccessReason = (
  isPaid: boolean,
  isEnrolled: boolean,
  facts: CourseAccessFacts,
): FullAccessReason | null => {
  if (!isEnrolled) return null;
  if (!isPaid) return "FREE_COURSE";
  if (facts.isOwner) return "PURCHASE";
  if (facts.enrolledWhileFree) return "ENROLLED_WHILE_FREE";
  return null;
};

export const decideCourseAccess = (
  course: { price?: number | null },
  viewer: CourseViewer,
  facts: CourseAccessFacts,
): CourseAccess => {
  const isPaid = isPaidCourse(course);
  // An Owner whose enrollment hasn't been written yet is treated as enrolled.
  const isEnrolled = facts.isEnrolled || facts.isOwner;
  const fullAccessReason = resolveFullAccessReason(isPaid, isEnrolled, facts);
  const hasFullAccess = fullAccessReason !== null;

  const stepAccess = (step: AccessStep): StepAccess => {
    if (viewer.isAdmin || hasFullAccess) return "OPEN";
    return isEnrolled && step.isFreePreview === true ? "OPEN" : "LOCKED";
  };

  return {
    isAdmin: viewer.isAdmin,
    isEnrolled,
    isPaid,
    hasFullAccess,
    fullAccessReason,
    stepAccess,
  };
};

export const redactCourseForViewer = <
  S extends AccessStep,
  C extends { chapters?: S[] },
>(
  course: C,
  access: CourseAccess,
): C & { access: PublicCourseAccess } => {
  const lockedStepIds: string[] = [];

  const chapters = course.chapters?.map((step) => {
    if (access.stepAccess(step) === "OPEN") {
      if (access.isAdmin || step.submission || !("solutionUrl" in step))
        return step;
      const visible = { ...step };
      delete visible.solutionUrl;
      return visible;
    }
    lockedStepIds.push(String(step._id));
    const redacted = { ...step } as Record<string, unknown>;
    for (const field of LOCKED_STEP_FIELDS) delete redacted[field];
    return redacted as S;
  });

  return {
    ...course,
    ...(chapters ? { chapters } : {}),
    access: {
      isEnrolled: access.isEnrolled,
      isPaid: access.isPaid,
      hasFullAccess: access.hasFullAccess,
      fullAccessReason: access.fullAccessReason,
      lockedStepIds,
    },
  };
};

export type LoadCourseResult =
  | { data: BaseShikshaCourseResponseProps; error?: never; notFound?: never }
  | { data?: never; error: string; notFound: boolean };

/**
 * The course as this viewer may see it: progress merged in for enrolled
 * learners, Locked Step content removed, and an `access` summary added.
 * Non-admins only see PUBLISHED courses, except that a learner already
 * enrolled keeps a course read by id after it's unpublished.
 */
export const loadCourseForViewer = async ({
  courseId,
  slug,
  viewer,
  allowEnrolledWhenUnpublished = false,
}: {
  courseId?: string;
  slug?: string;
  viewer: CourseViewer;
  allowEnrolledWhenUnpublished?: boolean;
}): Promise<LoadCourseResult> => {
  const { data: course, error } = await findCourseForReadFromDB({
    courseId,
    slug,
  });
  if (error) return { error, notFound: false };
  if (!course) return { error: "Course not found", notFound: true };

  const id = String(course._id);
  if (viewer.previewToken !== undefined) {
    if (!verifyCoursePreview(viewer.previewToken, id)) {
      captureAuthError(new Error("Invalid course preview"), "course_preview");
      return { error: "Course not found", notFound: true };
    }
    viewer = { userId: null, isAdmin: true };
  }
  let facts = NO_COURSE_ACCESS_FACTS;
  let userCourse: CourseAccessFactsFromDB["userCourse"] = null;

  if (viewer.userId) {
    const { data, error: factsError } = await getCourseAccessFactsFromDB({
      userId: viewer.userId,
      courseId: id,
      checkPurchase: isPaidCourse(course),
    });
    if (factsError || !data) {
      return {
        error: factsError ?? "Course access unavailable",
        notFound: false,
      };
    }

    userCourse = data.userCourse;
    facts = {
      isEnrolled: Boolean(userCourse),
      enrolledWhileFree: userCourse?.enrolledWhileFree !== false,
      isOwner: data.isOwner,
    };
  }

  const isPublished =
    !course.status || course.status === COURSE_STATUS_PUBLISHED;
  const canSeeUnpublished =
    viewer.isAdmin || (allowEnrolledWhenUnpublished && facts.isEnrolled);
  if (!isPublished && !canSeeUnpublished) {
    return { error: "Course not found", notFound: true };
  }

  const access = decideCourseAccess(course, viewer, facts);

  const completedById = new Map(
    (userCourse?.chapters ?? []).map((progress) => [
      String(progress.chapterId),
      progress,
    ]),
  );

  const chapters = (
    (course.chapters ?? []) as (AccessStep & Record<string, unknown>)[]
  ).map((step) => {
    const record = completedById.get(String(step._id));
    const project = step.type === "MINI_PROJECT";
    return {
      ...step,
      type: step.type ?? "CHAPTER",
      isOptional: step.isOptional ?? project,
      ...(userCourse ? { isCompleted: stepDone(step, record) } : {}),
      ...(project && record?.submission
        ? { submission: record.submission }
        : {}),
    };
  });
  const { isCourseComplete, ...progress } = getCourseProgress(
    { chapters },
    userCourse,
  );

  const { featuredCouponId, ...publicFields } = course;
  const viewerCourse = {
    ...publicFields,
    ...(viewer.isAdmin && { featuredCouponId: featuredCouponId ?? null }),
    featuredCoupon: featuredCouponId
      ? await resolveFeaturedCoupon(String(featuredCouponId), id, course.price)
      : null,
    _id: id,
    chapters,
    progress,
    isPremium: access.isPaid,
    isPaid: access.isPaid,
    isEnrolled: access.isEnrolled,
    ...(userCourse
      ? {
          isCompleted: isCourseComplete,
          certificateId: userCourse.certificateId ?? null,
        }
      : {}),
  };

  const redacted = redactCourseForViewer(viewerCourse, access);

  // Only steps this viewer can open still have content, so only they get compiled.
  const viewerSteps = redacted.chapters?.map((step) =>
    step.contentFormat === "MDX" && typeof step.content === "string"
      ? { ...step, compiled: compileStepContent(step.content, "MDX") }
      : step,
  );

  return {
    data: {
      ...redacted,
      chapters: viewerSteps,
    } as unknown as BaseShikshaCourseResponseProps,
  };
};
