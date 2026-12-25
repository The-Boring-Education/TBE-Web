import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ANALYTICS_EVENTS, trackEvent } from "@tbe/analytics";
import {
  resolveTbeAppHref,
  SITE_SEARCH_SHORTCUTS,
  TBE_APP_NAMES,
} from "@tbe/constants";
import { useSiteSearchResults } from "@tbe/hooks";
import type { SiteSearchPaletteProps } from "@tbe/interface";
import type {
  SearchEntry,
  SearchEntryKind,
  SiteSearchShortcut,
  TbeAppId,
} from "@tbe/types";
import { Command } from "cmdk";
import { motion } from "framer-motion";
import {
  BookOpen,
  Calculator,
  ClipboardList,
  Clock,
  Code2,
  Compass,
  Cpu,
  FileCode2,
  FileText,
  FolderGit2,
  ListChecks,
  Loader2,
  type LucideIcon,
  MessageCircleQuestion,
  Newspaper,
  Search,
  Video,
  Workflow,
  X,
} from "lucide-react";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  addRecentSearch,
  clearRecentSearches,
  readRecentSearches,
} from "./recentSearches";

/** Wait this long after the learner stops typing before reporting the search. */
const SEARCH_EVENT_DELAY_MS = 1000;

const KIND_ICONS: Readonly<Record<SearchEntryKind, LucideIcon>> = {
  course: BookOpen,
  "course-chapter": FileText,
  project: FolderGit2,
  "project-chapter": FileCode2,
  "interview-sheet": ClipboardList,
  "interview-question": MessageCircleQuestion,
  "dsa-question": Code2,
  "dsa-visualizer": Workflow,
  quiz: ListChecks,
  webinar: Video,
  "aptitude-topic": Calculator,
  "core-subject-chapter": Cpu,
  resource: Newspaper,
  shortcut: Compass,
};

const SUGGESTED_SHORTCUTS = SITE_SEARCH_SHORTCUTS.filter(
  (shortcut) => shortcut.suggested,
);

const toShortcutEntry = (shortcut: SiteSearchShortcut): SearchEntry => ({
  id: `shortcut:${shortcut.id}`,
  kind: "shortcut",
  title: shortcut.title,
  subtitle: shortcut.description,
  app: shortcut.app,
  path: shortcut.path,
  isPremium: false,
});

const ITEM_CLASS =
  "flex cursor-pointer items-center gap-[12px] rounded-[8px] px-[12px] py-[10px] text-sm outline-none data-[selected=true]:bg-gray-100 dark:data-[selected=true]:bg-zinc-800";
const ITEM_ICON_CLASS =
  "h-[16px] w-[16px] shrink-0 text-gray-400 dark:text-zinc-500";

const Hint = ({ children }: { children: ReactNode }) => (
  <p className="px-[12px] py-[32px] text-center text-sm text-gray-500 dark:text-zinc-400">
    {children}
  </p>
);

const ResultItem = ({
  entry,
  currentApp,
  onSelect,
}: {
  entry: SearchEntry;
  currentApp: TbeAppId;
  onSelect: () => void;
}) => {
  const Icon = KIND_ICONS[entry.kind];
  return (
    <Command.Item className={ITEM_CLASS} value={entry.id} onSelect={onSelect}>
      <Icon aria-hidden="true" className={ITEM_ICON_CLASS} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{entry.title}</span>
        {entry.subtitle && (
          <span className="block truncate text-xs text-gray-500 dark:text-zinc-400">
            {entry.subtitle}
          </span>
        )}
      </span>
      {entry.isPremium && (
        <span className="shrink-0 rounded-full bg-amber-100 px-[8px] py-[2px] text-[11px] font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
          Premium
        </span>
      )}
      {entry.app !== currentApp && (
        <span className="shrink-0 rounded-full bg-gray-100 px-[8px] py-[2px] text-[11px] font-medium text-gray-600 dark:bg-zinc-800 dark:text-zinc-300">
          {TBE_APP_NAMES[entry.app]}
        </span>
      )}
    </Command.Item>
  );
};

