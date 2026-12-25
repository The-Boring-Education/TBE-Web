/**
 * Shared origin allowlist for OAuth redirect_uri, CORS, and Edge middleware.
 *
 * TBE Vercel previews use `{project}-git-{branch}-tbe.vercel.app` (the trailing
 * `-tbe` is the team slug). We require a known project slug so a hobby project
 * like `evil-tbe.vercel.app` cannot be used as an OAuth redirect target.
 *
 * Previews are trusted only on an API whose own Vercel production URL
 * (`VERCEL_PROJECT_PRODUCTION_URL`) is a `*.vercel.app` host, i.e. the dev API
 * (tbe-api-dev.vercel.app) that previews sign in through. An API served from
 * theboringeducation.com, or one without the variable (local), trusts only
 * localhost and theboringeducation.com.
 */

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

const isLocalhost = (hostname: string): boolean =>
  hostname === "localhost" || hostname === "127.0.0.1";

const isTbeProductionHost = (hostname: string): boolean =>
  hostname === "theboringeducation.com" ||
  hostname.endsWith(".theboringeducation.com");

const isTbeVercelPreviewHost = (hostname: string): boolean => {
  if (!hostname.endsWith("-tbe.vercel.app")) {
    return false;
  }

  return TBE_VERCEL_PROJECT_SLUGS.some(
    (slug) =>
      hostname === `${slug}-tbe.vercel.app` || hostname.startsWith(`${slug}-`),
  );
};

const arePreviewsTrusted = (): boolean => {
  const ownUrl =
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim().toLowerCase();
  if (!ownUrl) {
    return false;
  }

  const ownHost = ownUrl.replace(/^https?:\/\//, "").split("/")[0] ?? "";
  return ownHost.endsWith(".vercel.app");
};

export const isAllowedTbeHostname = (hostname: string): boolean =>
  isLocalhost(hostname) ||
  isTbeProductionHost(hostname) ||
  (arePreviewsTrusted() && isTbeVercelPreviewHost(hostname));

export const isAllowedTbeUrl = (url: string): boolean => {
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      return false;
    }
    return isAllowedTbeHostname(parsedUrl.hostname);
  } catch {
    return false;
  }
};
