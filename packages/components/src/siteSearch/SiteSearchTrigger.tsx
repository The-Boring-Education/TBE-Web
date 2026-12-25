import type { SiteSearchTriggerProps } from "@tbe/interface";
import { cn } from "@tbe/utils";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";

import { useSiteSearch } from "./SiteSearchProvider";

const useShortcutLabel = () => {
  // Rendered as ⌘K on the server and first paint, then corrected after mount to avoid a hydration mismatch.
  const [label, setLabel] = useState("⌘K");
  useEffect(() => {
    if (!/Mac|iPhone|iPad/i.test(navigator.userAgent)) setLabel("Ctrl K");
  }, []);
  return label;
};

/** Opens Site Search; renders nothing when search is off or no provider is mounted. */
const SiteSearchTrigger = ({
  variant = "BAR",
  theme = "light",
  label = "Search courses, DSA, interview questions…",
  className,
}: SiteSearchTriggerProps) => {
  const siteSearch = useSiteSearch();
  const shortcutLabel = useShortcutLabel();
  const isDark = theme === "dark";

  if (!siteSearch?.isEnabled) return null;

  if (variant === "ICON") {
    return (
      <button
        aria-label="Search TBE"
        className={cn(
          "flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[8px] transition-colors",
          isDark
            ? "text-white hover:bg-white/10"
            : "text-gray-700 hover:bg-gray-100",
          className,
        )}
        data-testid="site-search-trigger-icon"
        type="button"
        onClick={() => siteSearch.open("trigger")}
      >
        <Search aria-hidden="true" className="h-[20px] w-[20px]" />
      </button>
    );
  }

  return (
    <button
      aria-label="Search TBE"
      className={cn(
        "flex h-[36px] w-[224px] shrink-0 items-center gap-[8px] rounded-[8px] border px-[12px] text-sm transition-colors xl:w-[256px]",
        isDark
          ? "border-white/15 bg-white/5 text-gray-400 hover:border-white/30 hover:text-gray-200"
          : "border-gray-200 bg-gray-50 text-gray-500 hover:border-gray-300 hover:text-gray-700",
        className,
      )}
      data-testid="site-search-trigger"
      type="button"
      onClick={() => siteSearch.open("trigger")}
    >
      <Search aria-hidden="true" className="h-[16px] w-[16px] shrink-0" />
      <span className="min-w-0 flex-1 truncate text-left">{label}</span>
      <kbd
        className={cn(
          "shrink-0 rounded-[4px] border px-[6px] py-[2px] text-[11px] font-medium",
          isDark ? "border-white/20 text-gray-400" : "border-gray-300",
        )}
      >
        {shortcutLabel}
      </kbd>
    </button>
  );
};

export default SiteSearchTrigger;
