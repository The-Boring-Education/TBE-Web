/**
 * Site Search contract shared by the API and every learner app
 * (see CONTEXT.md → Site Search, Search Entry, Shortcut).
 */
export type SearchEntryKind =
  | "course"
  | "course-chapter"
  | "project"
  | "project-chapter"
  | "interview-sheet"
  | "interview-question"
  | "dsa-question"
  | "dsa-visualizer"
  | "quiz"
  | "webinar"
  | "aptitude-topic"
  | "core-subject-chapter"
  | "resource"
  | "shortcut";

/** Learner-facing TBE apps a Search Entry can live in. */
export type TbeAppId =
  | "platform"
  | "dsayatra"
  | "oncampus"
  | "prep-yatra"
  | "techyatra"
  | "resume-yatra"
  | "resources";

export interface SearchEntry {
  /** Stable, kind-prefixed id (e.g. `course:<mongoId>`). */
  id: string;
  kind: SearchEntryKind;
  title: string;
  /** Plain-text parent title or short description. */
  subtitle?: string;
  /** App that owns the destination page. */
  app: TbeAppId;
  /** Path within `app`, including any query string. */
  path: string;
  isPremium: boolean;
}

export interface SearchResultGroup {
  kind: SearchEntryKind;
  label: string;
  entries: SearchEntry[];
}

export interface SiteSearchResponse {
  query: string;
  /** Matches before per-group and overall caps. */
  total: number;
  groups: SearchResultGroup[];
}

/** An app or key page Site Search can take the learner to (see CONTEXT.md → Shortcut). */
export interface SiteSearchShortcut {
  id: string;
  title: string;
  description: string;
  app: TbeAppId;
  path: string;
  keywords: readonly string[];
  /** Offered in the palette before the learner types anything. */
  suggested?: boolean;
}
