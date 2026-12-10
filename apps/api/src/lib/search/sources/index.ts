import { logger } from "@/lib/utils/logger";

import type { IndexedSearchEntry, SearchSource } from "../types";
import { dsaQuestionsSource, dsaVisualizersSource } from "./dsa";
import { interviewPrepSource } from "./interviewPrep";
import { aptitudeTopicsSource, coreSubjectsSource } from "./oncampus";
import { quizzesSource, webinarsSource } from "./platformContent";
import { projectsSource } from "./projects";
import { resourcesSource } from "./resources";
import { shikshaSource } from "./shiksha";
import { shortcutsSource } from "./shortcuts";

const SEARCH_SOURCES: readonly SearchSource[] = [
  shikshaSource,
  projectsSource,
  interviewPrepSource,
  dsaQuestionsSource,
  dsaVisualizersSource,
  quizzesSource,
  webinarsSource,
  aptitudeTopicsSource,
  coreSubjectsSource,
  resourcesSource,
  shortcutsSource,
];

/** Loads every source in parallel; a failing source is logged and skipped so the rest stay searchable. */
export const loadSearchEntries = async (): Promise<{
  entries: IndexedSearchEntry[];
  failedSources: string[];
}> => {
  const outcomes = await Promise.all(
    SEARCH_SOURCES.map(async (source) => {
      try {
        return { source, entries: await source.load() };
      } catch (error) {
        logger.error("Site search source failed", {
          source: source.name,
          error: error instanceof Error ? error.message : String(error),
        });
        return { source, entries: null };
      }
    }),
  );

  return {
    entries: outcomes.flatMap((outcome) => outcome.entries ?? []),
    failedSources: outcomes
      .filter((outcome) => outcome.entries === null)
      .map((outcome) => outcome.source.name),
  };
};
