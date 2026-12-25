import { encodeInterviewQuestionTitleForUrl } from "@tbe/utils";

import {
  getSearchableInterviewSheetsFromDB,
  type SearchableInterviewSheet,
} from "@/lib/database";

import { compactStrings, toPlainExcerpt } from "../text";
import type { IndexedSearchEntry, SearchSource } from "../types";

export const toInterviewSheetEntries = (
  sheet: SearchableInterviewSheet,
): IndexedSearchEntry[] => {
  const sheetPath = `/interview-prep/${encodeURIComponent(sheet.slug)}`;
  const description = sheet.description || sheet.meta;

  return [
    {
      id: `interview-sheet:${sheet.id}`,
      kind: "interview-sheet",
      title: sheet.name,
      subtitle: toPlainExcerpt(description),
      description: toPlainExcerpt(description, 1000),
      app: "platform",
      path: sheetPath,
      isPremium: sheet.isPremium,
      keywords: compactStrings([sheet.roadmap]),
    },
    ...sheet.questions.map((question): IndexedSearchEntry => ({
      id: `interview-question:${question.id}`,
      kind: "interview-question",
      title: question.title,
      subtitle: sheet.name,
      app: "platform",
      path: `${sheetPath}?question=${encodeURIComponent(encodeInterviewQuestionTitleForUrl(question.title))}`,
      isPremium: sheet.isPremium,
      keywords: compactStrings([question.difficulty, ...question.companyTypes]),
    })),
  ];
};

export const interviewPrepSource: SearchSource = {
  name: "interview-prep",
  load: async () => {
    const { data, error } = await getSearchableInterviewSheetsFromDB();
    if (error !== undefined || !data) {
      throw new Error(error || "Searchable interview sheets unavailable");
    }
    return data.flatMap(toInterviewSheetEntries);
  },
};
