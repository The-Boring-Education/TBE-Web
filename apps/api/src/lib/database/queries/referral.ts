import type { ValidateReferralResponse } from "@tbe/types";
import { normalizeReferralCode, normalizeReferralEmail } from "@tbe/utils";
import { isValidObjectId } from "mongoose";

import { logger } from "@/lib/utils/logger";
import { generateReferralCode } from "@/lib/utils/referralCode";

import User from "../models/User";
import { getSiteSettingValueFromDB } from "./siteSetting";

type ReferralQueryResult<T> = { data?: T; error?: string };

const DUPLICATE_KEY_ERROR = 11000;

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  (error as { code?: unknown }).code === DUPLICATE_KEY_ERROR;

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** Whether the `referralSystem` Site Setting is on. */
export const isReferralSystemEnabledInDB = async (): Promise<
  ReferralQueryResult<boolean>
> => getSiteSettingValueFromDB("referralSystem");

/** A `TBE-XXXX` code no learner holds yet. */
export const generateUniqueReferralCode = async (
  maxAttempts = 8,
): Promise<ReferralQueryResult<string>> => {
  try {
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      const candidate = generateReferralCode();
      const taken = await User.exists({ referralCode: { $eq: candidate } });
      if (!taken) return { data: candidate };
    }
    logger.error("DB: generateUniqueReferralCode ran out of attempts", {
      maxAttempts,
    });
    return { error: "Could not generate a unique referral code" };
  } catch (error) {
    logger.error("DB: generateUniqueReferralCode failed", {
      error: errorMessage(error),
    });
    return { error: "Could not generate a unique referral code" };
  }
};

/** The learner's Referral Code, or null when they don't have one yet. Never creates one. */
export const getUserReferralCodeFromDB = async (
  userId: string,
): Promise<ReferralQueryResult<string | null>> => {
  if (!isValidObjectId(userId)) return { error: "Invalid userId" };
  try {
    const user = await User.findById(userId).select({ referralCode: 1 }).lean();
    if (!user) return { error: "User not found" };
    return { data: user.referralCode || null };
  } catch (error) {
    logger.error("DB: getUserReferralCodeFromDB failed", {
      userId,
      error: errorMessage(error),
    });
    return { error: "Failed to load referral code" };
  }
};

/**
 * Returns the learner's Referral Code, assigning one the first time. Safe to call
 * concurrently: only a learner without a code gets one, and a collision retries.
 */
export const ensureUserReferralCode = async (
  userId: string,
  maxAttempts = 8,
): Promise<ReferralQueryResult<string>> => {
  const existing = await getUserReferralCodeFromDB(userId);
  if (existing.error !== undefined) return { error: existing.error };
  if (existing.data) return { data: existing.data };

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const candidate = await generateUniqueReferralCode();
    if (candidate.error !== undefined || !candidate.data) {
      return { error: candidate.error ?? "Could not generate referral code" };
    }

    try {
      const updated = await User.findOneAndUpdate(
        {
          _id: userId,
          $or: [
            { referralCode: { $exists: false } },
            { referralCode: null },
            { referralCode: "" },
          ],
        },
        { $set: { referralCode: candidate.data } },
        { new: true },
      )
        .select({ referralCode: 1 })
        .lean();
      if (updated?.referralCode) return { data: updated.referralCode };

      // Another request assigned a code between our read and write.
      const current = await getUserReferralCodeFromDB(userId);
      if (current.data) return { data: current.data };
      return { error: current.error ?? "Could not assign referral code" };
    } catch (error) {
      if (isDuplicateKeyError(error)) continue;
      logger.error("DB: ensureUserReferralCode failed", {
        userId,
        error: errorMessage(error),
      });
      return { error: "Could not assign referral code" };
    }
  }

  logger.error("DB: ensureUserReferralCode ran out of attempts", { userId });
  return { error: "Could not assign referral code" };
};

/**
 * Whether `code` can be applied by this learner. Never returns the referrer's
 * email or id — only their first name when the code is valid.
 */
export const validateReferralCodeForUser = async ({
  code,
  userId,
  email,
}: {
  code: unknown;
  userId: string;
  email?: string;
}): Promise<ReferralQueryResult<ValidateReferralResponse>> => {
  const enabled = await isReferralSystemEnabledInDB();
  if (enabled.error !== undefined) return { error: enabled.error };
  if (!enabled.data) return { data: { valid: false, reason: "DISABLED" } };

  const normalizedCode = normalizeReferralCode(code);
  if (!normalizedCode) {
    return { data: { valid: false, reason: "INVALID_FORMAT" } };
  }
  if (!isValidObjectId(userId)) return { error: "Invalid userId" };

  try {
    const [referrer, caller] = await Promise.all([
      User.findOne({ referralCode: { $eq: normalizedCode } })
        .select({ _id: 1, name: 1, email: 1 })
        .lean(),
      User.findById(userId).select({ email: 1, isOnboarded: 1 }).lean(),
    ]);

    if (!referrer) return { data: { valid: false, reason: "NOT_FOUND" } };
    if (!caller) return { error: "User not found" };

    const referrerEmail = normalizeReferralEmail(referrer.email ?? "");
    const callerEmails = [caller.email, email]
      .filter((value): value is string => Boolean(value))
      .map(normalizeReferralEmail);
    if (
      String(referrer._id) === String(userId) ||
      callerEmails.includes(referrerEmail)
    ) {
      return { data: { valid: false, reason: "SELF_REFERRAL" } };
    }

    if (caller.isOnboarded === true) {
      return { data: { valid: false, reason: "ALREADY_ONBOARDED" } };
    }

    const referrerFirstName = (referrer.name ?? "").trim().split(/\s+/)[0];
    return {
      data: {
        valid: true,
        ...(referrerFirstName ? { referrerFirstName } : {}),
      },
    };
  } catch (error) {
    logger.error("DB: validateReferralCodeForUser failed", {
      userId,
      error: errorMessage(error),
    });
    return { error: "Failed to validate referral code" };
  }
};
