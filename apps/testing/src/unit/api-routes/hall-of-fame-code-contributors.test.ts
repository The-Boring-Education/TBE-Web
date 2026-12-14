import type { NextApiRequest, NextApiResponse } from "next";
import { createMocks } from "node-mocks-http";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGetCodeContributors = vi.fn();

vi.mock("../../../../api/src/middleware/requestLogger", () => ({
  withApiHandler: (fn: unknown) => fn,
}));

vi.mock("../../../../api/src/lib/services/codeContributors", () => ({
  getCodeContributors: () => mockGetCodeContributors(),
}));

import handler from "../../../../api/src/pages/api/v1/hall-of-fame/code-contributors";

const call = async (method: "GET" | "POST" = "GET") => {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method,
  });
  await handler(req, res);
  return res;
};

describe("/api/v1/hall-of-fame/code-contributors", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("lets the CDN keep the list for a day (and a day stale) while browsers revalidate", async () => {
    const data = {
      contributors: [
        {
          login: "imsks",
          avatarUrl: "https://avatars.githubusercontent.com/u/1",
          profileUrl: "https://github.com/imsks",
          contributions: 1440,
        },
      ],
      repositoryCount: 13,
      refreshedAt: "2026-12-06T07:48:18.892Z",
    };
    mockGetCodeContributors.mockResolvedValue({ data });

    const res = await call();
    expect(res._getStatusCode()).toBe(200);
    expect(res._getJSONData()).toMatchObject({ status: true, data });
    expect(res._getHeaders()).toMatchObject({
      "vercel-cdn-cache-control": "max-age=86400, stale-while-revalidate=86400",
      "cache-control": "public, max-age=0, must-revalidate",
    });
  });

  it("never caches an error (there was no good list yet)", async () => {
    mockGetCodeContributors.mockResolvedValue({
      error: "Couldn't load Code Contributors from GitHub",
    });
    const res = await call();
    expect(res._getStatusCode()).toBe(500);
    expect(res._getHeaders()["cache-control"]).toBe("no-store");
    expect(res._getHeaders()).not.toHaveProperty("vercel-cdn-cache-control");
  });

  it("answers 405 for other methods", async () => {
    expect((await call("POST"))._getStatusCode()).toBe(405);
    expect(mockGetCodeContributors).not.toHaveBeenCalled();
  });
});
