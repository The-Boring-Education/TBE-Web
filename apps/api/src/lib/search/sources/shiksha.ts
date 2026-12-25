import {
  getSearchableCoursesFromDB,
  type SearchableCourse,
} from "@/lib/database";

import { compactStrings, toPlainExcerpt } from "../text";
import type { IndexedSearchEntry, SearchSource } from "../types";

export const toCourseEntries = (
  course: SearchableCourse,
): IndexedSearchEntry[] => {
  const coursePath = `/shiksha/${encodeURIComponent(course.slug)}`;
  const description = course.description || course.meta;

  return [
    {
      id: `course:${course.id}`,
      kind: "course",
      title: course.name,
      subtitle: toPlainExcerpt(description),
      description: toPlainExcerpt(description, 1000),
      app: "platform",
      path: coursePath,
      isPremium: course.isPremium,
      keywords: compactStrings([course.roadmap, course.difficultyLevel]),
    },
    ...course.chapters.map((chapter): IndexedSearchEntry => ({
      id: `course-chapter:${chapter.id}`,
      kind: "course-chapter",
      title: chapter.name,
      subtitle: course.name,
      app: "platform",
      path: `${coursePath}/learn?chapterId=${encodeURIComponent(chapter.id)}`,
      isPremium: chapter.isPremium,
    })),
  ];
};

export const shikshaSource: SearchSource = {
  name: "shiksha",
  load: async () => {
    const { data, error } = await getSearchableCoursesFromDB();
    if (error !== undefined || !data) {
      throw new Error(error || "Searchable courses unavailable");
    }
    return data.flatMap(toCourseEntries);
  },
};
