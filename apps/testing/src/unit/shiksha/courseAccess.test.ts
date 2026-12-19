import {
  type CourseAccessFacts,
  type CourseViewer,
  decideCourseAccess,
  NO_COURSE_ACCESS_FACTS,
  redactCourseForViewer,
} from "@api/lib/services/shiksha/courseAccess";
import { describe, expect, it } from "vitest";

const preview = { _id: "preview", isFreePreview: true };
const regular = { _id: "regular", isFreePreview: false };

const anonymous: CourseViewer = { userId: null, isAdmin: false };
const learner: CourseViewer = { userId: "learner", isAdmin: false };
const admin: CourseViewer = { userId: "admin", isAdmin: true };

const enrolled = (overrides: Partial<CourseAccessFacts> = {}) => ({
  isEnrolled: true,
  enrolledWhileFree: false,
  isOwner: false,
  ...overrides,
});

const FREE = { price: 0 };
const PAID = { price: 499 };

describe("decideCourseAccess", () => {
  it.each([
    // [label, course, viewer, facts, preview step, regular step, reason]
    [
      "logged out, free course",
      FREE,
      anonymous,
      NO_COURSE_ACCESS_FACTS,
      "LOCKED",
      "LOCKED",
      null,
    ],
    [
      "logged out, paid course",
      PAID,
      anonymous,
      NO_COURSE_ACCESS_FACTS,
      "LOCKED",
      "LOCKED",
      null,
    ],
    [
      "not enrolled, paid course",
      PAID,
      learner,
      NO_COURSE_ACCESS_FACTS,
      "LOCKED",
      "LOCKED",
      null,
    ],
    [
      "enrolled, free course",
      FREE,
      learner,
      enrolled(),
      "OPEN",
      "OPEN",
      "FREE_COURSE",
    ],
    [
      "enrolled, course with no price",
      {},
      learner,
      enrolled(),
      "OPEN",
      "OPEN",
      "FREE_COURSE",
    ],
    [
      "enrolled, paid course",
      PAID,
      learner,
      enrolled(),
      "OPEN",
      "LOCKED",
      null,
    ],
    [
      "Owner, paid course",
      PAID,
      learner,
      enrolled({ isOwner: true }),
      "OPEN",
      "OPEN",
      "PURCHASE",
    ],
    [
      "Owner not yet enrolled",
      PAID,
      learner,
      { ...NO_COURSE_ACCESS_FACTS, isOwner: true },
      "OPEN",
      "OPEN",
      "PURCHASE",
    ],
    [
      "enrolled while free",
      PAID,
      learner,
      enrolled({ enrolledWhileFree: true }),
      "OPEN",
      "OPEN",
      "ENROLLED_WHILE_FREE",
    ],
    [
      "admin, not enrolled",
      PAID,
      admin,
      NO_COURSE_ACCESS_FACTS,
      "OPEN",
      "OPEN",
      null,
    ],
  ] as const)(
    "%s",
    (_label, course, viewer, facts, previewAccess, regularAccess, reason) => {
      const access = decideCourseAccess(course, viewer, facts);

      expect(access.stepAccess(preview)).toBe(previewAccess);
      expect(access.stepAccess(regular)).toBe(regularAccess);
      expect(access.fullAccessReason).toBe(reason);
      expect(access.hasFullAccess).toBe(reason !== null);
    },
  );

  it("treats a learner who bought the course as enrolled", () => {
    const access = decideCourseAccess(PAID, learner, {
      ...NO_COURSE_ACCESS_FACTS,
      isOwner: true,
    });
    expect(access.isEnrolled).toBe(true);
  });
});

describe("redactCourseForViewer", () => {
  const lockedStep = {
    _id: "regular",
    key: "intro",
    name: "Intro",
    type: "CHAPTER",
    isFreePreview: false,
    durationMinutes: 12,
    content: "paid body",
    requirements: ["build it"],
    starterRepoUrl: "https://github.com/tbe/starter",
    solutionUrl: "https://github.com/tbe/solution",
  };
  const openStep = { ...preview, name: "Preview", content: "preview body" };

  it("removes every private field from a Locked Step and keeps what the curriculum shows", () => {
    const access = decideCourseAccess(PAID, learner, enrolled());
    const result = redactCourseForViewer(
      { chapters: [openStep, lockedStep] },
      access,
    );

    expect(result.chapters[0]).toEqual(openStep);
    expect(result.chapters[1]).toEqual({
      _id: "regular",
      key: "intro",
      name: "Intro",
      type: "CHAPTER",
      isFreePreview: false,
      durationMinutes: 12,
    });
    expect(result.access).toEqual({
      isEnrolled: true,
      isPaid: true,
      hasFullAccess: false,
      fullAccessReason: null,
      lockedStepIds: ["regular"],
    });
  });

  it("keeps open content but withholds an unearned solution even with Full Access", () => {
    const access = decideCourseAccess(
      PAID,
      learner,
      enrolled({ isOwner: true }),
    );
    const result = redactCourseForViewer({ chapters: [lockedStep] }, access);

    const { solutionUrl: _private, ...visible } = lockedStep;
    expect(result.chapters[0]).toEqual(visible);
    expect(result.access.lockedStepIds).toEqual([]);
  });

  it("never mutates the course it was given", () => {
    const course = { chapters: [lockedStep] };
    redactCourseForViewer(
      course,
      decideCourseAccess(PAID, anonymous, NO_COURSE_ACCESS_FACTS),
    );
    expect(course.chapters[0]).toHaveProperty("content", "paid body");
  });
});
