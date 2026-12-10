/**
 * @vitest-environment node
 *
 * Code Contributors (unit, GitHub mocked): merged across repositories, forks skipped, bots
 * dropped, ranked, paginated, cached for a day with one shared refresh, and the last good list
 * kept when a refresh fails.
 */
import {
  createCodeContributorsSource,
  loadCodeContributors,
} from "@api/lib/services/codeContributors";
import { describe, expect, it, vi } from "vitest";

const API = "https://api.github.com";
const ORG = "The-Boring-Education";
const REPOS = `${API}/orgs/${ORG}/repos?type=public&per_page=100`;
const contributorsOf = (repo: string) =>
  `${API}/repos/${ORG}/${repo}/contributors?per_page=100`;

interface FakeResponse {
  status?: number;
  body?: unknown;
  next?: string;
}

const person = (id: number, login: string, contributions: number) => ({
  id,
  login,
  avatar_url: `https://avatars.githubusercontent.com/u/${id}`,
  html_url: `https://github.com/${login}`,
  contributions,
  type: "User",
});

/** A fake GitHub: each URL answers with the next of its responses (or keeps the last). */
const fakeGitHub = (routes: Record<string, FakeResponse | FakeResponse[]>) => {
  const served: Record<string, number> = {};
  const fetchImpl = vi.fn(async (input: unknown) => {
    const url = String(input);
    const answers = [routes[url] ?? { status: 404, body: {} }].flat();
    const index = Math.min(served[url] ?? 0, answers.length - 1);
    served[url] = (served[url] ?? 0) + 1;
    const { status = 200, body = [], next } = answers[index];
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => body,
      headers: {
        get: (name: string) =>
          name.toLowerCase() === "link" && next
            ? `<${next}>; rel="next", <${REPOS}>; rel="first"`
            : null,
      },
    };
  });
  return {
    fetchImpl: fetchImpl as unknown as typeof fetch,
    urls: () => fetchImpl.mock.calls.map(([url]) => String(url)),
  };
};

const TWO_REPOS = {
  [REPOS]: {
    body: [
      { name: "TBE-Web", fork: false },
      { name: "Prep-Yatra", fork: false },
      { name: "forked-lib", fork: true },
    ],
  },
  [contributorsOf("TBE-Web")]: {
    body: [person(1, "imsks", 100), person(2, "asha", 10)],
  },
  [contributorsOf("Prep-Yatra")]: {
    body: [person(2, "asha", 15), person(3, "Zed", 5)],
  },
};

