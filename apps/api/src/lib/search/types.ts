import type { SearchEntry } from "@tbe/types";

/** A Search Entry plus text used only for matching; keywords are never returned to clients. */
export interface IndexedSearchEntry extends SearchEntry {
  keywords?: string[];
}

/** One content family that contributes Search Entries to the index. */
export interface SearchSource {
  name: string;
  load: () => Promise<IndexedSearchEntry[]>;
}
