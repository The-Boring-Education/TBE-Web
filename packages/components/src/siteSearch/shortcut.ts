const EDITOR_SELECTOR = ".monaco-editor, .cm-editor, .ace_editor";
const PALETTE_SELECTOR = "[data-site-search-palette]";
/** Page regions (e.g. an in-progress quiz) that switch the shortcut off while mounted. */
const SEARCH_OFF_SELECTOR = "[data-site-search-off]";

/** True when the learner is typing somewhere the shortcut must not steal keystrokes from. */
const isTypingTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest(PALETTE_SELECTOR)) return false;
  if (target.isContentEditable || target.closest(EDITOR_SELECTOR)) return true;
  return ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
};

/** ⌘K on macOS, Ctrl+K elsewhere — unless the learner is typing or in an in-progress quiz. */
export const isSiteSearchShortcut = (event: KeyboardEvent): boolean =>
  (event.metaKey || event.ctrlKey) &&
  !event.altKey &&
  !event.shiftKey &&
  event.key.toLowerCase() === "k" &&
  !isTypingTarget(event.target) &&
  document.querySelector(SEARCH_OFF_SELECTOR) === null;

/** Exact route match, or prefix match for patterns ending in `*` (e.g. `/quizzes/quiz/*`). */
export const isExcludedPath = (
  pathname: string | undefined,
  patterns: readonly string[],
): boolean => {
  if (!pathname) return false;
  return patterns.some((pattern) =>
    pattern.endsWith("*")
      ? pathname.startsWith(pattern.slice(0, -1))
      : pathname === pattern,
  );
};
