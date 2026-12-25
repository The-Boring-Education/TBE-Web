import { ANALYTICS_EVENTS, trackEvent } from "@tbe/analytics";
import { useSiteSettings } from "@tbe/hooks";
import type {
  SiteSearchOpenSource,
  SiteSearchProviderProps,
} from "@tbe/interface";
import type { TbeAppId } from "@tbe/types";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { isExcludedPath, isSiteSearchShortcut } from "./shortcut";
import SiteSearchPalette from "./SiteSearchPalette";

interface SiteSearchContextValue {
  app: TbeAppId;
  /** False when the Site Search setting is off, the route is excluded, or a page region suppresses it. */
  isEnabled: boolean;
  /** Live referralSystem site setting exposed for entry points across apps. */
  referralSystemEnabled: boolean;
  isOpen: boolean;
  open: (source: SiteSearchOpenSource) => void;
  close: () => void;
  /** Switches Site Search off until the returned release function runs. */
  suppress: () => () => void;
}

const SiteSearchContext = createContext<SiteSearchContextValue | null>(null);

/** Site Search state for triggers; null when no provider is mounted. */
export const useSiteSearch = (): SiteSearchContextValue | null =>
  useContext(SiteSearchContext);

/** Hides every trigger and disables ⌘K / Ctrl+K while `active` (e.g. during an in-progress quiz). */
export const useSuppressSiteSearch = (active: boolean) => {
  const suppress = useContext(SiteSearchContext)?.suppress;
  useEffect(() => {
    if (!active || !suppress) return;
    return suppress();
  }, [active, suppress]);
};

const SiteSearchProvider = ({
  app,
  pathname,
  excludedPaths = [],
  onNavigate,
  theme = "page",
  children,
}: SiteSearchProviderProps) => {
  const { settings } = useSiteSettings();
  const [suppressions, setSuppressions] = useState(0);
  const isEnabled =
    settings.siteSearch &&
    !isExcludedPath(pathname, excludedPaths) &&
    suppressions === 0;
  const [isOpen, setIsOpen] = useState(false);

  const suppress = useCallback(() => {
    setSuppressions((count) => count + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      setSuppressions((count) => count - 1);
    };
  }, []);

  const open = useCallback(
    (source: SiteSearchOpenSource) => {
      setIsOpen(true);
      trackEvent(ANALYTICS_EVENTS.SITE_SEARCH_OPEN, {
        open_method: source,
        surface_app: app,
        source: "site_search",
      });
    },
    [app],
  );
  const close = useCallback(() => setIsOpen(false), []);

  const isOpenRef = useRef(isOpen);
  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    if (!isEnabled) {
      setIsOpen(false);
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isSiteSearchShortcut(event)) return;
      event.preventDefault();
      if (isOpenRef.current) close();
      else open("shortcut");
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isEnabled, open, close]);

  const value = useMemo(
    () => ({
      app,
      isEnabled,
      referralSystemEnabled: Boolean(settings.referralSystem),
      isOpen,
      open,
      close,
      suppress,
    }),
    [app, isEnabled, settings.referralSystem, isOpen, open, close, suppress],
  );

  return (
    <SiteSearchContext.Provider value={value}>
      {children}
      {isEnabled && (
        <SiteSearchPalette
          app={app}
          open={isOpen}
          theme={theme}
          onNavigate={onNavigate}
          onOpenChange={setIsOpen}
        />
      )}
    </SiteSearchContext.Provider>
  );
};

export default SiteSearchProvider;
