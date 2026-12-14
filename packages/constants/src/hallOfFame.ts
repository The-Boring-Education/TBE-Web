import type { SuccessStoryStatus } from "@tbe/types";

/** Hall of Fame constants shared by the API, Platform and Admin (see docs/prd/hall-of-fame.md). */

export const SUCCESS_STORY_STATUSES = [
  "pending",
  "approved",
  "rejected",
] as const satisfies readonly SuccessStoryStatus[];

export const SUCCESS_STORY_LIMITS = {
  title: { min: 10, max: 100 },
  story: { min: 50, max: 2000 },
  link: { max: 500 },
  /** Stories one learner can have waiting for review at once. */
  pendingPerLearner: 3,
} as const;

/** How many of the newest approved stories the Hall of Fame shows. */
export const HALL_OF_FAME_STORY_LIMIT = 60;

/** How often (seconds) the Hall of Fame page re-renders, so newly approved stories appear. */
export const HALL_OF_FAME_REVALIDATE_SECONDS = 60;

/** TBE's GitHub organisation: Code Contributors are read from its public repositories. */
export const GITHUB_ORG = "The-Boring-Education";
export const GITHUB_ORG_URL = `https://github.com/${GITHUB_ORG}`;

/**
 * Automation and AI-agent accounts that aren't people, besides GitHub's Bot type and `[bot]`
 * logins (some, like Claude Code or Cursor's agent, are ordinary User accounts on GitHub).
 */
export const CODE_CONTRIBUTOR_DENY_LIST = [
  "actions-user",
  "allcontributors",
  "claude",
  "codecov",
  "coderabbitai",
  "copilot",
  "cursoragent",
  "deepsource-autofix",
  "dependabot",
  "dependabot-preview",
  "github-actions",
  "greenkeeper",
  "imgbot",
  "netlify",
  "renovate",
  "semantic-release-bot",
  "snyk-bot",
  "sourcery-ai",
  "turbobot-temp",
  "vercel",
] as const;

/** Code Contributors shown before "Show all" in Open Source Edu. */
export const CODE_CONTRIBUTORS_PREVIEW_COUNT = 20;

/** The TBE Contributor Program, linked from "Build TBE with us". */
export const CONTRIBUTOR_PROGRAM_URL =
  "https://contributors.theboringeducation.com";
