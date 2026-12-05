import { APTITUDE_TOPICS } from "@/lib/constants";
import {
  getSearchableAptitudeTopicSlugsFromDB,
  getSearchableCoreSubjectsFromDB,
  type SearchableCoreSubject,
} from "@/lib/database";

import { compactStrings, toPlainExcerpt } from "../text";
import type { IndexedSearchEntry, SearchSource } from "../types";

const toTitleCase = (value: string) =>
  value
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const APTITUDE_TOPICS_BY_SLUG = new Map(
  APTITUDE_TOPICS.map((topic) => [topic.slug, topic]),
);

/** Aptitude practice on OnCampus opens a topic from `?topic=<slug>`. */
export const toAptitudeTopicEntries = (slug: string): IndexedSearchEntry[] => {
  const topic = APTITUDE_TOPICS_BY_SLUG.get(slug);
  if (!topic) return [];
  const category = toTitleCase(topic.category);

  return [
    {
      id: `aptitude-topic:${slug}`,
      kind: "aptitude-topic",
      title: topic.name,
      subtitle: `Aptitude · ${category}`,
      app: "oncampus",
      path: `/aptitude?topic=${encodeURIComponent(slug)}`,
      isPremium: false,
      keywords: compactStrings([
        "aptitude",
        category,
        topic.subCategory && toTitleCase(topic.subCategory),
      ]),
    },
  ];
};

/** OnCampus resolves `/coresubjects/<subjectId>/<chapterId>`. */
export const toCoreSubjectChapterEntries = (
  subject: SearchableCoreSubject,
): IndexedSearchEntry[] =>
  subject.chapters.map((chapter) => ({
    id: `core-subject-chapter:${chapter.id}`,
    kind: "core-subject-chapter",
    title: chapter.title,
    subtitle: subject.label,
    description: toPlainExcerpt(chapter.description, 1000),
    app: "oncampus",
    path: `/coresubjects/${encodeURIComponent(subject.subjectId)}/${encodeURIComponent(chapter.id)}`,
    isPremium: chapter.isPremium,
    keywords: [subject.label],
  }));

export const aptitudeTopicsSource: SearchSource = {
  name: "aptitude-topics",
  load: async () => {
    const { data, error } = await getSearchableAptitudeTopicSlugsFromDB();
    if (error !== undefined || !data) {
      throw new Error(error || "Searchable aptitude topics unavailable");
    }
    return data.flatMap(toAptitudeTopicEntries);
  },
};

export const coreSubjectsSource: SearchSource = {
  name: "core-subjects",
  load: async () => {
    const { data, error } = await getSearchableCoreSubjectsFromDB();
    if (error !== undefined || !data) {
      throw new Error(error || "Searchable core subjects unavailable");
    }
    return data.flatMap(toCoreSubjectChapterEntries);
  },
};
