import type { CourseLearner } from "@tbe/types";

import { getCourseLearnersFromDB } from "@/lib/database";
import type { BaseShikshaCourseResponseProps } from "@/lib/interfaces";

import { decideCourseAccess } from "./courseAccess";
import { getCourseProgress } from "./progressCounts";

export const courseLearners = async (
  course: BaseShikshaCourseResponseProps,
) => {
  const { data } = await getCourseLearnersFromDB(course._id);
  const projects =
    course.chapters?.filter((step) => step.type === "MINI_PROJECT") ?? [];
  const learners = data?.map<CourseLearner>((record) => {
    const { userId, name, email, enrolledAt, enrolledWhileFree, isOwner } =
      record;
    const { fullAccessReason } = decideCourseAccess(
      course,
      { userId, isAdmin: false },
      { isEnrolled: true, enrolledWhileFree, isOwner },
    );
    const { isCourseComplete: _complete, ...progress } = getCourseProgress(
      course,
      record,
    );
    const rows = new Map(
      record.chapters.map((row) => [String(row.chapterId), row.submission]),
    );
    return {
      userId,
      name,
      email,
      enrolledAt,
      fullAccessReason,
      progress,
      projects: projects.map((step) => {
        const stepId = String(step._id);
        const submission = rows.get(stepId);
        return {
          stepId,
          name: step.name,
          submission: submission && {
            ...submission,
            submittedAt: submission.submittedAt.toISOString(),
            updatedAt: submission.updatedAt.toISOString(),
          },
        };
      }),
    };
  });
  return { learners, projects };
};

const csvCell = (value: string | number | null | undefined) => {
  const text = String(value ?? "");
  const safe = /^\s*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

export const learnersCsv = (
  learners: CourseLearner[],
  projects: { key: string }[],
) =>
  [
    [
      "name",
      "email",
      "enrolledAt",
      "fullAccessReason",
      "completedRequired",
      "totalRequired",
      "projectsBuilt",
      "projectsTotal",
      ...projects.flatMap((p) => [`${p.key}.repoUrl`, `${p.key}.liveUrl`]),
    ],
    ...learners.map(
      ({
        name,
        email,
        enrolledAt,
        fullAccessReason,
        progress,
        projects: submissions,
      }) => [
        name,
        email,
        enrolledAt,
        fullAccessReason ?? "NONE",
        progress.completedRequired,
        progress.totalRequired,
        progress.projectsBuilt,
        progress.projectsTotal,
        ...submissions.flatMap((p) => [
          p.submission?.repoUrl,
          p.submission?.liveUrl,
        ]),
      ],
    ),
  ]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");
