import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  ANALYTICS_EVENTS,
  resolveTbeAppHref,
  TBE_APP_NAMES,
} from "@tbe/constants";
import { useSiteSearchResults } from "@tbe/hooks";
import type { SiteSearchPaletteProps } from "@tbe/interface";
import type { SearchEntry, SearchEntryKind } from "@tbe/types";
import { trackEvent } from "@tbe/utils";
import { Command } from "cmdk";
import { motion } from "framer-motion";
import {
  BookOpen,
  Calculator,
  ClipboardList,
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

const Hint = ({ children }: { children: ReactNode }) => (
  <p className="px-[12px] py-[40px] text-center text-sm text-gray-500 dark:text-zinc-400">
    {children}
  </p>
);

const SiteSearchPalette = ({
  open,
  onOpenChange,
  app,
  onNavigate,
}: SiteSearchPaletteProps) => {
  const [rawQuery, setRawQuery] = useState("");
  const { query, isSearchable, data, isLoading, isFetching, isError } =
    useSiteSearchResults(rawQuery);
  const trackedQueryRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      setRawQuery("");
      trackedQueryRef.current = null;
    }
  }, [open]);

  const reportSearch = useCallback((term: string, resultCount: number) => {
    if (trackedQueryRef.current === term) return;
    trackedQueryRef.current = term;
    trackEvent(ANALYTICS_EVENTS.SEARCH, {
      search_term: term,
      result_count: resultCount,
    });
    if (resultCount === 0) {
      trackEvent(ANALYTICS_EVENTS.SITE_SEARCH_NO_RESULTS, {
        search_term: term,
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

  const handleSelect = (entry: SearchEntry) => {
    if (data) reportSearch(data.query, data.total);
    trackEvent(ANALYTICS_EVENTS.SITE_SEARCH_RESULT_CLICKED, {
      search_term: data?.query ?? query,
      result_kind: entry.kind,
      result_rank: rankById.get(entry.id) ?? 0,
      destination_app: entry.app,
    });

    onOpenChange(false);
    const href = resolveTbeAppHref(entry.app, entry.path, app);
    if (entry.app === app && onNavigate) onNavigate(href);
    else window.location.assign(href);
  };

  const groups = data?.groups ?? [];
  const showNoResults =
    isSearchable && !isFetching && !isError && currentResults?.total === 0;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-[60] flex flex-col bg-white text-gray-900 shadow-2xl outline-none dark:bg-zinc-900 dark:text-zinc-100 sm:inset-auto sm:left-1/2 sm:top-[12vh] sm:w-full sm:max-w-[576px] sm:-translate-x-1/2 sm:overflow-hidden sm:rounded-[12px] sm:border sm:border-gray-200 dark:sm:border-zinc-800"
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
                  <Hint>
                    Search courses, chapters, interview questions, DSA problems
                    and more across every TBE app.
                  </Hint>
                )}
                {isLoading && <Hint>Searching…</Hint>}
                {isError && !isLoading && (
                  <Hint>
                    Search is unavailable right now. Please try again in a
                    moment.
                  </Hint>
                )}
                {showNoResults && (
                  <Hint>
                    No results for “{query}”. Try a shorter or different term.
                  </Hint>
                )}
                {isSearchable &&
                  groups.map((group) => (
                    <Command.Group key={group.kind} heading={group.label}>
                      {group.entries.map((entry) => {
                        const Icon = KIND_ICONS[entry.kind];
                        return (
                          <Command.Item
                            key={entry.id}
                            className="flex cursor-pointer items-center gap-[12px] rounded-[8px] px-[12px] py-[10px] text-sm outline-none data-[selected=true]:bg-gray-100 dark:data-[selected=true]:bg-zinc-800"
                            value={entry.id}
                            onSelect={() => handleSelect(entry)}
                          >
                            <Icon
                              aria-hidden="true"
                              className="h-[16px] w-[16px] shrink-0 text-gray-400 dark:text-zinc-500"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-medium">
                                {entry.title}
                              </span>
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
                            {entry.app !== app && (
                              <span className="shrink-0 rounded-full bg-gray-100 px-[8px] py-[2px] text-[11px] font-medium text-gray-600 dark:bg-zinc-800 dark:text-zinc-300">
                                {TBE_APP_NAMES[entry.app]}
                              </span>
                            )}
                          </Command.Item>
                        );
                      })}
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
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

export default SiteSearchPalette;
