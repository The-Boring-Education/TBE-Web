import { SEARCH_ENTRY_KIND_LABELS, SITE_SEARCH_LIMITS } from "@tbe/constants";
import type {
  SearchEntry,
  SearchEntryKind,
  SearchResultGroup,
  SiteSearchResponse,
} from "@tbe/types";
import MiniSearch, { type SearchResult } from "minisearch";

import { withSynonymKeywords } from "./synonyms";
import { collapseWhitespace, normalizeText } from "./text";
import type { IndexedSearchEntry } from "./types";

export interface SearchOptions {
  /** Overall cap on returned entries. */
  limit?: number;
  /** Cap on entries per kind. */
  perGroup?: number;
}

export interface SearchIndex {
  readonly size: number;
  search: (query: string, options?: SearchOptions) => SiteSearchResponse;
}

/** Content containers outrank the chapters and questions inside them when they match equally well. */
const KIND_WEIGHTS: Readonly<Record<SearchEntryKind, number>> = {
  shortcut: 1.3,
  course: 1.25,
  project: 1.25,
  "interview-sheet": 1.25,
  quiz: 1.2,
  webinar: 1.2,
  "dsa-visualizer": 1.2,
  resource: 1.2,
  "aptitude-topic": 1.1,
  "course-chapter": 1,
  "project-chapter": 1,
  "interview-question": 1,
  "dsa-question": 1,
  "core-subject-chapter": 1,
};

const EXACT_TITLE_BOOST = 3;
const TITLE_PREFIX_BOOST = 1.5;

const STORED_FIELDS: Array<keyof SearchEntry> = [
  "id",
  "kind",
  "title",
  "subtitle",
  "app",
  "path",
  "isPremium",
];

/** Typo tolerance scaled to term length: none for short terms, one edit from 4 letters, two from 8. */
const fuzzyDistance = (term: string): number =>
  term.length >= 8 ? 2 : term.length >= 4 ? 1 : 0;

const titleBoost = (normalizedTitle: string, normalizedQuery: string) => {
  if (normalizedTitle === normalizedQuery) return EXACT_TITLE_BOOST;
  if (normalizedTitle.startsWith(normalizedQuery)) return TITLE_PREFIX_BOOST;
  return 1;
};

const toSearchEntry = (result: SearchResult): SearchEntry => ({
  id: result.id as string,
  kind: result.kind as SearchEntryKind,
  title: result.title as string,
  ...(result.subtitle ? { subtitle: result.subtitle as string } : {}),
  app: result.app as SearchEntry["app"],
  path: result.path as string,
  isPremium: Boolean(result.isPremium),
});

const dedupeById = (entries: IndexedSearchEntry[]): IndexedSearchEntry[] => {
  const seen = new Set<string>();
  return entries.filter((entry) => {
    if (seen.has(entry.id)) return false;
    seen.add(entry.id);
    return true;
  });
};

/**
 * In-memory Site Search index. Matching is case- and accent-insensitive,
 * prefix-aware and typo-tolerant; ranking is exact title, then title prefix,
 * then the rest, with containers ahead of their contents on ties.
 */
export const createSearchIndex = (
  entries: IndexedSearchEntry[],
): SearchIndex => {
  const miniSearch = new MiniSearch<IndexedSearchEntry>({
    idField: "id",
    // Subtitles are display-only: a chapter's subtitle is its course name, which must not make every chapter match it.
    fields: ["title", "keywords", "description"],
    storeFields: STORED_FIELDS,
    // Used for both indexing and storing, so non-keyword fields must stay raw (e.g. boolean isPremium).
    extractField: (entry, fieldName) =>
      fieldName === "keywords"
        ? (entry.keywords ?? []).join(" ")
        : entry[fieldName as keyof IndexedSearchEntry],
    processTerm: (term) => normalizeText(term) || null,
  });
  miniSearch.addAll(dedupeById(entries).map(withSynonymKeywords));

  const search = (
    rawQuery: string,
    {
      limit = SITE_SEARCH_LIMITS.MAX_RESULTS,
      perGroup = SITE_SEARCH_LIMITS.PER_GROUP,
    }: SearchOptions = {},
  ): SiteSearchResponse => {
    const query = collapseWhitespace(rawQuery);
    if (query.length < SITE_SEARCH_LIMITS.MIN_QUERY_LENGTH) {
      return { query, total: 0, groups: [] };
    }

    const searchOptions = {
      boost: { title: 3, keywords: 2, description: 1 },
      prefix: true,
      fuzzy: fuzzyDistance,
      boostDocument: (
        _id: unknown,
        _term: string,
        storedFields?: Record<string, unknown>,
      ) => KIND_WEIGHTS[storedFields?.kind as SearchEntryKind] ?? 1,
    };
    let results = miniSearch.search(query, {
      ...searchOptions,
      combineWith: "AND",
    });
    if (results.length === 0) {
      results = miniSearch.search(query, {
        ...searchOptions,
        combineWith: "OR",
      });
    }

    const normalizedQuery = normalizeText(query);
    const ranked = results
      .map((result) => ({
        result,
        score:
          result.score *
          titleBoost(normalizeText(String(result.title)), normalizedQuery),
      }))
      .sort((a, b) => b.score - a.score);

    const entriesByKind = new Map<SearchEntryKind, SearchEntry[]>();
    let returned = 0;
    for (const { result } of ranked) {
      if (returned >= limit) break;
      const kind = result.kind as SearchEntryKind;
      const kindEntries = entriesByKind.get(kind) ?? [];
      if (kindEntries.length >= perGroup) continue;
      kindEntries.push(toSearchEntry(result));
      entriesByKind.set(kind, kindEntries);
      returned += 1;
    }

    const groups: SearchResultGroup[] = [...entriesByKind].map(
      ([kind, kindEntries]) => ({
        kind,
        label: SEARCH_ENTRY_KIND_LABELS[kind],
        entries: kindEntries,
      }),
    );
    return { query, total: results.length, groups };
  };

  return { size: miniSearch.documentCount, search };
};
