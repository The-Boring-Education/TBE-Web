import type { AnalyticsItem, AnalyticsParamValue } from "./events";

/** GA4 truncates event param values beyond 100 characters. */
export const MAX_PARAM_LENGTH = 100;

const truncate = (value: string): string =>
  value.length <= MAX_PARAM_LENGTH ? value : value.slice(0, MAX_PARAM_LENGTH);

const sanitizeItem = (item: AnalyticsItem): AnalyticsItem => {
  const out: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(item)) {
    if (typeof value === "string") out[key] = truncate(value);
    else if (typeof value === "number" && Number.isFinite(value))
      out[key] = value;
  }
  return out as unknown as AnalyticsItem;
};

/**
 * Keep only values GA4 can store: scalars (strings truncated) and the ecommerce
 * `items` array. `undefined`/`null`, functions and nested objects are dropped so a
 * stray object never reaches GA as "[object Object]".
 */
export const sanitizeParams = (
  params: object,
): Record<string, AnalyticsParamValue | AnalyticsItem[]> => {
  const out: Record<string, AnalyticsParamValue | AnalyticsItem[]> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    if (key === "items" && Array.isArray(value)) {
      out.items = (value as AnalyticsItem[]).map(sanitizeItem);
      continue;
    }
    if (typeof value === "string") out[key] = truncate(value);
    else if (typeof value === "number") {
      if (Number.isFinite(value)) out[key] = value;
    } else if (typeof value === "boolean") out[key] = value;
  }
  return out;
};
