import type { NextApiRequest } from "next";

import { type AccessTokenPayload, verifyToken } from "./jwt";

const AUTH_COOKIE_KEY = "tbe_access_token";

/**
 * Extracts the access token from a request, accepting both the
 * `Authorization: Bearer` header and the `tbe_access_token` cookie set by
 * @tbe/auth. Kept dependency-free so it can be shared by any middleware
 * without pulling in the admin/database layers.
 */
export const extractBearerToken = (req: NextApiRequest): string | null => {
  const rawHeader = req.headers.authorization;
  const authHeader = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }

  const cookieHeader = req.headers.cookie || "";
  const match = cookieHeader.match(
    new RegExp(`(?:^|; )${AUTH_COOKIE_KEY}=([^;]+)`),
  );
  return match?.[1] ?? null;
};

/**
 * Verifies a user access token. Refresh tokens, auth codes and OAuth state are
 * signed with the same secret, so the `type` check is what stops them being
 * replayed as a login. Returns null for anything that is not a valid access token.
 */
export const verifyAccessToken = (token: string): AccessTokenPayload | null => {
  try {
    const payload = verifyToken<AccessTokenPayload>(token);
    return payload.type === "access" &&
      typeof payload.sub === "string" &&
      payload.sub
      ? payload
      : null;
  } catch {
    return null;
  }
};