const SiteSearchPalette = ({
  open,
  onOpenChange,
  app,
  onNavigate,
  theme = "page",
}: SiteSearchPaletteProps) => {
  const [rawQuery, setRawQuery] = useState("");
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const { query, isSearchable, data, isLoading, isFetching, isError } =
    useSiteSearchResults(rawQuery);
  const trackedQueryRef = useRef<string | null>(null);

  useEffect(() => {
    if (open) {
      setRecentSearches(readRecentSearches());
      return;
    }
    setRawQuery("");
    trackedQueryRef.current = null;
  }, [open]);

  const reportSearch = useCallback((term: string, resultCount: number) => {
    if (trackedQueryRef.current === term) return;
    trackedQueryRef.current = term;
    trackEvent(ANALYTICS_EVENTS.SEARCH, {
      search_term: term,
      result_count: resultCount,
      source: "site_search",
    });
    if (resultCount === 0) {
      trackEvent(ANALYTICS_EVENTS.SITE_SEARCH_NO_RESULTS, {
        search_term: term,
        source: "site_search",
      });
    }
  }, []);

  const currentResults = data && data.query === query ? data : undefined;

  useEffect(() => {
    if (!open || !currentResults) return;
    const timer = setTimeout(
      () => reportSearch(currentResults.query, currentResults.total),
      SEARCH_EVENT_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [open, currentResults, reportSearch]);

  const rankById = useMemo(
    () =>
      new Map(
        (data?.groups ?? [])
          .flatMap((group) => group.entries)
          .map((entry, index) => [entry.id, index + 1]),
      ),
    [data],
  );

  const navigateTo = (entry: SearchEntry) => {
    onOpenChange(false);
    const href = resolveTbeAppHref(entry.app, entry.path, app);
    if (entry.app === app && onNavigate) onNavigate(href);
    else window.location.assign(href);
  };

  const handleSelectResult = (entry: SearchEntry) => {
    if (data) reportSearch(data.query, data.total);
    addRecentSearch(rawQuery);
    trackEvent(ANALYTICS_EVENTS.SITE_SEARCH_RESULT_CLICK, {
      search_term: data?.query ?? query,
      result_kind: entry.kind,
      result_rank: rankById.get(entry.id) ?? 0,
      destination_app: entry.app,
      source: "site_search",
    });
    navigateTo(entry);
  };

  const handleSelectSuggestion = (entry: SearchEntry, rank: number) => {
    trackEvent(ANALYTICS_EVENTS.SITE_SEARCH_RESULT_CLICK, {
      search_term: isSearchable ? query : "",
      result_kind: entry.kind,
      result_rank: rank,
      destination_app: entry.app,
      source: "site_search",
    });
    navigateTo(entry);
  };

  const handleClearRecents = () => {
    clearRecentSearches();
    setRecentSearches([]);
  };

  const groups = data?.groups ?? [];
  const showNoResults =
    isSearchable && !isFetching && !isError && currentResults?.total === 0;

  // cmdk keeps pointing at a value that is no longer rendered when the list is swapped,
  // so selection is controlled and reset to the first visible item whenever the list changes.
  const firstSuggestionValue = `shortcut:${SUGGESTED_SHORTCUTS[0]?.id ?? ""}`;
  const firstItemValue = !isSearchable
    ? recentSearches[0]
      ? `recent:${recentSearches[0]}`
      : firstSuggestionValue
    : showNoResults
      ? firstSuggestionValue
      : (groups[0]?.entries[0]?.id ?? "");
  const [selectedValue, setSelectedValue] = useState("");
  useEffect(() => {
    setSelectedValue(firstItemValue);
  }, [firstItemValue]);

  const suggestionsGroup = (heading: string) => (
    <Command.Group heading={heading}>
      {SUGGESTED_SHORTCUTS.map((shortcut, index) => {
        const entry = toShortcutEntry(shortcut);
        return (
          <ResultItem
            key={entry.id}
            currentApp={app}
            entry={entry}
            onSelect={() => handleSelectSuggestion(entry, index + 1)}
          />
        );
      })}
    </Command.Group>
  );

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        {/* Tailwind's class strategy only styles descendants of `.dark`. */}
        <div className={theme === "dark" ? "dark" : undefined}>
          <DialogPrimitive.Overlay className="fixed inset-0 z-[1000] bg-black/50 backdrop-blur-sm" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className="fixed inset-0 z-[1000] flex flex-col bg-white text-gray-900 shadow-2xl outline-none dark:bg-zinc-900 dark:text-zinc-100 sm:inset-auto sm:left-1/2 sm:top-[12vh] sm:w-full sm:max-w-[576px] sm:-translate-x-1/2 sm:overflow-hidden sm:rounded-[12px] sm:border sm:border-gray-200 dark:sm:border-zinc-800"
            data-site-search-palette=""
            data-testid="site-search-palette"
          >
            <motion.div
              animate={{ opacity: 1, y: 0 }}
              className="flex min-h-0 flex-1 flex-col"
              initial={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
            >
              <DialogPrimitive.Title className="sr-only">
                Search TBE
              </DialogPrimitive.Title>
              <Command
                loop
                className="flex min-h-0 flex-1 flex-col [&_[cmdk-group-heading]]:px-[12px] [&_[cmdk-group-heading]]:pb-[4px] [&_[cmdk-group-heading]]:pt-[12px] [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-gray-500 dark:[&_[cmdk-group-heading]]:text-zinc-400"
                label="Search TBE"
                shouldFilter={false}
                value={selectedValue}
                onValueChange={setSelectedValue}
              >
                <div className="flex items-center gap-[12px] border-b border-gray-200 px-[16px] dark:border-zinc-800">
                  <Search
                    aria-hidden="true"
                    className="h-[20px] w-[20px] shrink-0 text-gray-400"
                  />
                  <Command.Input
                    autoFocus
                    className="h-[56px] min-w-0 flex-1 border-0 bg-transparent p-0 text-base shadow-none outline-none focus:ring-0 placeholder:text-gray-400 dark:placeholder:text-zinc-500"
                    maxLength={100}
                    placeholder="Search courses, chapters, DSA questions…"
                    value={rawQuery}
                    onValueChange={setRawQuery}
                  />
                  {isFetching && (
                    <Loader2
                      aria-label="Searching"
                      className="h-[16px] w-[16px] shrink-0 animate-spin text-gray-400"
                    />
                  )}
                  <kbd className="hidden rounded-[4px] border border-gray-200 px-[6px] py-[2px] text-[11px] font-medium text-gray-500 dark:border-zinc-700 dark:text-zinc-400 sm:inline">
                    Esc
                  </kbd>
                  <DialogPrimitive.Close
                    aria-label="Close search"
                    className="rounded-[6px] p-[4px] text-gray-500 hover:bg-gray-100 dark:text-zinc-400 dark:hover:bg-zinc-800 sm:hidden"
                  >
                    <X className="h-[20px] w-[20px]" />
                  </DialogPrimitive.Close>
                </div>

                <Command.List className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[8px] pb-[8px] sm:max-h-[60vh]">
                  {!isSearchable && (
                    <>
                      {recentSearches.length > 0 ? (
                        <Command.Group
                          heading={
                            <span className="flex items-center justify-between">
                              Recent searches
                              <button
                                className="rounded-[4px] px-[6px] py-[2px] font-medium normal-case tracking-normal text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
                                type="button"
                                onClick={handleClearRecents}
                              >
                                Clear
                              </button>
                            </span>
                          }
                        >
                          {recentSearches.map((recent) => (
                            <Command.Item
                              key={recent}
                              className={ITEM_CLASS}
                              value={`recent:${recent}`}
                              onSelect={() => setRawQuery(recent)}
                            >
                              <Clock
                                aria-hidden="true"
                                className={ITEM_ICON_CLASS}
                              />
                              <span className="min-w-0 flex-1 truncate">
                                {recent}
                              </span>
                            </Command.Item>
                          ))}
                        </Command.Group>
                      ) : (
                        <Hint>
                          Search courses, chapters, interview questions, DSA
                          problems and more across every TBE app.
                        </Hint>
                      )}
                      {suggestionsGroup("Jump to")}
                    </>
                  )}
                  {isLoading && <Hint>Searching…</Hint>}
                  {isError && !isLoading && (
                    <Hint>
                      Search is unavailable right now. Please try again in a
                      moment.
                    </Hint>
                  )}
                  {showNoResults && (
                    <>
                      <Hint>
                        No results for “{query}”. Try a shorter or different
                        term, or jump to one of these.
                      </Hint>
                      {suggestionsGroup("Try one of these")}
                    </>
                  )}
                  {isSearchable &&
                    !showNoResults &&
                    groups.map((group) => (
                      <Command.Group key={group.kind} heading={group.label}>
                        {group.entries.map((entry) => (
                          <ResultItem
                            key={entry.id}
                            currentApp={app}
                            entry={entry}
                            onSelect={() => handleSelectResult(entry)}
                          />
                        ))}
                      </Command.Group>
                    ))}
                </Command.List>

                <div className="hidden items-center gap-[16px] border-t border-gray-200 px-[16px] py-[8px] text-[11px] text-gray-500 dark:border-zinc-800 dark:text-zinc-400 sm:flex">
                  <span>↑ ↓ to navigate</span>
                  <span>↵ to open</span>
                  <span>esc to close</span>
                </div>
              </Command>
            </motion.div>
          </DialogPrimitive.Content>
        </div>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

export default SiteSearchPalette;
