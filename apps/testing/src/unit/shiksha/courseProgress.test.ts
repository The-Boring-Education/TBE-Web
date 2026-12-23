import { getCourseProgress } from "@api/lib/services/shiksha/progressCounts";
import { describe, expect, it } from "vitest";

describe("getCourseProgress", () => {
  const chapter = { _id: "chapter" };
  const optional = { _id: "optional", type: "MINI_PROJECT" };
  const required = { ...optional, _id: "required", isOptional: false };
  const enrollment = {
    chapters: [
      { chapterId: "chapter", isCompleted: true },
      { chapterId: "required", isCompleted: true },
      { chapterId: "removed", submission: {} },
    ],
  };
  it("counts only current steps and lets a learner skip a default optional project", () => {
    expect(
      getCourseProgress({ chapters: [optional, chapter] }, enrollment),
    ).toEqual({
      completedRequired: 1,
      totalRequired: 1,
      projectsBuilt: 0,
      projectsTotal: 1,
      isCourseComplete: true,
    });
  });
  it("requires a submission, not the completion flag, and counts optional builds too", () => {
    const course = { chapters: [optional, chapter, required] };
    expect(getCourseProgress(course, enrollment)).toMatchObject({
      isCourseComplete: false,
      totalRequired: 2,
    });
    expect(
      getCourseProgress(course, {
        chapters: [
          enrollment.chapters[0]!,
          { chapterId: "optional", submission: {} },
          { chapterId: "required", submission: {} },
        ],
      }),
    ).toEqual({
      completedRequired: 2,
      totalRequired: 2,
      projectsBuilt: 2,
      projectsTotal: 2,
      isCourseComplete: true,
    });
  });
});
