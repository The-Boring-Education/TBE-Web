import { APP_CONFIGS, envConfig, hasAccessRecords } from "@tbe/constants";

/** Local dev ports from each app’s `package.json` (`next dev -p`). */
const DEV_APP_ORIGIN: Record<string, string> = {
  DSA_YATRA: "http://localhost:3005",
  PREPYATRA: "http://localhost:3001",
  ONCAMPUS: "http://localhost:3007",
};

const PROD_APP_ORIGIN: Record<string, string> = {
  DSA_YATRA: APP_CONFIGS.dsayatra.domain,
  PREPYATRA: APP_CONFIGS["prep-yatra"].domain,
  ONCAMPUS: "https://oncampus.theboringeducation.com",
};

const stripTrailingSlash = (value: string): string => value.replace(/\/$/, "");

const parseAllowedAbsoluteContinueUrl = (raw: string): URL | null => {
  try {
    const u = new URL(raw);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (
      u.hostname === "localhost" ||
      u.hostname === "theboringeducation.com" ||
      u.hostname.endsWith(".theboringeducation.com")
    ) {
      return u;
    }
    return null;
  } catch {
    return null;
  }
};

/** Relative in-app path only — blocks protocol-relative URLs (`//host/...`) and backslashes. */
const sanitizeRelativeNextPath = (
  path: string | undefined,
  fallback: string,
): string => {
  if (typeof path !== "string" || !path.startsWith("/")) {
    return fallback;
  }
  if (path.startsWith("//") || path.includes("\\")) {
    return fallback;
  }
  return path;
};

const getPlatformOrigin = (): string => {
  const fromEnv = envConfig.PLATFORM_URL?.replace(/\/$/, "") ?? "";
  if (fromEnv) return fromEnv;
  if (process.env.NODE_ENV !== "production") return "http://localhost:3000";
  return "";
};

const getSubscriptionAppOrigin = (productType: string): string => {
  const envMap: Record<string, string | undefined> = {
    DSA_YATRA: process.env.NEXT_PUBLIC_DSAYATRA_APP_URL,
    PREPYATRA: process.env.NEXT_PUBLIC_PREPYATRA_APP_URL,
    ONCAMPUS: process.env.NEXT_PUBLIC_ONCAMPUS_APP_URL,
  };
  const fromEnv = envMap[productType]?.replace(/\/$/, "");
  if (fromEnv) return fromEnv;

  if (process.env.NODE_ENV !== "production") {
    return DEV_APP_ORIGIN[productType] ?? getPlatformOrigin();
  }

  return PROD_APP_ORIGIN[productType] ?? getPlatformOrigin();
};

export type ResolvePaymentSuccessContinueHrefParams = {
  nextQuery: string | undefined;
  productType: string | undefined;
  /** Platform-only success target when `next` is missing or invalid (e.g. `/user/dashboard`). */
  platformFallbackPath: string;
};

/**
 * After payment on Platform, the `next` query is often a relative path such as `/dashboard`.
 * That path is correct for product apps but resolves on the Platform origin when used in a
 * `<Link>` on `/payment/status`. For subscription products, prepend the product app origin.
 * If `next` is already an absolute URL to an allowed host, it is preserved.
 */
export const resolvePaymentSuccessContinueHref = ({
  nextQuery,
  productType,
  platformFallbackPath,
}: ResolvePaymentSuccessContinueHrefParams): string => {
  if (typeof nextQuery === "string" && /^https?:\/\//i.test(nextQuery)) {
    const parsed = parseAllowedAbsoluteContinueUrl(nextQuery.trim());
    if (parsed) {
      return `${parsed.origin}${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
  }

  let path = sanitizeRelativeNextPath(nextQuery, "/dashboard");

  // Checkout used to default missing `next` to the platform path `/user/dashboard`; product apps use `/dashboard`.
  if (hasAccessRecords(productType) && path === "/user/dashboard") {
    path = "/dashboard";
  }

  if (productType && hasAccessRecords(productType)) {
    const origin = stripTrailingSlash(getSubscriptionAppOrigin(productType));
    return `${origin}${path}`;
  }

  return sanitizeRelativeNextPath(nextQuery, platformFallbackPath);
};
