import {
  getSearchableQuizzesFromDB,
  getSearchableWebinarsFromDB,
  type SearchableQuiz,
  type SearchableWebinar,
} from "@/lib/database";

import { compactStrings, toPlainExcerpt } from "../text";
import type { IndexedSearchEntry, SearchSource } from "../types";

export const toQuizEntry = (quiz: SearchableQuiz): IndexedSearchEntry => ({
  id: `quiz:${quiz.id}`,
  kind: "quiz",
  title: quiz.categoryName,
  subtitle: toPlainExcerpt(quiz.categoryDescription),
  description: toPlainExcerpt(quiz.categoryDescription, 1000),
  app: "platform",
  path: `/quizzes/${encodeURIComponent(quiz.id)}`,
  isPremium: false,
  keywords: ["quiz"],
});

export const toWebinarEntry = (
  webinar: SearchableWebinar,
): IndexedSearchEntry => ({
  id: `webinar:${webinar.id}`,
  kind: "webinar",
  title: webinar.name,
  subtitle: toPlainExcerpt(
    compactStrings([
      webinar.hostName && `With ${webinar.hostName}`,
      webinar.description,
    ]).join(" · "),
  ),
  description: toPlainExcerpt(
    [webinar.description, ...webinar.learnings].join(" "),
    1000,
  ),
  app: "platform",
  path: `/webinar/${encodeURIComponent(webinar.slug)}`,
  isPremium: !webinar.isFree,
  keywords: compactStrings(["webinar", webinar.hostName]),
});

export const quizzesSource: SearchSource = {
  name: "quizzes",
  load: async () => {
    const { data, error } = await getSearchableQuizzesFromDB();
    if (error !== undefined || !data) {
      throw new Error(error || "Searchable quizzes unavailable");
    }
    return data.map(toQuizEntry);
  },
};

export const webinarsSource: SearchSource = {
  name: "webinars",
  load: async () => {
    const { data, error } = await getSearchableWebinarsFromDB();
    if (error !== undefined || !data) {
      throw new Error(error || "Searchable webinars unavailable");
    }
    return data.map(toWebinarEntry);
  },
};
