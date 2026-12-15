import type { SearchEntry } from "@tbe/types";

/** A Search Entry plus text used only for matching; neither is ever returned to clients. */
export interface IndexedSearchEntry extends SearchEntry {
  keywords?: string[];
  /** Plain-text description to match against (the subtitle is display-only). */
  description?: string;
}

/** One content family that contributes Search Entries to the index. */
export interface SearchSource {
  name: string;
  load: () => Promise<IndexedSearchEntry[]>;
}
