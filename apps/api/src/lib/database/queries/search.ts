/**
 * Read models for Site Search. Each query projects only allow-listed,
 * learner-visible fields (titles, slugs, ids, short descriptions, tags) so
 * answers, chapter bodies and personal data are never even fetched.
 */
import { isPaidCourse } from "@tbe/utils";

import { logger } from "@/lib/utils/logger";

import {
  AptitudeTopic,
  CoreSubject,
  Course,
  DSAQuestion,
  InterviewSheet,
  Project,
  Quiz,
  Webinar,
} from "../models";
import { isCoreSubjectChapterFree } from "./core-subjects";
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
  /** A chapter of a Paid Course is premium unless it is a Free Preview. */
  chapters: { id: string; name: string; isPremium: boolean }[];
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
        price: 1,
        "chapters._id": 1,
        "chapters.name": 1,
        "chapters.isFreePreview": 1,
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
        isPremium: isPaidCourse(course),
        chapters: (course.chapters ?? []).map((chapter) => ({
          id: String(chapter._id),
          name: chapter.name,
          isPremium: isPaidCourse(course) && chapter.isFreePreview !== true,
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

export interface SearchableDsaQuestion {
  id: string;
  title: string;
  topics: string[];
  difficulty?: string;
  companyTypes: string[];
}

export const getSearchableDsaQuestionsFromDB = async (): Promise<
  SearchQueryResult<SearchableDsaQuestion[]>
> => {
  try {
    const questions = await DSAQuestion.find({})
      .select({ title: 1, topics: 1, difficulty: 1, companyTypes: 1 })
      .lean();

    return {
      data: questions.map((question) => ({
        id: String(question._id),
        title: question.title,
        topics: question.topics ?? [],
        difficulty: question.difficulty,
        companyTypes: question.companyTypes ?? [],
      })),
    };
  } catch (error) {
    logger.error("DB: getSearchableDsaQuestionsFromDB failed", {
      error: describeError(error),
    });
    return { error: "Failed to load searchable DSA questions" };
  }
};

export interface SearchableQuiz {
  id: string;
  categoryName: string;
  categoryDescription?: string;
}

export const getSearchableQuizzesFromDB = async (): Promise<
  SearchQueryResult<SearchableQuiz[]>
> => {
  try {
    const quizzes = await Quiz.find({ isActive: true })
      .select({ categoryName: 1, categoryDescription: 1 })
      .lean();

    return {
      data: quizzes.map((quiz) => ({
        id: String(quiz._id),
        categoryName: quiz.categoryName,
        categoryDescription: quiz.categoryDescription,
      })),
    };
  } catch (error) {
    logger.error("DB: getSearchableQuizzesFromDB failed", {
      error: describeError(error),
    });
    return { error: "Failed to load searchable quizzes" };
  }
};

export interface SearchableWebinar {
  id: string;
  slug: string;
  name: string;
  description?: string;
  isFree: boolean;
  learnings: string[];
  hostName?: string;
}

export const getSearchableWebinarsFromDB = async (): Promise<
  SearchQueryResult<SearchableWebinar[]>
> => {
  try {
    const webinars = await Webinar.find({})
      .select({
        slug: 1,
        name: 1,
        description: 1,
        isFree: 1,
        learnings: 1,
        "host.name": 1,
      })
      .lean();

    return {
      data: webinars.map((webinar) => ({
        id: String(webinar._id),
        slug: webinar.slug,
        name: webinar.name,
        description: webinar.description,
        isFree: Boolean(webinar.isFree),
        learnings: webinar.learnings ?? [],
        hostName: webinar.host?.name,
      })),
    };
  } catch (error) {
    logger.error("DB: getSearchableWebinarsFromDB failed", {
      error: describeError(error),
    });
    return { error: "Failed to load searchable webinars" };
  }
};

export const getSearchableAptitudeTopicSlugsFromDB = async (): Promise<
  SearchQueryResult<string[]>
> => {
  try {
    const topics = await AptitudeTopic.find({ isActive: true })
      .select({ topic: 1 })
      .lean();
    return { data: topics.map((topic) => topic.topic) };
  } catch (error) {
    logger.error("DB: getSearchableAptitudeTopicSlugsFromDB failed", {
      error: describeError(error),
    });
    return { error: "Failed to load searchable aptitude topics" };
  }
};

export interface SearchableCoreSubject {
  subjectId: string;
  label: string;
  chapters: {
    id: string;
    title: string;
    description?: string;
    isPremium: boolean;
  }[];
}

export const getSearchableCoreSubjectsFromDB = async (): Promise<
  SearchQueryResult<SearchableCoreSubject[]>
> => {
  try {
    const subjects = await CoreSubject.find({ isActive: true })
      .select({
        subjectId: 1,
        label: 1,
        "chapters._id": 1,
        "chapters.contentId": 1,
        "chapters.title": 1,
        "chapters.description": 1,
      })
      .lean();

    return {
      data: subjects.map((subject) => ({
        subjectId: subject.subjectId,
        label: subject.label,
        // Same chapter id the core-subjects API gives the OnCampus page, so links resolve.
        chapters: (subject.chapters ?? []).map((chapter, index, chapters) => {
          const { _id, contentId } = chapter as typeof chapter & {
            _id?: unknown;
            contentId?: string;
          };
          return {
            id: _id ? String(_id) : (contentId ?? chapter.title),
            title: chapter.title,
            description: chapter.description,
            isPremium: !isCoreSubjectChapterFree(index, chapters.length),
          };
        }),
      })),
    };
  } catch (error) {
    logger.error("DB: getSearchableCoreSubjectsFromDB failed", {
      error: describeError(error),
    });
    return { error: "Failed to load searchable core subjects" };
  }
};
