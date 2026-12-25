import { normalizeText } from "./text";
import type { IndexedSearchEntry } from "./types";

/**
 * Interchangeable terms learners use for the same topic. Two-letter members are
 * limited to ones that are not everyday English words, to avoid false matches.
 */
const SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ["js", "javascript"],
  ["ts", "typescript"],
  ["py", "python"],
  ["node", "nodejs"],
  ["react", "reactjs"],
  ["dsa", "data structures", "algorithms"],
  ["dp", "dynamic programming"],
  ["bst", "binary search tree"],
  ["db", "database"],
  ["dbms", "database management system", "database management systems"],
  ["os", "operating system", "operating systems"],
  ["cn", "computer networks", "computer network", "computer networking"],
  ["oop", "oops", "object oriented programming"],
  ["ml", "machine learning"],
  ["ai", "artificial intelligence"],
  ["genai", "generative ai"],
  ["llm", "large language model"],
  ["frontend", "front end"],
  ["backend", "back end"],
  ["dev", "development", "developer"],
];

/** Words separated by single spaces, padded so phrases can be matched on word boundaries. */
const toWordString = (value: string) =>
  ` ${normalizeText(value)
    .replace(/[^a-z0-9]+/g, " ")
    .trim()} `;

/** Adds the other members of every synonym group the entry already mentions, so either form finds it. */
export const withSynonymKeywords = (
  entry: IndexedSearchEntry,
): IndexedSearchEntry => {
  const text = toWordString([entry.title, ...(entry.keywords ?? [])].join(" "));
  const additions = SYNONYM_GROUPS.filter((group) =>
    group.some((term) => text.includes(` ${term} `)),
  ).flat();
  if (additions.length === 0) return entry;
  return { ...entry, keywords: [...(entry.keywords ?? []), ...additions] };
};
