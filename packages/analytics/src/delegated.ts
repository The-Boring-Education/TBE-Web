import { trackEvent } from "./client";
import { ANALYTICS_EVENTS } from "./events";

/**
 * DOM attributes read by the delegated `ui_click` / `ui_form_submit` capture:
 * - data-tbe-analytics — mark a non-button element as clickable for analytics
 * - data-tbe-analytics-id — stable id for reporting (prefer over visible copy)
 * - data-tbe-analytics-label — readable label when inner text is poor
 * - data-tbe-surface — on a container: becomes the event `source`
 * - data-tbe-analytics-skip-global — skip delegated capture (element fires its own event)
 * - data-ignore-tbe-analytics — on a container: ignore everything inside
 */
export const TBE_ANALYTICS_ATTR_MARKER = "data-tbe-analytics";
export const TBE_ANALYTICS_ATTR_ID = "data-tbe-analytics-id";
export const TBE_ANALYTICS_ATTR_LABEL = "data-tbe-analytics-label";
export const TBE_ANALYTICS_ATTR_SURFACE = "data-tbe-surface";
export const TBE_ANALYTICS_ATTR_SKIP_GLOBAL = "data-tbe-analytics-skip-global";
const IGNORE_ATTR = "data-ignore-tbe-analytics";

const MAX_LEN = 100;

const INTERACTIVE_CLICK_SELECTOR = [
  "button:not([disabled])",
  "a[href]",
  '[role="button"]:not([aria-disabled="true"])',
  `[${TBE_ANALYTICS_ATTR_MARKER}]`,
  'input[type="submit"]:not(:disabled)',
  'input[type="button"]:not(:disabled)',
].join(",");

let clickHandler: ((e: MouseEvent) => void) | undefined;
let submitHandler: ((e: Event) => void) | undefined;

const sanitizeHref = (fullUrl: string): string => {
  try {
    const u = new URL(fullUrl, window.location.origin);
    const isSameHost = u.host === window.location.host;
    return (isSameHost ? u.pathname : `${u.host}${u.pathname}`).slice(
      0,
      MAX_LEN,
    );
  } catch {
    return fullUrl.slice(0, MAX_LEN);
  }
};

const isOutboundAnchor = (el: HTMLAnchorElement): boolean => {
  const href = el.getAttribute("href")?.toLowerCase() ?? "";
  if (
    !href ||
    href.startsWith("#") ||
    /^(javascript|data|vbscript):/.test(href)
  )
    return false;
  try {
    return new URL(el.href, window.location.href).host !== window.location.host;
  } catch {
    return false;
  }
};

export const readSourceFromAncestors = (
  el: Element | null,
): string | undefined => {
  const surface = el
    ?.closest(`[${TBE_ANALYTICS_ATTR_SURFACE}]`)
    ?.getAttribute(TBE_ANALYTICS_ATTR_SURFACE)
    ?.trim();
  return surface ? surface.slice(0, MAX_LEN) : undefined;
};

const shouldSkip = (el: Element): boolean =>
  el.hasAttribute(TBE_ANALYTICS_ATTR_SKIP_GLOBAL) ||
  Boolean(el.closest(`[${IGNORE_ATTR}]`));

const onClick = (e: MouseEvent): void => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;
  if (!(e.target instanceof Element)) return;

  const el = e.target.closest(INTERACTIVE_CLICK_SELECTOR);
  if (!(el instanceof HTMLElement) || shouldSkip(el)) return;

  const elementId =
    el.getAttribute(TBE_ANALYTICS_ATTR_ID)?.trim() || el.id?.trim();
  const label = (
    el.getAttribute(TBE_ANALYTICS_ATTR_LABEL)?.trim() ||
    el.textContent?.trim() ||
    ""
  ).slice(0, MAX_LEN);

  const anchor = el instanceof HTMLAnchorElement && el.href ? el : undefined;

  trackEvent(ANALYTICS_EVENTS.UI_CLICK, {
    element_tag: el.tagName.toLowerCase(),
    ...(elementId ? { element_id: elementId } : {}),
    click_label: label,
    source: readSourceFromAncestors(el),
    ...(anchor
      ? {
          link_href: sanitizeHref(anchor.href),
          is_outbound: isOutboundAnchor(anchor),
        }
      : {}),
  });
};

const onSubmit = (e: Event): void => {
  const form = e.target instanceof HTMLFormElement ? e.target : null;
  if (!form || shouldSkip(form)) return;
  trackEvent(ANALYTICS_EVENTS.UI_FORM_SUBMIT, {
    form_name:
      form.getAttribute("name")?.trim() || form.id?.trim() || "anonymous_form",
    source: readSourceFromAncestors(form),
  });
};

/** Idempotent: capture-phase listeners are installed once per document. */
export const installDelegatedListeners = (): void => {
  if (typeof document === "undefined" || clickHandler) return;
  clickHandler = onClick;
  submitHandler = onSubmit;
  document.addEventListener("click", clickHandler, true);
  document.addEventListener("submit", submitHandler, true);
};

/** @internal Vitest only. */
export const removeDelegatedListenersForTesting = (): void => {
  if (typeof document === "undefined") return;
  if (clickHandler) document.removeEventListener("click", clickHandler, true);
  if (submitHandler)
    document.removeEventListener("submit", submitHandler, true);
  clickHandler = undefined;
  submitHandler = undefined;
};
