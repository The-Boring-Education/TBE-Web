/**
 * Read models for Site Search. Each query projects only allow-listed,
 * learner-visible fields (titles, slugs, ids, short descriptions, tags) so
 * answers, chapter bodies and personal data are never even fetched.
 */
import { logger } from "@/lib/utils/logger";

import { Course, InterviewSheet, Project } from "../models";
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
  chapters: { id: string; name: string }[];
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
        "chapters._id": 1,
        "chapters.name": 1,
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
        chapters: (course.chapters ?? []).map((chapter) => ({
          id: String(chapter._id),
          name: chapter.name,
        })),
      })),
    };
  } catch (error) {
    logger.error("DB: getSearchableCoursesFromDB failed", {
      error: describeError(error),
    });
    return { error: "Failed to load searchable courses" };
  }
};

export interface SearchableProject {
  id: string;
  name: string;
  slug: string;
  description?: string;
  meta?: string;
  roadmap?: string;
  difficultyLevel?: string;
  requiredSkills: string[];
  sections: {
    sectionId: string;
    chapters: { chapterId: string; chapterName: string }[];
  }[];
}

export const getSearchableProjectsFromDB = async (): Promise<
  SearchQueryResult<SearchableProject[]>
> => {
  try {
    const projects = await Project.find({ isActive: true })
      .select({
        name: 1,
        slug: 1,
        description: 1,
        meta: 1,
        roadmap: 1,
        difficultyLevel: 1,
        requiredSkills: 1,
        "sections.sectionId": 1,
        "sections.chapters.chapterId": 1,
        "sections.chapters.chapterName": 1,
      })
      .lean();

    return {
      data: projects.map((project) => ({
        id: String(project._id),
        name: project.name,
        slug: project.slug,
        description: project.description,
        meta: project.meta,
        roadmap: project.roadmap,
        difficultyLevel: project.difficultyLevel,
        requiredSkills: project.requiredSkills ?? [],
        sections: (project.sections ?? []).map((section) => ({
          sectionId: section.sectionId,
          chapters: (section.chapters ?? []).map((chapter) => ({
            chapterId: String(chapter.chapterId),
            chapterName: chapter.chapterName,
          })),
        })),
      })),
    };
  } catch (error) {
    logger.error("DB: getSearchableProjectsFromDB failed", {
      error: describeError(error),
    });
    return { error: "Failed to load searchable projects" };
  }
};

export interface SearchableInterviewSheet {
  id: string;
  name: string;
  slug: string;
  description?: string;
  meta?: string;
  roadmap?: string;
  isPremium: boolean;
  questions: {
    id: string;
    title: string;
    difficulty?: string;
    companyTypes: string[];
  }[];
}

export const getSearchableInterviewSheetsFromDB = async (): Promise<
  SearchQueryResult<SearchableInterviewSheet[]>
> => {
  try {
    const sheets = await InterviewSheet.find({})
      .select({
        name: 1,
        slug: 1,
        description: 1,
        meta: 1,
        roadmap: 1,
        isPremium: 1,
        "questions._id": 1,
        "questions.title": 1,
        "questions.difficulty": 1,
        "questions.companyTypes": 1,
      })
      .lean();

    return {
      data: sheets.map((sheet) => ({
        id: String(sheet._id),
        name: sheet.name,
        slug: sheet.slug,
        description: sheet.description,
        meta: sheet.meta,
        roadmap: sheet.roadmap,
        isPremium: Boolean(sheet.isPremium),
        questions: (sheet.questions ?? []).map((question) => ({
          id: String(question._id),
          title: question.title,
          difficulty: question.difficulty,
          companyTypes: question.companyTypes ?? [],
        })),
      })),
    };
  } catch (error) {
    logger.error("DB: getSearchableInterviewSheetsFromDB failed", {
      error: describeError(error),
    });
    return { error: "Failed to load searchable interview sheets" };
  }
};
