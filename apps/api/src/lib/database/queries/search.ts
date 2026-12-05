/**
 * Read models for Site Search. Each query projects only allow-listed,
 * learner-visible fields (titles, slugs, ids, short descriptions, tags) so
 * answers, chapter bodies and personal data are never even fetched.
 */
import { logger } from "@/lib/utils/logger";

import { Course } from "../models";
import { buildCourseStatusFilter } from "./shiksha";

type SearchQueryResult<T> = { data?: T; error?: string };

const describeError = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

export interface SearchableCourse {
  id: string;
  name: string;
  slug: string;
  description?: string;
  meta?: string;
  roadmap?: string;
  difficultyLevel?: string;
  isPremium: boolean;
}

export const getSearchableCoursesFromDB = async (): Promise<
  SearchQueryResult<SearchableCourse[]>
> => {
  try {
    const courses = await Course.find(buildCourseStatusFilter())
      .select({
        name: 1,
        slug: 1,
        description: 1,
        meta: 1,
        roadmap: 1,
        difficultyLevel: 1,
        isPremium: 1,
      })
      .lean();

    return {
      data: courses.map((course) => ({
        id: String(course._id),
        name: course.name,
        slug: course.slug,
        description: course.description,
        meta: course.meta,
        roadmap: course.roadmap,
        difficultyLevel: course.difficultyLevel,
        isPremium: Boolean(course.isPremium),
      })),
    };
  } catch (error) {
    logger.error("DB: getSearchableCoursesFromDB failed", {
      error: describeError(error),
    });
    return { error: "Failed to load searchable courses" };
  }
};
