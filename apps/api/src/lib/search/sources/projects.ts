import {
  getSearchableProjectsFromDB,
  type SearchableProject,
} from "@/lib/database";

import { compactStrings, toPlainExcerpt } from "../text";
import type { IndexedSearchEntry, SearchSource } from "../types";

export const toProjectEntries = (
  project: SearchableProject,
): IndexedSearchEntry[] => {
  const projectPath = `/projects/${encodeURIComponent(project.slug)}`;
  const description = project.description || project.meta;

  return [
    {
      id: `project:${project.id}`,
      kind: "project",
      title: project.name,
      subtitle: toPlainExcerpt(description),
      description: toPlainExcerpt(description, 1000),
      app: "platform",
      path: projectPath,
      isPremium: false,
      keywords: compactStrings([
        project.roadmap,
        project.difficultyLevel,
        ...project.requiredSkills,
      ]),
    },
    // The project page opens a chapter from `sectionId` + `chapterId`.
    ...project.sections.flatMap((section) =>
      section.chapters.map((chapter): IndexedSearchEntry => ({
        id: `project-chapter:${project.id}:${chapter.chapterId}`,
        kind: "project-chapter",
        title: chapter.chapterName,
        subtitle: project.name,
        app: "platform",
        path: `${projectPath}?sectionId=${encodeURIComponent(section.sectionId)}&chapterId=${encodeURIComponent(chapter.chapterId)}`,
        isPremium: false,
      })),
    ),
  ];
};

export const projectsSource: SearchSource = {
  name: "projects",
  load: async () => {
    const { data, error } = await getSearchableProjectsFromDB();
    if (error !== undefined || !data) {
      throw new Error(error || "Searchable projects unavailable");
    }
    return data.flatMap(toProjectEntries);
  },
};
