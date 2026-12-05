import {
  getSearchableCoursesFromDB,
  type SearchableCourse,
} from "@/lib/database";

import { compactStrings, toPlainExcerpt } from "../text";
import type { IndexedSearchEntry, SearchSource } from "../types";

export const toCourseEntries = (
  course: SearchableCourse,
): IndexedSearchEntry[] => [
  {
    id: `course:${course.id}`,
    kind: "course",
    title: course.name,
    subtitle: toPlainExcerpt(course.description || course.meta),
    app: "platform",
    path: `/shiksha/${encodeURIComponent(course.slug)}`,
    isPremium: course.isPremium,
    keywords: compactStrings([
      course.meta,
      course.roadmap,
      course.difficultyLevel,
    ]),
  },
];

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