describe("Code Contributors", () => {
  it("merges each account across public repositories, skipping forks", async () => {
    const github = fakeGitHub(TWO_REPOS);
    const result = await loadCodeContributors({
      fetchImpl: github.fetchImpl,
      now: () => Date.UTC(2026, 11, 6),
    });

    expect(result).toEqual({
      contributors: [
        {
          login: "imsks",
          avatarUrl: "https://avatars.githubusercontent.com/u/1",
          profileUrl: "https://github.com/imsks",
          contributions: 100,
        },
        expect.objectContaining({ login: "asha", contributions: 25 }),
        expect.objectContaining({ login: "Zed", contributions: 5 }),
      ],
      repositoryCount: 2,
      refreshedAt: "2026-12-06T00:00:00.000Z",
    });
    expect(github.urls()).not.toContain(contributorsOf("forked-lib"));
  });

  it("leaves out bots: the Bot type, [bot] logins and the deny-list", async () => {
    const github = fakeGitHub({
      [REPOS]: { body: [{ name: "TBE-Web", fork: false }] },
      [contributorsOf("TBE-Web")]: {
        body: [
          person(1, "imsks", 50),
          { ...person(2, "Copilot", 40), type: "Bot" },
          person(3, "dependabot[bot]", 30),
          person(4, "Claude", 20),
          person(5, "github-actions", 10),
        ],
      },
    });
    const { contributors } = await loadCodeContributors({
      fetchImpl: github.fetchImpl,
    });
    expect(contributors.map((c) => c.login)).toEqual(["imsks"]);
  });

  it("ranks by contributions, then login regardless of case", async () => {
    const github = fakeGitHub({
      [REPOS]: { body: [{ name: "TBE-Web", fork: false }] },
      [contributorsOf("TBE-Web")]: {
        body: [
          person(1, "zara", 3),
          person(2, "Bharat", 7),
          person(3, "aditi", 3),
          person(4, "Chetan", 3),
        ],
      },
    });
    const { contributors } = await loadCodeContributors({
      fetchImpl: github.fetchImpl,
    });
    expect(contributors.map((c) => c.login)).toEqual([
      "Bharat",
      "aditi",
      "Chetan",
      "zara",
    ]);
  });

  it("follows pagination and copes with empty repositories", async () => {
    const reposPage2 = `${REPOS}&page=2`;
    const webPage2 = `${contributorsOf("TBE-Web")}&page=2`;
    const github = fakeGitHub({
      [REPOS]: { body: [{ name: "TBE-Web", fork: false }], next: reposPage2 },
      [reposPage2]: { body: [{ name: "empty-repo", fork: false }] },
      [contributorsOf("TBE-Web")]: {
        body: [person(1, "imsks", 9)],
        next: webPage2,
      },
      [webPage2]: { body: [person(2, "asha", 4)] },
      [contributorsOf("empty-repo")]: { status: 204 },
    });
    const result = await loadCodeContributors({ fetchImpl: github.fetchImpl });
    expect(result.repositoryCount).toBe(2);
    expect(result.contributors.map((c) => c.login)).toEqual(["imsks", "asha"]);
  });

  it("uses the GitHub token only when one is set", async () => {
    const headersOf = async (token?: string) => {
      const fetchImpl = vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => [],
        headers: { get: () => null },
      }));
      await loadCodeContributors({
        fetchImpl: fetchImpl as unknown as typeof fetch,
        token,
      });
      const [, init] = fetchImpl.mock.calls[0] as unknown as [
        string,
        { headers: Record<string, string> },
      ];
      return init.headers;
    };
    expect(await headersOf("ghp_test")).toHaveProperty(
      "Authorization",
      "Bearer ghp_test",
    );
    expect(await headersOf()).not.toHaveProperty("Authorization");
  });

  it("refreshes at most once a day, sharing one refresh between concurrent callers", async () => {
    let clock = 0;
    const github = fakeGitHub(TWO_REPOS);
    const getContributors = createCodeContributorsSource({
      fetchImpl: github.fetchImpl,
      now: () => clock,
    });
    const reposRequests = () =>
      github.urls().filter((url) => url === REPOS).length;

    const [first, second] = await Promise.all([
      getContributors(),
      getContributors(),
    ]);
    expect(first.data?.contributors).toHaveLength(3);
    expect(second.data).toBe(first.data);
    expect(reposRequests()).toBe(1);

    clock = 23 * 60 * 60 * 1000;
    await getContributors();
    expect(reposRequests()).toBe(1);

    clock = 25 * 60 * 60 * 1000;
    await getContributors();
    expect(reposRequests()).toBe(2);
  });

  it("keeps serving the last good list when a refresh fails, and errors only without one", async () => {
    let clock = 0;
    const github = fakeGitHub({
      ...TWO_REPOS,
      [REPOS]: [TWO_REPOS[REPOS], { status: 503 }],
    });
    const getContributors = createCodeContributorsSource({
      fetchImpl: github.fetchImpl,
      now: () => clock,
    });
    const good = await getContributors();
    clock = 2 * 24 * 60 * 60 * 1000;
    expect(await getContributors()).toEqual({ data: good.data });

    const down = fakeGitHub({ [REPOS]: { status: 403 } });
    const neverLoaded = createCodeContributorsSource({
      fetchImpl: down.fetchImpl,
    });
    expect(await neverLoaded()).toEqual({
      error: "Couldn't load Code Contributors from GitHub",
    });
  });
});
