import type { CourseProgress } from "@tbe/types";

export interface ProgressStep {
  _id?: unknown;
  type?: string;
  isOptional?: boolean;
}

interface StepRecord {
  chapterId: unknown;
  isCompleted?: boolean;
  submission?: unknown;
}

export const stepDone = (step: ProgressStep, record?: StepRecord) =>
  step.type === "MINI_PROJECT"
    ? Boolean(record?.submission)
    : record?.isCompleted === true;

export const getCourseProgress = (
  course: { chapters?: ProgressStep[] },
  enrollment?: { chapters?: StepRecord[] } | null,
): CourseProgress & { isCourseComplete: boolean } => {
  const records = new Map(
    enrollment?.chapters?.map((row) => [String(row.chapterId), row]),
  );
  let completedRequired = 0;
  let totalRequired = 0;
  let projectsBuilt = 0;
  let projectsTotal = 0;
  for (const step of course.chapters ?? []) {
    const project = step.type === "MINI_PROJECT";
    const done = stepDone(step, records.get(String(step._id ?? step)));
    if (project) {
      projectsTotal++;
      if (done) projectsBuilt++;
    }
    if (!(step.isOptional ?? project)) {
      totalRequired++;
      if (done) completedRequired++;
    }
  }
  return {
    completedRequired,
    totalRequired,
    projectsBuilt,
    projectsTotal,
    isCourseComplete:
      Boolean(course.chapters?.length) && completedRequired === totalRequired,
  };
};
