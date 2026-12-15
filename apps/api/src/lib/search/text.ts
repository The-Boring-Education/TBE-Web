/** Lowercased, accent-free form used for matching and exact-title comparison. */
export const normalizeText = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export const collapseWhitespace = (value: string): string =>
  value.replace(/\s+/g, " ").trim();

/**
 * Plain-text, single-line excerpt of authored text (HTML/markdown stripped),
 * truncated for use as a result subtitle.
 */
export const toPlainExcerpt = (
  value: string | undefined | null,
  maxLength = 140,
): string | undefined => {
  if (!value) return undefined;
  const text = collapseWhitespace(
    value
      .replace(/<[^>]*>/g, " ")
      .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/[`*_>#~|]+/g, " "),
  );
  if (!text) return undefined;
  return text.length > maxLength
    ? `${text.slice(0, maxLength - 1).trimEnd()}…`
    : text;
};

export const compactStrings = (
  values: Array<string | undefined | null | false>,
): string[] =>
  values.filter(
    (value): value is string =>
      typeof value === "string" && value.trim() !== "",
  );
