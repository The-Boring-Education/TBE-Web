import { routes } from '@tbe/constants';
import type { ExtendedCourseChapterModel } from '@tbe/interface';

export const learningPath = (
  slug: string,
  steps: ExtendedCourseChapterModel[],
) => {
  const learn = `${routes.shiksha}/${encodeURIComponent(slug)}/learn`;
  const stepHref = (id: string) =>
    `${learn}?chapterId=${encodeURIComponent(id)}`;
  const finishHref = `${learn}?finish=1`;
  const required = steps.filter(
    (step) => !(step.isOptional ?? step.type === 'MINI_PROJECT'),
  );
  const unfinished = required.filter((step) =>
    step.type === 'MINI_PROJECT' ? !step.submission : !step.isCompleted,
  );
  const projects = steps.filter((step) => step.type === 'MINI_PROJECT');
  const skipped = projects.filter((step) => !step.submission);
  const next = unfinished[0] ?? skipped[0];
  return {
    stepHref,
    finishHref,
    resumeHref: next ? stepHref(String(next._id)) : finishHref,
    completedRequired: required.length - unfinished.length,
    totalRequired: required.length,
    isCourseComplete: steps.length > 0 && !unfinished.length,
    projects,
    projectsBuilt: projects.length - skipped.length,
  };
};
