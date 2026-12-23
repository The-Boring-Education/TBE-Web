import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  isAllowedTbeHostname,
  isAllowedTbeUrl,
} from "../../../../api/src/lib/utils/allowed-origins";

describe("allowed TBE origins", () => {
  beforeEach(() => {
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "tbe-api-dev.vercel.app");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe("local and production hosts", () => {
    it("allows localhost and loopback", () => {
      expect(isAllowedTbeHostname("localhost")).toBe(true);
      expect(isAllowedTbeHostname("127.0.0.1")).toBe(true);
    });

    it("allows TBE production domains", () => {
      expect(isAllowedTbeHostname("theboringeducation.com")).toBe(true);
      expect(isAllowedTbeHostname("dsayatra.theboringeducation.com")).toBe(
        true,
      );
    });
  });

  describe("Vercel preview hosts", () => {
    it("allows dsayatra development preview used by Dev env", () => {
      expect(
        isAllowedTbeHostname("dsayatra-git-development-tbe.vercel.app"),
      ).toBe(true);
    });

    it("allows other known TBE app previews and tbe- prefixed API previews", () => {
      expect(
        isAllowedTbeHostname("prepyatra-git-development-tbe.vercel.app"),
      ).toBe(true);
      expect(
        isAllowedTbeHostname("tbe-dev-git-development-tbe.vercel.app"),
      ).toBe(true);
      expect(isAllowedTbeHostname("dsayatra-tbe.vercel.app")).toBe(true);
    });

    it("allows the platform feat/leaderboard preview host that was rejected", () => {
      expect(
        isAllowedTbeHostname("platform-git-feat-leaderboard-tbe.vercel.app"),
      ).toBe(true);
    });

    it("allows the contributor app preview host", () => {
      expect(
        isAllowedTbeHostname("contributor-git-development-tbe.vercel.app"),
      ).toBe(true);
    });

    it("rejects attacker-controlled Vercel hosts", () => {
      expect(isAllowedTbeHostname("evil-tbe.vercel.app")).toBe(false);
      expect(isAllowedTbeHostname("dsayatra.vercel.app")).toBe(false);
      expect(isAllowedTbeHostname("tbe-evil.vercel.app")).toBe(false);
    });
  });

  describe("full URL checks", () => {
    it("allows the Dev env OAuth redirect_uri that was failing", () => {
      expect(
        isAllowedTbeUrl(
          "https://dsayatra-git-development-tbe.vercel.app/auth/callback?returnTo=%2Fpricing",
        ),
      ).toBe(true);
    });

    it("allows the platform preview OAuth redirect_uri from the bug report", () => {
      expect(
        isAllowedTbeUrl(
          "https://platform-git-feat-leaderboard-tbe.vercel.app/auth/callback?returnTo=%2F",
        ),
      ).toBe(true);
    });

    it("rejects unknown origins", () => {
      expect(isAllowedTbeUrl("https://malicious.example.com/callback")).toBe(
        false,
      );
    });

    it("rejects non-http(s) URLs", () => {
      expect(isAllowedTbeUrl("javascript:alert(1)")).toBe(false);
      expect(
        isAllowedTbeUrl("ftp://platform-git-x-tbe.vercel.app/callback"),
      ).toBe(false);
    });

    it("returns false for invalid URLs", () => {
      expect(isAllowedTbeUrl("not-a-url")).toBe(false);
    });
  });

  describe.each([
    ["the production API", "api.theboringeducation.com"],
    ["an API without a Vercel production URL", undefined],
  ])("on %s", (_label, ownUrl) => {
    beforeEach(() => {
      vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", ownUrl);
    });

    it("rejects TBE Vercel preview hosts", () => {
      expect(
        isAllowedTbeHostname("dsayatra-git-development-tbe.vercel.app"),
      ).toBe(false);
      expect(
        isAllowedTbeHostname("platform-git-feat-leaderboard-tbe.vercel.app"),
      ).toBe(false);
      expect(
        isAllowedTbeUrl("https://dsayatra-x-tbe.vercel.app/callback"),
      ).toBe(false);
    });

    it("still allows localhost and TBE production domains", () => {
      expect(isAllowedTbeHostname("localhost")).toBe(true);
      expect(isAllowedTbeHostname("theboringeducation.com")).toBe(true);
      expect(isAllowedTbeHostname("dsayatra.theboringeducation.com")).toBe(
        true,
      );
    });
  });
});
