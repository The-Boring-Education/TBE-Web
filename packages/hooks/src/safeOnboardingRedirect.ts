// Keep in sync with TBE_VERCEL_PROJECT_SLUGS in apps/api/src/lib/utils/allowed-origins.ts
const TBE_VERCEL_PROJECT_SLUGS = [
  "tbe",
  "dsayatra",
  "prepyatra",
  "prep-yatra",
  "quizes",
  "techyatra",
  "onboarding",
  "resume-yatra",
  "resumeyatra",
  "oncampus",
  "admin",
  "platform",
  "resources",
  "contributor",
  "the-boring-education",
  "theboringeducation",
] as const;

const isTbeHostname = (hostname: string): boolean => {
  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "theboringeducation.com" ||
    hostname.endsWith(".theboringeducation.com")
  ) {
    return true;
  }

  if (!hostname.endsWith("-tbe.vercel.app")) {
    return false;
  }

  return TBE_VERCEL_PROJECT_SLUGS.some(
    (slug) =>
      hostname === `${slug}-tbe.vercel.app` || hostname.startsWith(`${slug}-`),
  );
};

/**
 * Returns the onboarding `redirect` target when it is a same-site path or a
 * URL on one of TBE's own apps, and `fallback` otherwise (other sites,
 * `javascript:`, `data:`, protocol-relative, control characters or malformed values).
 */
export const getSafeOnboardingRedirect = (
  raw: unknown,
  fallback = "/",
): string => {
  if (typeof raw !== "string") {
    return fallback;
  }

  const target = raw.trim();
  // Browsers drop tabs and newlines from URLs, so "/\t/evil.com" would become "//evil.com".

  if (
    !target ||
    target.includes("\\") ||
    /[\u0000-\u001F\u007F]/.test(target)
  ) {
    return fallback;
  }

  if (target.startsWith("/")) {
    return target.startsWith("//") ? fallback : target;
  }

  try {
    const url = new URL(target);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return fallback;
    }
    return isTbeHostname(url.hostname.toLowerCase()) ? target : fallback;
  } catch {
    return fallback;
  }
};
