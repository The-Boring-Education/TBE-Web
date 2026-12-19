import type { NextApiRequest } from "next";

/** First value for a Next.js query param (string or string[]). */
export function firstQueryValue(
  v: string | string[] | undefined,
): string | undefined {
  if (v === undefined) return undefined;
  return Array.isArray(v) ? v[0] : v;
}

/** All values for a query param (repeated keys or single). */
export function allQueryValues(
  v: string | string[] | undefined,
): string[] | undefined {
  if (v === undefined) return undefined;
  return Array.isArray(v) ? v.map(String) : [String(v)];
}

export type ParsedQuery = NextApiRequest["query"];

const positiveInt = (value: string | undefined, fallback: number): number => {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

/** `?page=&limit=` as positive integers; the page size is capped at `maxLimit`. */
export function pageQuery(
  query: ParsedQuery,
  { defaultLimit = 20, maxLimit = 100 } = {},
): { page: number; limit: number } {
  return {
    page: positiveInt(firstQueryValue(query.page), 1),
    limit: Math.min(
      positiveInt(firstQueryValue(query.limit), defaultLimit),
      maxLimit,
    ),
  };
}

/** `undefined` when the value is absent, `null` when it is not one of `allowed`. */
export function oneOfQueryValue<T extends string>(
  value: string | undefined,
  allowed: readonly T[],
): T | undefined | null {
  if (!value) return undefined;
  return (allowed as readonly string[]).includes(value) ? (value as T) : null;
}
