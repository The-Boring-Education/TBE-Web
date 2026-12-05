import { logger } from "@/lib/utils/logger";

import { createSearchIndex, type SearchIndex } from "./searchIndex";
import { loadSearchEntries } from "./sources";

const INDEX_TTL_MS = 10 * 60 * 1000;
/** After a failed rebuild, keep serving the last good index and retry no sooner than this. */
const RETRY_AFTER_FAILURE_MS = 60 * 1000;

let current: SearchIndex | null = null;
let nextRebuildAt = 0;
let inFlightBuild: Promise<SearchIndex> | null = null;

const buildIndex = async (): Promise<SearchIndex> => {
  const startedAt = Date.now();
  const { entries, failedSources } = await loadSearchEntries();
  if (entries.length === 0 && failedSources.length > 0) {
    throw new Error(`Every search source failed: ${failedSources.join(", ")}`);
  }

  const index = createSearchIndex(entries);
  logger.info("Site search index built", {
    entries: index.size,
    failedSources,
    durationMs: Date.now() - startedAt,
  });
  return index;
};

/**
 * The Site Search index for this server instance: built on first use, reused
 * for 10 minutes, rebuilt by a single in-flight build, and kept on failure.
 */
export const getSearchIndex = async (): Promise<SearchIndex> => {
  if (current && Date.now() < nextRebuildAt) return current;

  if (!inFlightBuild) {
    inFlightBuild = buildIndex()
      .then((index) => {
        current = index;
        nextRebuildAt = Date.now() + INDEX_TTL_MS;
        return index;
      })
      .finally(() => {
        inFlightBuild = null;
      });
  }

  try {
    return await inFlightBuild;
  } catch (error) {
    if (!current) throw error;
    nextRebuildAt = Date.now() + RETRY_AFTER_FAILURE_MS;
    logger.error(
      "Site search index rebuild failed; serving the last good index",
      {
        error: error instanceof Error ? error.message : String(error),
      },
    );
    return current;
  }
};
