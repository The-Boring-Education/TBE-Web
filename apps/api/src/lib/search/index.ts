import type { SiteSearchResponse } from "@tbe/types";

import { logger } from "@/lib/utils/logger";

import { getSearchIndex } from "./indexCache";
import type { SearchOptions } from "./searchIndex";

/** Site Search over every learner-facing TBE app; never throws. */
export const searchSite = async (
  query: string,
  options?: SearchOptions,
): Promise<{ data?: SiteSearchResponse; error?: string }> => {
  try {
    const index = await getSearchIndex();
    return { data: index.search(query, options) };
  } catch (error) {
    logger.error("Site search failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { error: "Search is temporarily unavailable" };
  }
};
