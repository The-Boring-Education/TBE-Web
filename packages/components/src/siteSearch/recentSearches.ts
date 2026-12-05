const STORAGE_KEY = "tbe:site-search:recent";
const MAX_RECENT_SEARCHES = 8;

const getStorage = (): Storage | null => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};

/** Recent queries that led to an opened result, newest first; stored only in this browser. */
export const readRecentSearches = (): string[] => {
  try {
    const raw = getStorage()?.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed
          .filter((item): item is string => typeof item === "string")
          .slice(0, MAX_RECENT_SEARCHES)
      : [];
  } catch {
    return [];
  }
};

export const addRecentSearch = (query: string): string[] => {
  const trimmed = query.trim();
  if (!trimmed) return readRecentSearches();
  const next = [
    trimmed,
    ...readRecentSearches().filter(
      (item) => item.toLowerCase() !== trimmed.toLowerCase(),
    ),
  ].slice(0, MAX_RECENT_SEARCHES);
  try {
    getStorage()?.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage blocked or full: recents are best-effort.
  }
  return next;
};

export const clearRecentSearches = () => {
  try {
    getStorage()?.removeItem(STORAGE_KEY);
  } catch {
    // Storage blocked: nothing to clear.
  }
};
