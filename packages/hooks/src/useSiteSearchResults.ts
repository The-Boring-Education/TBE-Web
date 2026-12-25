import { routes, SITE_SEARCH_LIMITS } from "@tbe/constants";
import { queryKeys, useQuery } from "@tbe/query";
import type { SiteSearchResponse } from "@tbe/types";
import { fetchPublicApi } from "@tbe/utils";
import { useEffect, useState } from "react";

const SEARCH_DEBOUNCE_MS = 150;
const SEARCH_STALE_TIME = 5 * 60 * 1000;

export interface UseSiteSearchResultsResult {
  /** Normalised, debounced query the results belong to. */
  query: string;
  /** True once the query is long enough to search. */
  isSearchable: boolean;
  data?: SiteSearchResponse;
  /** True while there is nothing to show yet for a searchable query. */
  isLoading: boolean;
  /** True while any request is in flight (previous results stay visible meanwhile). */
  isFetching: boolean;
  isError: boolean;
}

/** Lowercased and whitespace-collapsed so equivalent queries share client and CDN cache entries. */
export const normalizeSiteSearchQuery = (raw: string): string =>
  raw
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .slice(0, SITE_SEARCH_LIMITS.MAX_QUERY_LENGTH);

const useDebouncedValue = <T>(value: T, delayMs: number): T => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
};

/** Site Search results for what the learner is typing; never throws. */
export const useSiteSearchResults = (
  rawQuery: string,
): UseSiteSearchResultsResult => {
  const query = useDebouncedValue(
    normalizeSiteSearchQuery(rawQuery),
    SEARCH_DEBOUNCE_MS,
  );
  const isSearchable = query.length >= SITE_SEARCH_LIMITS.MIN_QUERY_LENGTH;

  const { data, isFetching, isError } = useQuery({
    queryKey: queryKeys.siteSearch.results(query),
    queryFn: ({ signal }) =>
      fetchPublicApi<SiteSearchResponse>(routes.api.siteSearch, {
        params: { q: query },
        signal,
      }),
    enabled: isSearchable,
    staleTime: SEARCH_STALE_TIME,
    placeholderData: (previous) => previous,
    retry: 1,
  });

  return {
    query,
    isSearchable,
    data: isSearchable ? data : undefined,
    isLoading: isSearchable && isFetching && !data,
    isFetching: isSearchable && isFetching,
    isError: isSearchable && isError,
  };
};
