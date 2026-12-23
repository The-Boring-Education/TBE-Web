import jwt from "jsonwebtoken";
import type { NextApiRequest, NextApiResponse } from "next";
import { createMocks } from "node-mocks-http";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockExchangeCodeForTokens, mockFetchGoogleUserInfo, mockLogger } =
  vi.hoisted(() => ({
    mockExchangeCodeForTokens: vi.fn(),
    mockFetchGoogleUserInfo: vi.fn(),
    mockLogger: {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      debug: vi.fn(),
    },
  }));

vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  exchangeCodeForTokens: (...args: unknown[]) =>
    mockExchangeCodeForTokens(...args),
  fetchGoogleUserInfo: (...args: unknown[]) => mockFetchGoogleUserInfo(...args),
}));

vi.mock("@/lib/database", () => ({
  createUserInDB: vi.fn(),
  getUserByEmailFromDB: vi.fn(),
}));

vi.mock("@/lib/utils", () => ({
  sendAPIResponse: (payload: unknown) => payload,
}));

vi.mock("@/lib/utils/logger", () => ({ logger: mockLogger }));

vi.mock("@/middleware/api", () => ({ connectDB: vi.fn() }));

import { signOAuthState } from "@/lib/auth";

import handler from "../../../../api/src/pages/api/v1/auth/callback/google";

const REDIRECT_URI = "http://localhost:3000/auth/callback";

const callCallback = async (state: string) => {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method: "GET",
    query: { code: "google-code", state },
  });
  await handler(req, res);
  return res;
};

describe("Google OAuth callback API route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.stubEnv("AUTH_JWT_SECRET", "test-secret");
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("sends the learner back to their app with state_expired when the state is older than 10 minutes", async () => {
    const state = signOAuthState(REDIRECT_URI, "google");
    vi.advanceTimersByTime(11 * 60 * 1000);

    const res = await callCallback(state);

    expect(res._getStatusCode()).toBe(302);
    const redirect = new URL(res._getRedirectUrl());
    expect(`${redirect.origin}${redirect.pathname}`).toBe(REDIRECT_URI);
    expect(redirect.searchParams.get("error")).toBe("state_expired");
    expect(mockExchangeCodeForTokens).not.toHaveBeenCalled();
    expect(mockLogger.error).not.toHaveBeenCalled();
    expect(mockLogger.warn).toHaveBeenCalled();
  });

  it("falls back to the default error URL when the state is signed with another secret", async () => {
    const state = jwt.sign(
      { redirect_uri: REDIRECT_URI, provider: "google", type: "oauth_state" },
      "someone-elses-secret",
      { expiresIn: "10m" },
    );

    const res = await callCallback(state);

    expect(res._getStatusCode()).toBe(302);
    const redirect = new URL(res._getRedirectUrl());
    expect(redirect.hostname).toBe("theboringeducation.com");
    expect(redirect.searchParams.get("error")).toBe("invalid_state");
    expect(mockExchangeCodeForTokens).not.toHaveBeenCalled();
  });
});
