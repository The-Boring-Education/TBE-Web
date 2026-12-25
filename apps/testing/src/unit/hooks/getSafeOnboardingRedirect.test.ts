import { getSafeOnboardingRedirect } from "@tbe/hooks/safeOnboardingRedirect";
import { describe, expect, it } from "vitest";

describe("getSafeOnboardingRedirect", () => {
  it.each([
    "/dashboard",
    "https://prepyatra.theboringeducation.com/x?y=1",
    "https://theboringeducation.com/",
    "http://localhost:3005/sheets",
    "https://prepyatra-git-feat-x-tbe.vercel.app/",
  ])("keeps %s", (target) => {
    expect(getSafeOnboardingRedirect(target)).toBe(target);
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/\n/evil.example",
    "/\r/evil.example",
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "https://evil-tbe.vercel.app",
    "https://theboringeducation.com.evil.example",
    "not a url",
    "",
    null,
    undefined,
  ])("falls back to / for %s", (target) => {
    expect(getSafeOnboardingRedirect(target)).toBe("/");
  });
});
