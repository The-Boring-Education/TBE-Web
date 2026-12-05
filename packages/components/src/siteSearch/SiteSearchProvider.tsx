import { ANALYTICS_EVENTS } from "@tbe/constants";
import { useSiteSettings } from "@tbe/hooks";
import type {
  SiteSearchOpenSource,
  SiteSearchProviderProps,
} from "@tbe/interface";
import type { TbeAppId } from "@tbe/types";
import { trackEvent } from "@tbe/utils";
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
  /** False when the Site Search setting is off or the current route is excluded. */
  isEnabled: boolean;
  isOpen: boolean;
  open: (source: SiteSearchOpenSource) => void;
  close: () => void;
}

const SiteSearchContext = createContext<SiteSearchContextValue | null>(null);

/** Site Search state for triggers; null when no provider is mounted. */
export const useSiteSearch = (): SiteSearchContextValue | null =>
  useContext(SiteSearchContext);

const SiteSearchProvider = ({
  app,
  pathname,
  excludedPaths = [],
  onNavigate,
  children,
}: SiteSearchProviderProps) => {
  const { settings } = useSiteSettings();
  const isEnabled =
    settings.siteSearch && !isExcludedPath(pathname, excludedPaths);
  const [isOpen, setIsOpen] = useState(false);

  const open = useCallback(
    (source: SiteSearchOpenSource) => {
      setIsOpen(true);
      trackEvent(ANALYTICS_EVENTS.SITE_SEARCH_OPENED, {
        source,
        surface_app: app,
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
    () => ({ app, isEnabled, isOpen, open, close }),
    [app, isEnabled, isOpen, open, close],
  );

  return (
    <SiteSearchContext.Provider value={value}>
      {children}
      {isEnabled && (
        <SiteSearchPalette
          app={app}
          open={isOpen}
          onNavigate={onNavigate}
          onOpenChange={setIsOpen}
        />
      )}
    </SiteSearchContext.Provider>
  );
};

export default SiteSearchProvider;
