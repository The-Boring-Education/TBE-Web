import type { SearchEntryKind, SiteSearchShortcut, TbeAppId } from "@tbe/types";

import { getPlatformOrigin } from "./platformUrl";

export const SITE_SEARCH_LIMITS = {
  MIN_QUERY_LENGTH: 2,
  MAX_QUERY_LENGTH: 100,
  /** Overall cap on returned Search Entries. */
  MAX_RESULTS: 40,
  /** Cap per kind so one kind (e.g. questions) can't crowd out the rest. */
  PER_GROUP: 5,
} as const;

export const SEARCH_ENTRY_KIND_LABELS: Readonly<
  Record<SearchEntryKind, string>
> = {
  course: "Courses",
  "course-chapter": "Course chapters",
  project: "Projects",
  "project-chapter": "Project chapters",
  "interview-sheet": "Interview sheets",
  "interview-question": "Interview questions",
  "dsa-question": "DSA questions",
  "dsa-visualizer": "Visualizers",
  quiz: "Quizzes",
  webinar: "Webinars",
  "aptitude-topic": "Aptitude",
  "core-subject-chapter": "Core subjects",
  resource: "Resources",
  shortcut: "Shortcuts",
};

export const TBE_APP_NAMES: Readonly<Record<TbeAppId, string>> = {
  platform: "TBE",
  dsayatra: "DSA Yatra",
  oncampus: "OnCampus",
  "prep-yatra": "PrepYatra",
  techyatra: "TechYatra",
  "resume-yatra": "ResumeYatra",
  resources: "Resources",
};

type SatelliteAppId = Exclude<TbeAppId, "platform">;

const SATELLITE_APP_ORIGINS: Readonly<Record<SatelliteAppId, string>> = {
  dsayatra: "https://dsayatra.theboringeducation.com",
  oncampus: "https://oncampus.theboringeducation.com",
  "prep-yatra": "https://prepyatra.theboringeducation.com",
  techyatra: "https://techyatra.theboringeducation.com",
  "resume-yatra": "https://resumeyatra.theboringeducation.com",
  resources: "https://resources.theboringeducation.com",
};

// Literal process.env reads so Next.js inlines them into client bundles.
const SATELLITE_APP_ORIGIN_OVERRIDES: Readonly<
  Record<SatelliteAppId, string | undefined>
> = {
  dsayatra: process.env.NEXT_PUBLIC_DSAYATRA_APP_URL,
  oncampus: process.env.NEXT_PUBLIC_ONCAMPUS_APP_URL,
  "prep-yatra": process.env.NEXT_PUBLIC_PREPYATRA_APP_URL,
  techyatra: process.env.NEXT_PUBLIC_TECHYATRA_APP_URL,
  "resume-yatra": process.env.NEXT_PUBLIC_RESUMEYATRA_APP_URL,
  resources: process.env.NEXT_PUBLIC_RESOURCES_APP_URL,
};

/** Origin of a TBE app: its public env override if set, else the production domain. */
export const getTbeAppOrigin = (app: TbeAppId): string => {
  if (app === "platform") return getPlatformOrigin();
  const override = SATELLITE_APP_ORIGIN_OVERRIDES[app]?.trim();
  return (override || SATELLITE_APP_ORIGINS[app]).replace(/\/+$/, "");
};

/**
 * Href for a destination inside a TBE app: a relative path when it lives in the
 * current app (client-side navigation), otherwise an absolute URL on its origin.
 */
export const resolveTbeAppHref = (
  app: TbeAppId,
  path: string,
  currentApp?: TbeAppId,
): string => {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return app === currentApp
    ? normalizedPath
    : `${getTbeAppOrigin(app)}${normalizedPath}`;
};

/** Apps and key pages learners can jump to by name; `suggested` ones show before typing. */
export const SITE_SEARCH_SHORTCUTS: readonly SiteSearchShortcut[] = [
  {
    id: "learn-dashboard",
    title: "My learning dashboard",
    description: "Your courses, sheets and progress in one place",
    app: "platform",
    path: "/learn",
    keywords: ["dashboard", "home", "my learning", "progress"],
    suggested: true,
  },
  {
    id: "dsayatra",
    title: "DSA Yatra",
    description: "Practise DSA with structured sheets and visualizers",
    app: "dsayatra",
    path: "/",
    keywords: ["dsa", "data structures", "algorithms", "leetcode", "coding"],
    suggested: true,
  },
  {
    id: "interview-prep",
    title: "Interview Prep",
    description: "Interview question sheets for every role",
    app: "platform",
    path: "/interview-prep",
    keywords: ["interview", "sheets", "questions"],
    suggested: true,
  },
  {
    id: "shiksha",
    title: "Shiksha courses",
    description: "Free and premium courses to learn tech",
    app: "platform",
    path: "/shiksha",
    keywords: ["courses", "learn", "shiksha"],
    suggested: true,
  },
  {
    id: "resources",
    title: "Resources",
    description: "Free roadmaps and guides",
    app: "resources",
    path: "/",
    keywords: ["guides", "roadmaps", "articles", "free resources"],
    suggested: true,
  },
  {
    id: "leaderboard",
    title: "Leaderboard",
    description: "See where you rank this week",
    app: "platform",
    path: "/leaderboard",
    keywords: ["rank", "ranking", "points", "champions"],
    suggested: true,
  },
  {
    id: "projects",
    title: "Projects",
    description: "Build real-world projects step by step",
    app: "platform",
    path: "/projects",
    keywords: ["projects", "build"],
  },
  {
    id: "quizzes",
    title: "Quizzes",
    description: "Test yourself on tech topics",
    app: "platform",
    path: "/quizzes",
    keywords: ["quiz", "test", "practice"],
  },
  {
    id: "webinars",
    title: "Webinars",
    description: "Live and recorded sessions",
    app: "platform",
    path: "/webinar",
    keywords: ["webinar", "events", "live", "sessions"],
  },
  {
    id: "topmate-sessions",
    title: "Topmate sessions",
    description: "Book 1:1 mentorship calls",
    app: "platform",
    path: "/topmate-sessions",
    keywords: ["mentorship", "mentor", "1:1", "call", "topmate"],
  },
  {
    id: "prep-yatra",
    title: "PrepYatra",
    description: "Plan and track your interview preparation",
    app: "prep-yatra",
    path: "/",
    keywords: ["interview prep", "tracker", "prep log"],
  },
  {
    id: "resume-yatra",
    title: "ResumeYatra",
    description: "Build and improve your resume",
    app: "resume-yatra",
    path: "/",
    keywords: ["resume", "cv", "ats"],
  },
  {
    id: "techyatra",
    title: "TechYatra",
    description: "Find your tech career path",
    app: "techyatra",
    path: "/",
    keywords: ["roadmap", "career path", "tech"],
  },
  {
    id: "oncampus",
    title: "OnCampus",
    description: "Campus placement prep: aptitude, DSA and core subjects",
    app: "oncampus",
    path: "/",
    keywords: ["placement", "campus", "aptitude", "core subjects"],
  },
];
