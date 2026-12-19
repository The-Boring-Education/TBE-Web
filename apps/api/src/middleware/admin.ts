import type { NextApiRequest, NextApiResponse } from "next";

import type { AccessTokenPayload } from "@/lib/auth/jwt";
import { extractBearerToken, verifyAccessToken } from "@/lib/auth/token";
import { apiStatusCodes } from "@/lib/constants";
import { isAdminEmail } from "@/lib/services/admin-cache";
import { sendAPIResponse } from "@/lib/utils";
import { matchesAdminSecret } from "@/middleware/adminSecret";

export interface AdminAuthenticatedUser {
  id: string;
  email: string;
  name?: string;
}

export interface AdminAuthenticatedRequest extends NextApiRequest {
  adminUser?: AdminAuthenticatedUser;
}

// Re-exported for existing importers; the implementation lives in the
// dependency-light "@/lib/auth/token" module so it can be shared freely.
export { extractBearerToken };

export const verifyAuthenticatedUser = (
  req: NextApiRequest,
): AccessTokenPayload | null => {
  const token = extractBearerToken(req);
  return token ? verifyAccessToken(token) : null;
};

const toAdminUser = (payload: AccessTokenPayload): AdminAuthenticatedUser => ({
  id: payload.sub,
  email: payload.email,
  name: payload.name,
});

export const verifyJwtAdmin = async (
  req: NextApiRequest,
): Promise<AdminAuthenticatedUser | null> => {
  const payload = verifyAuthenticatedUser(req);
  if (!payload || !(await isAdminEmail(payload.email))) return null;
  return toAdminUser(payload);
};

/**
 * Non-fatal admin check: machine `x-admin-secret` or an admin JWT. Use where
 * admin identity only unlocks extra behaviour (e.g. reading unpublished
 * content) rather than gating the whole route. Never responds.
 */
export const isAdminRequest = async (req: NextApiRequest): Promise<boolean> => {
  if (matchesAdminSecret(req)) return true;
  return Boolean(await verifyJwtAdmin(req));
};

/**
 * Ensures the request is from an authenticated admin user (JWT + RBAC).
 * Non-admin JWT returns 403; invalid/missing JWT returns 401.
 */
export const ensureAdminAccess = async (
  req: NextApiRequest,
  res: NextApiResponse,
): Promise<boolean> => {
  const payload = verifyAuthenticatedUser(req);
  if (!payload) {
    res.status(apiStatusCodes.UNAUTHORIZED).json(
      sendAPIResponse({
        status: false,
        message: "Authentication required",
      }),
    );
    return false;
  }

  if (!(await isAdminEmail(payload.email))) {
    res.status(apiStatusCodes.FORBIDDEN).json(
      sendAPIResponse({
        status: false,
        message: "Admin access required",
      }),
    );
    return false;
  }

  (req as AdminAuthenticatedRequest).adminUser = toAdminUser(payload);
  return true;
};

/**
 * Admin JWT (RBAC) or machine `x-admin-secret`. Use on ops-facing admin
 * routes that the admin panel hits with a user JWT and scripts hit with
 * `ADMIN_SECRET`. Secret is checked first so a seed script does not need
 * a short-lived access token.
 */
export const ensureAdminAccessOrSecret = async (
  req: NextApiRequest,
  res: NextApiResponse,
): Promise<boolean> => {
  if (matchesAdminSecret(req)) {
    return true;
  }
  return ensureAdminAccess(req, res);
};

export const withVerifiedAdminAuth = (
  handler: (req: NextApiRequest, res: NextApiResponse) => Promise<void> | void,
): ((req: NextApiRequest, res: NextApiResponse) => Promise<void>) => {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    const authorized = await ensureAdminAccess(req, res);
    if (!authorized) return;
    return handler(req, res);
  };
};

export const withVerifiedAdminAuthOrSecret = (
  handler: (req: NextApiRequest, res: NextApiResponse) => Promise<void> | void,
): ((req: NextApiRequest, res: NextApiResponse) => Promise<void>) => {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    const authorized = await ensureAdminAccessOrSecret(req, res);
    if (!authorized) return;
    return handler(req, res);
  };
};

const normalizeStringVal = (val: unknown): string | undefined => {
  if (typeof val === "string") {
    return val.trim();
  }
  if (Array.isArray(val)) {
    const first = val[0];
    return typeof first === "string" ? first.trim() : undefined;
  }
  return undefined;
};

export const withUserAuth = (
  handler: (req: NextApiRequest, res: NextApiResponse) => Promise<void> | void,
  options?: { ownerRequired?: boolean; allowUnauthenticated?: boolean },
): ((req: NextApiRequest, res: NextApiResponse) => Promise<void>) => {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    const payload = verifyAuthenticatedUser(req);
    if (!payload) {
      if (options?.allowUnauthenticated) {
        return handler(req, res);
      }
      return res.status(apiStatusCodes.UNAUTHORIZED).json(
        sendAPIResponse({
          status: false,
          message: "Authentication required",
        }),
      );
    }

    if (options?.ownerRequired) {
      // A route may read userId from either place, so both must belong to the caller.
      const userIds = [
        normalizeStringVal(req.query.userId),
        normalizeStringVal(req.body?.userId),
      ].filter((id): id is string => Boolean(id));
      const emails = [
        normalizeStringVal(req.query.email),
        normalizeStringVal(req.body?.email),
      ].filter((email): email is string => Boolean(email));

      const userIsAdmin = await isAdminEmail(payload.email);

      if (!userIsAdmin) {
        if (userIds.some((userId) => payload.sub !== userId)) {
          return res.status(apiStatusCodes.FORBIDDEN).json(
            sendAPIResponse({
              status: false,
              message: "Access denied: Cannot access another user's resource",
            }),
          );
        }
        const normalizedPayloadEmail = payload.email.trim().toLowerCase();
        if (
          emails.some(
            (email) => email.trim().toLowerCase() !== normalizedPayloadEmail,
          )
        ) {
          return res.status(apiStatusCodes.FORBIDDEN).json(
            sendAPIResponse({
              status: false,
              message: "Access denied: Cannot access another user's resource",
            }),
          );
        }
      }
    }

    (req as any).user = payload;
    return handler(req, res);
  };
};

/** True when the caller verified by `withUserAuth` is `userId` or an admin. */
export const isOwnerOrAdmin = async (
  req: NextApiRequest,
  userId: string,
): Promise<boolean> => {
  const caller = (req as { user?: AccessTokenPayload }).user;
  if (!caller) return false;
  return caller.sub === userId || (await isAdminEmail(caller.email));
};
