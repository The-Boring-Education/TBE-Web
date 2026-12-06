/**
 * Code Contributors: everyone whose work was merged into TBE's public GitHub repositories.
 * Contributors are merged by GitHub account across repositories, bots are left out, and the list
 * is ranked by contributions. Each server instance refreshes it at most once a day, concurrent
 * callers share one refresh, and a failed refresh keeps serving the last good list. Private
 * repositories (including every cohort assignment repository) are never read.
 */
import { CODE_CONTRIBUTOR_DENY_LIST, GITHUB_ORG } from "@tbe/constants";
import type { CodeContributor, CodeContributorsResponse } from "@tbe/types";

import { envConfig } from "@/lib/constants";
import { logger } from "@/lib/utils/logger";

const GITHUB_API = "https://api.github.com";
const DAY_MS = 24 * 60 * 60 * 1000;
const PER_PAGE = 100;
// A guard against a runaway Link chain; 10 pages is 1,000 repositories or contributors.
const MAX_PAGES = 10;
const REQUEST_TIMEOUT_MS = 10_000;

interface GitHubRepository {
  name: string;
  fork: boolean;
  private?: boolean;
}

interface GitHubContributor {
  id: number;
  login: string;
  avatar_url: string;
  html_url: string;
  contributions: number;
  type?: string;
}

export type CodeContributorsResult =
  | { data: CodeContributorsResponse; error?: undefined }
  | { data?: undefined; error: string };

export interface CodeContributorsSourceOptions {
  fetchImpl?: typeof fetch;
  token?: string;
  org?: string;
  ttlMs?: number;
  now?: () => number;
}

const DENIED = new Set<string>(CODE_CONTRIBUTOR_DENY_LIST);

export const isBotAccount = ({
  login,
  type,
}: Pick<GitHubContributor, "login" | "type">) =>
  type === "Bot" || /\[bot\]$/i.test(login) || DENIED.has(login.toLowerCase());

const nextPageUrl = (link: string | null) =>
  link
    ?.split(",")
    .map((part) => part.match(/<([^>]+)>;\s*rel="next"/)?.[1])
    .find(Boolean) ?? null;

const fetchAllPages = async <T>(
  url: string,
  fetchImpl: typeof fetch,
  token?: string,
): Promise<T[]> => {
  const items: T[] = [];
  let next: string | null = url;
  for (let page = 0; next && page < MAX_PAGES; page += 1) {
    const response = await fetchImpl(next, {
      headers: {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "tbe-hall-of-fame",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    // An empty repository has no contributors to list.
    if (response.status === 204) break;
    if (!response.ok) {
      throw new Error(`GitHub answered ${response.status} for ${next}`);
    }
    items.push(...((await response.json()) as T[]));
    next = nextPageUrl(response.headers.get("link"));
  }
  return items;
};

/** Reads GitHub once: every public, non-fork repository's contributors, merged and ranked. */
export const loadCodeContributors = async ({
  fetchImpl = fetch,
  token,
  org = GITHUB_ORG,
  now = Date.now,
}: Omit<
  CodeContributorsSourceOptions,
  "ttlMs"
> = {}): Promise<CodeContributorsResponse> => {
  const repositories = (
    await fetchAllPages<GitHubRepository>(
      `${GITHUB_API}/orgs/${encodeURIComponent(org)}/repos?type=public&per_page=${PER_PAGE}`,
      fetchImpl,
      token,
    )
  ).filter((repository) => !repository.fork && !repository.private);

  const perRepository = await Promise.all(
    repositories.map((repository) =>
      fetchAllPages<GitHubContributor>(
        `${GITHUB_API}/repos/${encodeURIComponent(org)}/${encodeURIComponent(repository.name)}/contributors?per_page=${PER_PAGE}`,
        fetchImpl,
        token,
      ),
    ),
  );

  const byAccount = new Map<number, CodeContributor>();
  for (const contributor of perRepository.flat()) {
    if (isBotAccount(contributor)) continue;
    const merged = byAccount.get(contributor.id);
    byAccount.set(contributor.id, {
      login: contributor.login,
      avatarUrl: contributor.avatar_url,
      profileUrl: contributor.html_url,
      contributions: (merged?.contributions ?? 0) + contributor.contributions,
    });
  }

  const contributors = Array.from(byAccount.values()).sort(
    (a, b) =>
      b.contributions - a.contributions ||
      a.login.localeCompare(b.login, "en", { sensitivity: "base" }),
  );
  return {
    contributors,
    repositoryCount: repositories.length,
    refreshedAt: new Date(now()).toISOString(),
  };
};

/** A cached source of Code Contributors for one server instance. */
export const createCodeContributorsSource = ({
  ttlMs = DAY_MS,
  now = Date.now,
  ...options
}: CodeContributorsSourceOptions = {}) => {
  let good: { value: CodeContributorsResponse; at: number } | null = null;
  let inFlight: Promise<CodeContributorsResponse> | null = null;

  const refresh = () => {
    inFlight ??= loadCodeContributors({ ...options, now })
      .then((value) => {
        good = { value, at: now() };
        return value;
      })
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
  };

  return async (): Promise<CodeContributorsResult> => {
    if (good && now() - good.at < ttlMs) return { data: good.value };
    try {
      return { data: await refresh() };
    } catch (error) {
      logger.warn("Code Contributors refresh failed", {
        error: (error as Error)?.message,
        servingLastGoodList: Boolean(good),
      });
      return good
        ? { data: good.value }
        : { error: "Couldn't load Code Contributors from GitHub" };
    }
  };
};

/** This instance's Code Contributors, refreshed at most once a day. */
export const getCodeContributors = createCodeContributorsSource({
  token: envConfig.GITHUB_API_TOKEN || undefined,
});
