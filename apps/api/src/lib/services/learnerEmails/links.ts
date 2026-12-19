import crypto from "crypto";

import {
  envConfig,
  LEARNER_EMAIL_DEFAULT_PLATFORM_URL,
  LEARNER_EMAIL_TOKEN_SCOPES,
} from "@/lib/constants";
import type {
  LearnerEmailLinks,
  LearnerEmailPreferenceKey,
  LearnerEmailTokenScope,
} from "@/lib/interfaces";

const TOKEN_PURPOSE = "learner-emails";

const tokenKey = () =>
  crypto
    .createHmac("sha256", envConfig.NEXTAUTH_SECRET || "")
    .update(TOKEN_PURPOSE)
    .digest();

const signature = (userId: string, scope: LearnerEmailTokenScope) =>
  crypto
    .createHmac("sha256", tokenKey())
    .update(`${userId}:${scope}`)
    .digest("base64url");

const isTokenScope = (value: unknown): value is LearnerEmailTokenScope =>
  typeof value === "string" &&
  (LEARNER_EMAIL_TOKEN_SCOPES as string[]).includes(value);

/** Non-expiring token that can only do one thing (its scope) for one learner. */
export const signLearnerEmailToken = (
  userId: string,
  scope: LearnerEmailTokenScope,
) =>
  `${Buffer.from(userId).toString("base64url")}.${scope}.${signature(userId, scope)}`;

export const verifyLearnerEmailToken = (
  token: unknown,
): { userId: string; scope: LearnerEmailTokenScope } | null => {
  if (typeof token !== "string" || !envConfig.NEXTAUTH_SECRET) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [encoded, scope, sig] = parts;
  if (!encoded || !sig || !isTokenScope(scope)) return null;
  const userId = Buffer.from(encoded, "base64url").toString("utf8");
  const expected = Buffer.from(signature(userId, scope));
  const given = Buffer.from(sig);
  if (expected.length !== given.length) return null;
  return crypto.timingSafeEqual(expected, given) ? { userId, scope } : null;
};

/** API_URL is configured both with and without the /api/v1 suffix across environments. */
export const learnerEmailApiOrigin = () =>
  envConfig.API_URL.replace(/\/$/, "").replace(/\/api\/v1$/, "");

export const learnerEmailPlatformUrl = (path: string) =>
  `${(envConfig.PLATFORM_URL || LEARNER_EMAIL_DEFAULT_PLATFORM_URL).replace(/\/$/, "")}${path}`;

export const learnerEmailUnsubscribeUrl = (
  userId: string,
  scope: LearnerEmailPreferenceKey | "all",
) =>
  `${learnerEmailApiOrigin()}/api/v1/learner-emails/unsubscribe?token=${encodeURIComponent(
    signLearnerEmailToken(userId, scope),
  )}`;

export const buildLearnerEmailLinks = (
  userId: string,
  preference: LearnerEmailPreferenceKey,
): LearnerEmailLinks => ({
  unsubscribeKind: learnerEmailUnsubscribeUrl(userId, preference),
  unsubscribeAll: learnerEmailUnsubscribeUrl(userId, "all"),
  managePreferences: learnerEmailPlatformUrl("/user/profile"),
  ...(preference === "communityInvites" && {
    communityJoin: `${learnerEmailApiOrigin()}/api/v1/learner-emails/community?token=${encodeURIComponent(
      signLearnerEmailToken(userId, "community-join"),
    )}`,
  }),
});
